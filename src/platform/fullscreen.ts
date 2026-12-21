/** Schermo intero (REQ-RUN-12). Uscirne non ferma il workout: lo garantisce il runner. */
export interface FullscreenController {
  enter(): Promise<void>;
  exit(): Promise<void>;
}

export function createFullscreen(deps: { document?: Document } = {}): FullscreenController {
  const getDoc = (): Document | undefined =>
    deps.document ?? (typeof document === 'undefined' ? undefined : document);

  return {
    async enter() {
      const doc = getDoc();
      const root = doc?.documentElement;
      if (!doc || !root || typeof root.requestFullscreen !== 'function') return;
      if (doc.fullscreenElement) return;
      try {
        await root.requestFullscreen();
      } catch {
        // errori ignorati
      }
    },
    async exit() {
      const doc = getDoc();
      if (!doc || !doc.fullscreenElement || typeof doc.exitFullscreen !== 'function') return;
      try {
        await doc.exitFullscreen();
      } catch {
        // errori ignorati
      }
    },
  };
}
