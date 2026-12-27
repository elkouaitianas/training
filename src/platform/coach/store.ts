// Cache propria del Coach (T-932, REQ-DATA-01): la pulizia del service worker non la tocca.
// Chi la usa la carica con `import()`: il pacchetto iniziale non cambia.
import { requestPersistentStorage } from '../../storage/persist';
import { COACH_FILES, type CoachFile } from './files';

export type CoachState = 'absent' | 'downloading' | 'ready';
export type CoachErrorKind = 'network' | 'quota' | 'damaged' | 'cancelled';
export type CoachData = Record<keyof typeof COACH_FILES, Blob>;
export type Progress = (received: number, total: number) => void;

export class CoachError extends Error {
  constructor(
    readonly kind: CoachErrorKind,
    options?: ErrorOptions,
  ) {
    super(`Coach: ${kind}`, options);
    this.name = 'CoachError';
  }
}

export interface CoachDeps {
  caches?: CacheStorage;
  fetch?: typeof fetch;
  /** Cartella dei file sul sito, con `/` finale. */
  base?: string;
  files?: Record<keyof typeof COACH_FILES, CoachFile>;
  persist?: () => Promise<unknown>;
}

const PREFIX = 'coach-';

async function sha256(data: BufferSource): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createCoachStore(deps: CoachDeps = {}) {
  const files = deps.files ?? COACH_FILES;
  const list: CoachFile[] = Object.values(files);
  const total = list.reduce((sum, file) => sum + file.bytes, 0);
  const base = deps.base ?? `${import.meta.env.BASE_URL}coach/`;
  // La versione sta nel nome: cambia un file, cambia la cache.
  const name = PREFIX + list.map((file) => file.sha256.slice(0, 8)).join('-');
  /** Scritto per ultimo: senza, la cache non è pronta. */
  const marker = `${base}ready`;
  const storage = () => deps.caches ?? caches;
  const names = async () => (await storage().keys()).filter((key) => key.startsWith(PREFIX));

  let running: { done: Promise<void>; abort: AbortController; listeners: Set<Progress> } | null =
    null;

  /** I byte di `response` se sono quelli attesi, altrimenti `null`. */
  async function verified(response: Response | undefined, file: CoachFile) {
    if (!response) return null;
    const data = await response.arrayBuffer();
    return (await sha256(data)) === file.sha256 ? data : null;
  }

  async function request(
    file: CoachFile,
    signal: AbortSignal,
    received: (bytes: number) => void,
  ): Promise<ArrayBuffer> {
    const data = new Uint8Array(file.bytes);
    let length = 0;
    try {
      const response = await (deps.fetch ?? fetch)(base + file.path, {
        signal,
        cache: 'no-store',
      });
      if (!response.ok || !response.body) throw new CoachError('network');
      const reader = response.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (length + value.length > file.bytes) {
          void reader.cancel();
          throw new CoachError('damaged');
        }
        data.set(value, length);
        length += value.length;
        received(length);
      }
    } catch (error) {
      if (error instanceof CoachError) throw error;
      throw new CoachError('network', { cause: error });
    }
    // Anche un file più corto ha un altro SHA-256.
    if ((await sha256(data)) !== file.sha256) throw new CoachError('damaged');
    return data.buffer;
  }

  async function fill(signal: AbortSignal, progress: Progress): Promise<void> {
    const check = () => {
      if (signal.aborted) throw new CoachError('cancelled');
    };
    try {
      const old = (await names()).filter((key) => key !== name);
      // Solo alla prima accensione. Il browser può chiedere all'utente: non si aspetta.
      if (!old.length && !(await storage().has(name))) {
        void (deps.persist ?? requestPersistentStorage)();
      }
      const cache = await storage().open(name);
      let before = 0;
      progress(0, total);
      for (const file of list) {
        const url = base + file.path;
        const have = await cache.match(url);
        if (!(await verified(have, file))) {
          await cache.delete(url);
          // Un file uguale di una versione vecchia non si riscarica.
          let data: ArrayBuffer | null = null;
          for (const key of old) {
            data ??= await verified(await (await storage().open(key)).match(url), file);
          }
          data ??= await request(file, signal, (bytes) => progress(before + bytes, total));
          await cache.put(url, new Response(data, { headers: { 'Content-Type': file.type } }));
        }
        before += file.bytes;
        progress(before, total);
      }
      check();
      await cache.put(marker, new Response(''));
      for (const key of old) await storage().delete(key);
    } catch (error) {
      // L'annullamento vince: l'errore che ne segue non conta.
      if (signal.aborted) throw new CoachError('cancelled', { cause: error });
      if (error instanceof Error && error.name === 'QuotaExceededError') {
        throw new CoachError('quota', { cause: error });
      }
      throw error;
    }
  }

  async function cancel(): Promise<void> {
    running?.abort.abort();
    await running?.done.catch(() => {});
  }

  async function state(): Promise<CoachState> {
    if (running) return 'downloading';
    if (!(await storage().has(name))) return 'absent';
    const cache = await storage().open(name);
    // Il browser può aver tolto dei file: la sola presenza del segno non basta.
    for (const url of [marker, ...list.map((file) => base + file.path)]) {
      if (!(await cache.match(url))) return 'absent';
    }
    return 'ready';
  }

  return {
    state,

    /** Byte da scaricare la prima volta (non compressi). */
    total,

    /** Scarica ciò che manca. Se è già in corso, si aggancia allo stesso scaricamento. */
    download(onProgress?: Progress): Promise<void> {
      if (!running || running.abort.signal.aborted) {
        // Uno scaricamento annullato può stare ancora scrivendo: si riparte quando ha finito.
        const previous = running?.done.catch(() => {});
        const abort = new AbortController();
        const listeners = new Set<Progress>();
        const start = () =>
          fill(abort.signal, (received, all) =>
            listeners.forEach((listener) => listener(received, all)),
          );
        const done: Promise<void> = (previous ? previous.then(start) : start()).finally(() => {
          if (running?.done === done) running = null;
        });
        running = { done, abort, listeners };
      }
      // Il primo avanzamento arriva dopo un'attesa: chi ascolta è già registrato.
      if (onProgress) running.listeners.add(onProgress);
      return running.done;
    },

    cancel,

    /**
     * I tre file, ricontrollati. `null`: non c'è niente di pronto. Un file danneggiato viene
     * tolto e dà errore: il prossimo `download` riprende solo quello.
     */
    async read(): Promise<CoachData | null> {
      if ((await state()) !== 'ready') return null;
      const cache = await storage().open(name);
      const result = {} as CoachData;
      for (const [key, file] of Object.entries(files) as [keyof CoachData, CoachFile][]) {
        const url = base + file.path;
        const data = await verified(await cache.match(url), file);
        if (!data) {
          await cache.delete(url);
          throw new CoachError('damaged');
        }
        result[key] = new Blob([data], { type: file.type });
      }
      return result;
    },

    /** Ferma lo scaricamento e cancella tutte le versioni. */
    async remove(): Promise<void> {
      await cancel();
      for (const key of await names()) await storage().delete(key);
    },
  };
}

export type CoachStore = ReturnType<typeof createCoachStore>;
