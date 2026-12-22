export interface PersistDeps {
  storage?: StorageManager;
}

/** Chiede lo storage persistente. Ritorna `false` se l'API manca o rifiuta. Non lancia errori. */
export async function requestPersistentStorage(deps: PersistDeps = {}): Promise<boolean> {
  try {
    const storage =
      deps.storage ?? (typeof navigator !== 'undefined' ? navigator.storage : undefined);
    if (!storage || typeof storage.persist !== 'function') return false;
    return (await storage.persist()) === true;
  } catch {
    return false;
  }
}
