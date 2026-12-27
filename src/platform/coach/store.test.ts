// @vitest-environment node
import { createHash } from 'node:crypto';
import { createCoachStore, type CoachDeps } from './store';

const BASE = 'http://site/coach/';
const BYTES = { loader: 'caricatore', wasm: 'wasm-di-prova', model: 'modello' };
const hash = (text: string) => createHash('sha256').update(text).digest('hex');
const file = (path: keyof typeof BYTES, text = BYTES[path]) => ({
  path,
  bytes: text.length,
  sha256: hash(text),
  type: `test/${path}`,
});
const FILES = { loader: file('loader'), wasm: file('wasm'), model: file('model') };
const TOTAL = Object.values(BYTES).join('').length;

/** Cache finta: solo ciò che il modulo usa. */
function fakeCaches() {
  const stores = new Map<string, Map<string, Response>>();
  const fail = { put: null as Error | null };
  const caches = {
    keys: async () => [...stores.keys()],
    has: async (name: string) => stores.has(name),
    delete: async (name: string) => stores.delete(name),
    open: async (name: string) => {
      const entries = stores.get(name) ?? new Map<string, Response>();
      stores.set(name, entries);
      return {
        match: async (url: string) => entries.get(url)?.clone(),
        delete: async (url: string) => entries.delete(url),
        put: async (url: string, response: Response) => {
          if (fail.put) throw fail.put;
          entries.set(url, response);
        },
      };
    },
  };
  return { caches: caches as unknown as CacheStorage, stores, fail };
}

/** Sito finto. `serve` cambia la risposta di un file. */
function setup(deps: CoachDeps = {}, fake = fakeCaches()) {
  const requested: string[] = [];
  const persist = vi.fn(async () => true);
  const serve: Record<string, () => Response | Promise<Response>> = {};
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input).slice(BASE.length) as keyof typeof BYTES;
    expect(init?.cache).toBe('no-store');
    // Come il vero `fetch`: con un segnale già annullato la richiesta non parte.
    init?.signal?.throwIfAborted();
    requested.push(path);
    return serve[path]?.() ?? new Response(BYTES[path]);
  });
  const store = createCoachStore({
    caches: fake.caches,
    fetch: fetch as typeof globalThis.fetch,
    base: BASE,
    files: FILES,
    persist,
    ...deps,
  });
  return { store, requested, persist, serve, ...fake };
}

const only = (stores: Map<string, Map<string, Response>>) => [...stores.values()][0]!;
const kind = (value: string) => expect.objectContaining({ kind: value });

/** Risposta che dà i pezzi e poi resta aperta, finché `signal` non la interrompe. */
function hanging(chunk: string, signal: () => AbortSignal | null) {
  return new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(chunk));
        signal()?.addEventListener('abort', () =>
          controller.error(new DOMException('', 'AbortError')),
        );
      },
    }),
  );
}

