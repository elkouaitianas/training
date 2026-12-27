import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppUpdate } from './appUpdate';

/** I tempi della specifica: "pochi secondi" e 30 minuti. */
const APPLY_TIMEOUT_MS = 5000;
const CHECK_EVERY_MS = 30 * 60_000;

/** Un service worker finto: `to()` cambia stato e avvisa, come il browser. */
class FakeWorker extends EventTarget {
  state: ServiceWorkerState;
  postMessage = vi.fn();
  constructor(state: ServiceWorkerState = 'installing') {
    super();
    this.state = state;
  }
  to(state: ServiceWorkerState) {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
}

class FakeRegistration extends EventTarget {
  active: FakeWorker | null;
  waiting: FakeWorker | null = null;
  installing: FakeWorker | null = null;
  update = vi.fn(() => Promise.resolve());
  constructor(active: FakeWorker | null = new FakeWorker('activated')) {
    super();
    this.active = active;
  }
  /** Il browser trova un service worker nuovo. */
  find(worker = new FakeWorker()) {
    this.installing = worker;
    this.dispatchEvent(new Event('updatefound'));
    return worker;
  }
}

/** Il nuovo finisce di scaricarsi e resta in attesa. */
function download(registration: FakeRegistration) {
  const worker = registration.find();
  registration.installing = null;
  registration.waiting = worker;
  worker.to('installed');
  return worker;
}

/** La versione nuova si attiva. */
function activate(registration: FakeRegistration, worker: FakeWorker) {
  registration.waiting = null;
  registration.active = worker;
  worker.to('activating');
  worker.to('activated');
}

async function start(registration = new FakeRegistration()) {
  const reload = vi.fn();
  const update = createAppUpdate({
    register: () => Promise.resolve(registration as unknown as ServiceWorkerRegistration),
    reload,
  });
  const listener = vi.fn();
  const unsubscribe = update.subscribe(listener);
  await vi.advanceTimersByTimeAsync(0);
  return { registration, update, reload, listener, unsubscribe };
}

beforeEach(() => vi.useFakeTimers({ now: new Date('2026-03-01T09:00:00Z') }));
afterEach(() => vi.useRealTimers());

describe('versione nuova (T-933)', () => {
  it('REQ-NFR-01: la versione scaricata e in attesa si propone, non si attiva da sé', async () => {
    const { registration, update, reload, listener } = await start();
    expect(update.getState()).toBe('none');

    const worker = registration.find();
    expect(update.getState()).toBe('none');
    worker.to('installed');
    expect(update.getState()).toBe('ready');
    expect(listener).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(10 * CHECK_EVERY_MS);
    expect(worker.postMessage).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  it('propone la versione già in attesa o in arrivo all’apertura', async () => {
    const waiting = new FakeRegistration();
    waiting.waiting = new FakeWorker('installed');
    expect((await start(waiting)).update.getState()).toBe('ready');

    const coming = new FakeRegistration();
    const worker = new FakeWorker();
    coming.installing = worker;
    const { update } = await start(coming);
    expect(update.getState()).toBe('none');
    worker.to('installed');
    expect(update.getState()).toBe('ready');
  });

  it('alla prima installazione non propone nulla', async () => {
    const { registration, update, listener } = await start(new FakeRegistration(null));
    const worker = download(registration);
    expect(update.getState()).toBe('none');
    // Il browser può avere già segnato il worker come attivo.
    registration.active = worker;
    worker.to('installed');
    expect(update.getState()).toBe('none');
    activate(registration, worker);
    expect(update.getState()).toBe('none');
    expect(listener).not.toHaveBeenCalled();
  });

  it('il tocco attiva la versione nuova e ricarica una volta sola', async () => {
    const { registration, update, reload } = await start();
    const worker = download(registration);

    update.apply();
    update.apply();
    expect(update.getState()).toBe('applying');
    expect(worker.postMessage).toHaveBeenCalledExactlyOnceWith({ type: 'SKIP_WAITING' });
    expect(reload).not.toHaveBeenCalled();

    registration.waiting = null;
    registration.active = worker;
    worker.to('activating');
    expect(reload).not.toHaveBeenCalled();
    worker.to('activated');
    worker.to('activated');
    expect(reload).toHaveBeenCalledTimes(1);

    // Mentre la pagina si ricarica il pulsante non torna usabile.
    update.cancel();
    await vi.advanceTimersByTimeAsync(APPLY_TIMEOUT_MS);
    expect(update.getState()).toBe('applying');
    update.apply();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('senza versione nuova il tocco non fa nulla', async () => {
    const { update, reload, listener } = await start();
    update.apply();
    update.cancel();
    expect(update.getState()).toBe('none');
    expect(reload).not.toHaveBeenCalled();
    expect(listener).not.toHaveBeenCalled();
  });

  it('se l’attivazione non riesce, dopo pochi secondi il pulsante torna usabile', async () => {
    const { registration, update, reload } = await start();
    const worker = download(registration);
    update.apply();

    await vi.advanceTimersByTimeAsync(APPLY_TIMEOUT_MS - 1);
    expect(update.getState()).toBe('applying');
    await vi.advanceTimersByTimeAsync(1);
    expect(update.getState()).toBe('ready');

    // Attivazione in ritardo: nessun ricaricamento senza un altro tocco.
    activate(registration, worker);
    expect(reload).not.toHaveBeenCalled();
    update.apply();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(worker.postMessage).toHaveBeenCalledTimes(1);
  });

  it('un secondo tocco ha di nuovo tutta l’attesa', async () => {
    const { registration, update } = await start();
    download(registration);
    update.apply();
    await vi.advanceTimersByTimeAsync(APPLY_TIMEOUT_MS - 1000);
    update.cancel();
    update.apply();
    await vi.advanceTimersByTimeAsync(APPLY_TIMEOUT_MS - 1);
    expect(update.getState()).toBe('applying');
  });

  it('se la versione si sta già attivando, ricarica alla fine dell’attivazione', async () => {
    const { registration, update, reload } = await start();
    const worker = download(registration);
    worker.to('activating');
    update.apply();
    expect(reload).not.toHaveBeenCalled();
    worker.to('activated');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('dopo `cancel` l’attivazione non ricarica', async () => {
    const { registration, update, reload } = await start();
    const worker = download(registration);
    update.apply();
    update.cancel();
    expect(update.getState()).toBe('ready');
    activate(registration, worker);
    await vi.advanceTimersByTimeAsync(APPLY_TIMEOUT_MS);
    expect(reload).not.toHaveBeenCalled();
    expect(update.getState()).toBe('ready');
  });

  it('attivata da un’altra finestra: non ricarica, il tocco ricarica subito', async () => {
    const { registration, update, reload } = await start();
    const worker = download(registration);
    activate(registration, worker);
    expect(reload).not.toHaveBeenCalled();
    expect(update.getState()).toBe('ready');

    update.apply();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(worker.postMessage).not.toHaveBeenCalled();
  });

  it('una versione ancora più nuova sostituisce quella in attesa', async () => {
    const { registration, update, reload } = await start();
    const first = download(registration);
    const second = registration.find();
    first.to('redundant');
    second.to('installed');

    update.apply();
    expect(first.postMessage).not.toHaveBeenCalled();
    expect(second.postMessage).toHaveBeenCalledTimes(1);
    // La vecchia non conta più.
    first.to('activated');
    expect(reload).not.toHaveBeenCalled();
    activate(registration, second);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('cerca all’apertura, poi al massimo una volta ogni 30 minuti', async () => {
    const { registration, update } = await start();
    expect(registration.update).toHaveBeenCalledTimes(1);
    update.check();
    await vi.advanceTimersByTimeAsync(CHECK_EVERY_MS - 1);
    update.check();
    expect(registration.update).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    update.check();
    update.check();
    expect(registration.update).toHaveBeenCalledTimes(2);
  });

  it('senza rete la ricerca e la registrazione falliscono in silenzio', async () => {
    const registration = new FakeRegistration();
    // Non `vi.fn`: seguirebbe la promessa e nasconderebbe un rifiuto non gestito.
    let searches = 0;
    registration.update = (() => {
      searches++;
      return Promise.reject(new TypeError('offline'));
    }) as typeof registration.update;
    const { update } = await start(registration);
    expect(update.getState()).toBe('none');
    expect(searches).toBe(1);

    const failed = createAppUpdate({
      register: () => Promise.reject(new TypeError('offline')),
      reload: vi.fn(),
    });
    await vi.advanceTimersByTimeAsync(0);
    failed.check();
    failed.apply();
    expect(failed.getState()).toBe('none');
  });

  it('prima della registrazione `check` non fa nulla', () => {
    const update = createAppUpdate({ register: () => new Promise(() => {}), reload: vi.fn() });
    expect(() => update.check()).not.toThrow();
  });

  it('avvisa solo quando lo stato cambia, fino a "unsubscribe"', async () => {
    const { registration, update, listener, unsubscribe } = await start();
    const worker = download(registration);
    worker.to('installed');
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    update.apply();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
