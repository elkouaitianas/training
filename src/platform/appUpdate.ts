/**
 * Versione nuova dell'app: il service worker scaricato e in attesa (T-933, D-097).
 * La pagina si ricarica solo dopo `apply()`, cioè dopo un tocco.
 *
 * Con due finestre: il tocco attiva la versione nuova per tutto il sito, ma l'altra finestra non
 * si ricarica e continua con il codice già in memoria. Il Coach (T-935) invece si carica a
 * richiesta, e l'attivazione toglie dalla cache il file della versione vecchia: nell'altra
 * finestra l'accensione può fallire, e l'app chiede di chiuderla e riaprirla.
 */
export type UpdateState = 'none' | 'ready' | 'applying';

export interface AppUpdate {
  getState(): UpdateState;
  /** Avvisa a ogni cambio di stato. Ritorna "unsubscribe". */
  subscribe(listener: () => void): () => void;
  /** Il tocco su "Aggiorna": attiva la versione nuova, poi ricarica una volta sola. */
  apply(): void;
  /** L'utente è andato altrove: il tocco non vale più, niente ricaricamento. */
  cancel(): void;
  /** Cerca una versione nuova, al massimo una volta ogni 30 minuti. */
  check(): void;
}

/** Intervallo minimo tra due ricerche. */
export const CHECK_EVERY_MS = 30 * 60_000;
/** Oltre questa attesa dell'attivazione, il pulsante torna usabile. */
export const APPLY_TIMEOUT_MS = 5000;

export function createAppUpdate(deps: {
  register: () => Promise<ServiceWorkerRegistration>;
  reload: () => void;
}): AppUpdate {
  const listeners = new Set<() => void>();
  let registration: ServiceWorkerRegistration | null = null;
  /** La versione nuova: in attesa, oppure già attivata (per esempio da un'altra finestra). */
  let next: ServiceWorker | null = null;
  /** Presente dal tocco: l'attivazione attesa ricarica la pagina. */
  let timer: ReturnType<typeof setTimeout> | undefined;
  let reloaded = false;
  let checkedAt = 0;
  let state: UpdateState = 'none';

  const emit = () => {
    const now = !next ? 'none' : timer === undefined ? 'ready' : 'applying';
    if (now === state) return;
    state = now;
    for (const listener of listeners) listener();
  };
  const stop = () => {
    clearTimeout(timer);
    timer = undefined;
    emit();
  };
  const reload = () => {
    if (reloaded) return;
    reloaded = true;
    // Lo stato resta `applying`: il pulsante non torna usabile mentre la pagina si ricarica.
    clearTimeout(timer);
    deps.reload();
  };

  const watch = (worker: ServiceWorker | null) => {
    if (!worker) return;
    const changed = () => {
      // Senza un'altra versione attiva è la prima installazione: niente da proporre.
      const waiting = worker.state === 'installed' && registration!.active;
      if (waiting && waiting !== worker) {
        next = worker;
        emit();
      } else if (worker === next && worker.state === 'activated' && timer !== undefined) {
        reload();
      }
    };
    worker.addEventListener('statechange', changed);
    changed();
  };

  const search = () => {
    checkedAt = Date.now();
    // Senza rete la ricerca fallisce: non succede niente.
    void registration!.update().catch(() => {});
  };

  void deps.register().then(
    (found) => {
      registration = found;
      found.addEventListener('updatefound', () => watch(found.installing));
      watch(found.waiting);
      watch(found.installing);
      search();
    },
    // Se la registrazione fallisce, l'app funziona comunque in rete.
    () => {},
  );

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    apply() {
      if (!next || timer !== undefined) return;
      timer = setTimeout(stop, APPLY_TIMEOUT_MS);
      emit();
      if (next.state === 'activated') reload();
      // Il messaggio che il service worker generato da Workbox ascolta.
      else next.postMessage({ type: 'SKIP_WAITING' });
    },
    cancel() {
      if (!reloaded) stop();
    },
    check() {
      if (registration && Date.now() - checkedAt >= CHECK_EVERY_MS) search();
    },
  };
}