describe('cache del Coach (REQ-DATA-01)', () => {
  it('REQ-DATA-01: assente, in scaricamento, pronto, con avanzamento', async () => {
    const { store, requested, stores } = setup();
    expect(store.total).toBe(TOTAL);
    expect(await store.state()).toBe('absent');
    expect(await store.read()).toBeNull();
    // Chiedere lo stato non crea niente: chi non usa il Coach non ha cache.
    expect(stores.size).toBe(0);
    const progress: [number, number][] = [];
    const done = store.download((...step) => progress.push(step));
    expect(await store.state()).toBe('downloading');
    await done;
    expect(await store.state()).toBe('ready');
    expect(requested).toEqual(['loader', 'wasm', 'model']);
    expect(progress[0]).toEqual([0, TOTAL]);
    expect(progress.at(-1)).toEqual([TOTAL, TOTAL]);
    expect(progress.map(([n]) => n)).toEqual(progress.map(([n]) => n).sort((a, b) => a - b));
    expect([...stores.keys()]).toEqual([
      `coach-${Object.values(FILES)
        .map((f) => f.sha256.slice(0, 8))
        .join('-')}`,
    ]);
    const data = (await store.read())!;
    for (const key of ['loader', 'wasm', 'model'] as const) {
      expect(await data[key].text()).toBe(BYTES[key]);
      expect(data[key].type).toBe(`test/${key}`);
    }
    expect(only(stores).get(`${BASE}wasm`)!.headers.get('Content-Type')).toBe('test/wasm');
  });

  it('una seconda chiamata si aggancia allo stesso scaricamento', async () => {
    const { store, requested } = setup();
    const first: number[] = [];
    const second: number[] = [];
    const a = store.download((n) => first.push(n));
    const b = store.download((n) => second.push(n));
    expect(b).toBe(a);
    await a;
    expect(requested).toHaveLength(3);
    expect(second).toEqual(first);
    expect(first.at(-1)).toBe(TOTAL);
    // Finito: la chiamata dopo riparte, ma non richiede nulla.
    await store.download();
    expect(requested).toHaveLength(3);
    expect(await store.state()).toBe('ready');
  });

  it('chiede la memoria persistente solo alla prima accensione', async () => {
    const { store, persist, serve } = setup();
    serve['model'] = () => Promise.reject(new TypeError('rete'));
    await expect(store.download()).rejects.toEqual(kind('network'));
    expect(persist).toHaveBeenCalledTimes(1);
    delete serve['model'];
    await store.download();
    await store.download();
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('non richiede la memoria se c’è già una versione vecchia', async () => {
    const fake = fakeCaches();
    await fake.caches.open('coach-vecchia');
    const { store, persist } = setup({}, fake);
    await store.download();
    expect(persist).not.toHaveBeenCalled();
  });

  it.each([
    ['rete assente', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['il sito risponde 404', () => new Response('no', { status: 404 })],
    ['il sito risponde senza corpo', () => new Response(null)],
    [
      'la rete cade a metà',
      () =>
        new Response(
          new ReadableStream({
            pull(controller) {
              controller.error(new TypeError('interrotto'));
            },
          }),
        ),
    ],
  ])('errore di rete: %s; non è pronto e i file buoni restano', async (_, answer) => {
    const { store, serve, requested } = setup();
    serve['model'] = answer;
    await expect(store.download()).rejects.toEqual(kind('network'));
    expect(await store.state()).toBe('absent');
    expect(await store.read()).toBeNull();
    delete serve['model'];
    requested.length = 0;
    await store.download();
    expect(requested).toEqual(['model']);
    expect(await store.state()).toBe('ready');
  });

  it('un file arriva a pezzi, e l’avanzamento conta anche i file già presenti', async () => {
    const { store, serve } = setup();
    serve['model'] = () => Promise.reject(new TypeError('rete'));
    await expect(store.download()).rejects.toEqual(kind('network'));
    serve['model'] = () =>
      new Response(
        new ReadableStream({
          start(controller) {
            for (const chunk of ['mod', 'ello']) {
              controller.enqueue(new TextEncoder().encode(chunk));
            }
            controller.close();
          },
        }),
      );
    const progress: number[] = [];
    await store.download((n) => progress.push(n));
    const before = BYTES.loader.length + BYTES.wasm.length;
    expect(progress).toEqual([0, BYTES.loader.length, before, before + 3, before + 7, TOTAL]);
    expect(await (await store.read())!.model.text()).toBe('modello');
  });

  it.each([
    ['byte diversi', 'MODELLO'],
    ['file più corto', 'model'],
    ['file più lungo', 'modello e altro'],
  ])('file danneggiato dal sito: %s', async (_, body) => {
    const { store, serve, stores } = setup();
    serve['model'] = () => new Response(body);
    await expect(store.download()).rejects.toEqual(kind('damaged'));
    expect(await store.state()).toBe('absent');
    expect(only(stores).has(`${BASE}model`)).toBe(false);
  });

  it('un file troppo lungo non si legge fino in fondo', async () => {
    const { store, serve } = setup();
    const stopped = vi.fn();
    serve['model'] = () =>
      new Response(
        new ReadableStream({
          pull(controller) {
            controller.enqueue(new Uint8Array(4));
          },
          cancel: stopped,
        }),
      );
    await expect(store.download()).rejects.toEqual(kind('damaged'));
    expect(stopped).toHaveBeenCalled();
  });

  it('spazio finito', async () => {
    const { store, fail } = setup();
    fail.put = new DOMException('pieno', 'QuotaExceededError');
    await expect(store.download()).rejects.toEqual(kind('quota'));
    expect(await store.state()).toBe('absent');
    fail.put = null;
    await store.download();
    expect(await store.state()).toBe('ready');
  });

  it('un errore imprevisto resta quello che è', async () => {
    const { store, fail } = setup();
    fail.put = new DOMException('vietato', 'SecurityError');
    await expect(store.download()).rejects.toBe(fail.put);
  });

  it('annullato mentre scarica: errore "cancelled", non pronto, si riprende dai file buoni', async () => {
    let signal: AbortSignal | null = null;
    const fake = fakeCaches();
    const site = setup({}, fake);
    const slow = setup(
      {
        fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
          signal = init!.signal!;
          const path = String(input).slice(BASE.length) as keyof typeof BYTES;
          return path === 'model' ? hanging('mod', () => signal) : new Response(BYTES[path]);
        }) as typeof fetch,
      },
      fake,
    );
    const progress: number[] = [];
    const done = slow.store.download((n) => progress.push(n));
    const outcome = expect(done).rejects.toEqual(kind('cancelled'));
    const partial = BYTES.loader.length + BYTES.wasm.length + 3;
    await vi.waitFor(() => expect(progress).toContain(partial));
    await slow.store.cancel();
    await outcome;
    expect(await slow.store.state()).toBe('absent');
    await site.store.download();
    expect(site.requested).toEqual(['model']);
  });

  it('annullato subito o dopo l’ultimo file: non diventa pronto', async () => {
    const early = setup();
    const first = early.store.download();
    const cancelled = expect(first).rejects.toEqual(kind('cancelled'));
    await early.store.cancel();
    await cancelled;
    expect(early.requested).toEqual([]);

    const late = setup();
    const second = late.store.download((received) => {
      if (received === TOTAL) void late.store.cancel();
    });
    await expect(second).rejects.toEqual(kind('cancelled'));
    expect(await late.store.state()).toBe('absent');
  });

  it('cancel senza scaricamento non fa nulla', async () => {
    const { store } = setup();
    await store.cancel();
    await store.download();
    await store.cancel();
    expect(await store.state()).toBe('ready');
  });

  it('file danneggiato nella cache: read lo toglie e download riprende solo quello', async () => {
    const { store, requested, stores } = setup();
    await store.download();
    only(stores).set(`${BASE}wasm`, new Response('rotto'));
    await expect(store.read()).rejects.toEqual(kind('damaged'));
    expect(await store.state()).toBe('absent');
    expect(only(stores).has(`${BASE}wasm`)).toBe(false);
    requested.length = 0;
    await store.download();
    expect(requested).toEqual(['wasm']);
  });

  it('download ricontrolla la cache: un file rovinato si riscarica, e fino ad allora non è pronto', async () => {
    const { store, serve, stores } = setup();
    await store.download();
    only(stores).set(`${BASE}wasm`, new Response('rotto'));
    serve['wasm'] = () => Promise.reject(new TypeError('rete'));
    await expect(store.download()).rejects.toEqual(kind('network'));
    expect(await store.state()).toBe('absent');
  });

  it.each(['ready', 'loader', 'model'])(
    'se il browser toglie "%s" non è più pronto',
    async (key) => {
      const { store, stores } = setup();
      await store.download();
      only(stores).delete(BASE + key);
      expect(await store.state()).toBe('absent');
    },
  );

  it('versione nuova: la vecchia si cancella solo quando la nuova è pronta', async () => {
    const fake = fakeCaches();
    await fake.caches.open('workbox-precache-v2');
    const old = setup({}, fake);
    await old.store.download();
    const oldName = [...fake.stores.keys()][1]!;

    const files = { ...FILES, model: file('model', 'modello nuovo') };
    const next = setup({ files }, fake);
    expect(await next.store.state()).toBe('absent');
    next.serve['model'] = () => Promise.reject(new TypeError('rete'));
    await expect(next.store.download()).rejects.toEqual(kind('network'));
    expect(fake.stores.has(oldName)).toBe(true);
    expect(await old.store.state()).toBe('ready');

    next.serve['model'] = () => new Response('modello nuovo');
    next.requested.length = 0;
    await next.store.download();
    // I due file uguali vengono dalla cache vecchia o da quella nuova, non dalla rete.
    expect(next.requested).toEqual(['model']);
    expect(await next.store.state()).toBe('ready');
    expect(fake.stores.has(oldName)).toBe(false);
    expect(fake.stores.has('workbox-precache-v2')).toBe(true);
    expect(fake.stores.size).toBe(2);
  });

  it('un file rovinato nella versione vecchia non si copia', async () => {
    const fake = fakeCaches();
    const old = await fake.caches.open('coach-vecchia');
    await old.put(`${BASE}loader`, new Response('rotto'));
    await old.put(`${BASE}wasm`, new Response(BYTES.wasm));
    const { store, requested } = setup({}, fake);
    await store.download();
    expect(requested).toEqual(['loader', 'model']);
  });

  it('tra più versioni vecchie basta quella buona', async () => {
    const fake = fakeCaches();
    const good = await fake.caches.open('coach-buona');
    await good.put(`${BASE}model`, new Response(BYTES.model));
    await fake.caches.open('coach-senza');
    const { store, requested } = setup({}, fake);
    await store.download();
    expect(requested).toEqual(['loader', 'wasm']);
  });

  it('remove ferma lo scaricamento e cancella tutte le versioni, non il resto', async () => {
    const fake = fakeCaches();
    await fake.caches.open('altro');
    await fake.caches.open('coach-vecchia');
    const { store } = setup({}, fake);
    const done = store.download();
    const cancelled = expect(done).rejects.toEqual(kind('cancelled'));
    await store.remove();
    await cancelled;
    expect([...fake.stores.keys()]).toEqual(['altro']);
    expect(await store.state()).toBe('absent');
  });

  it('senza dipendenze usa il browser e la cartella coach/ del sito', async () => {
    const fake = fakeCaches();
    const urls: string[] = [];
    const persist = vi.fn(async () => true);
    vi.stubGlobal('caches', fake.caches);
    vi.stubGlobal('fetch', async (url: string) => {
      urls.push(url);
      return new Response('', { status: 404 });
    });
    vi.stubGlobal('navigator', { storage: { persist } });
    try {
      const store = createCoachStore();
      await expect(store.download()).rejects.toEqual(kind('network'));
      expect(urls).toEqual([`${import.meta.env.BASE_URL}coach/vision_wasm_module_internal.js`]);
      expect(persist).toHaveBeenCalled();
      expect(store.total).toBe(20873921);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('createCoachStore: ordine delle scritture (T-935)', () => {
  it('le versioni vecchie si cancellano solo dopo aver segnato la nuova come completa', async () => {
    const fake = fakeCaches();
    await fake.caches.open('coach-vecchia');
    const order: string[] = [];
    const remove = fake.caches.delete.bind(fake.caches);
    fake.caches.delete = async (name) => {
      order.push(`delete ${name}`);
      return remove(name);
    };
    const open = fake.caches.open.bind(fake.caches);
    fake.caches.open = async (name) => {
      const cache = await open(name);
      const put = cache.put.bind(cache);
      cache.put = async (url, response) => {
        await put(url as string, response);
        order.push('put');
      };
      return cache;
    };
    const { store } = setup({}, fake);
    await store.download();
    // Tre file e il segno di completezza, poi la cancellazione.
    expect(order).toEqual(['put', 'put', 'put', 'put', 'delete coach-vecchia']);
  });
});

describe('createCoachStore: annulla e riaccendi (revisione T-935, 4b)', () => {
  it('chi riaccende mentre quello annullato sta finendo ne avvia uno nuovo', async () => {
    const { store } = setup();
    const first = store.download();
    const cancelled = expect(first).rejects.toEqual(kind('cancelled'));
    const stopping = store.cancel();
    await expect(store.download()).resolves.toBeUndefined();
    await cancelled;
    await stopping;
    expect(await store.state()).toBe('ready');
  });

  it('il nuovo parte solo quando il vecchio ha finito, e si può annullare', async () => {
    const { store, requested } = setup();
    const first = store.download();
    const one = expect(first).rejects.toEqual(kind('cancelled'));
    void store.cancel();
    const second = store.download();
    const two = expect(second).rejects.toEqual(kind('cancelled'));
    await store.cancel();
    await one;
    await two;
    expect(requested).toEqual([]);
    expect(await store.state()).toBe('absent');
  });
});

describe('createCoachStore: il nuovo scaricamento aspetta (revisione T-935, 4b)', () => {
  it('finché quello annullato sta scrivendo non chiede niente', async () => {
    const fake = fakeCaches();
    let release!: () => void;
    let writing = false;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const open = fake.caches.open.bind(fake.caches);
    fake.caches.open = async (name) => {
      const cache = await open(name);
      const put = cache.put.bind(cache);
      cache.put = async (url, response) => {
        if (!writing) {
          writing = true;
          await gate;
        }
        await put(url as string, response);
      };
      return cache;
    };
    const { store, requested } = setup({}, fake);
    const first = store.download();
    const cancelled = expect(first).rejects.toEqual(kind('cancelled'));
    await vi.waitFor(() => expect(writing).toBe(true));
    void store.cancel();
    const second = store.download();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(requested).toEqual(['loader']);
    release();
    await cancelled;
    await second;
    expect(await store.state()).toBe('ready');
  });
});
