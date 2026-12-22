/** Schermo intero nel browser, non nell'app installata (REQ-RUN-12, D-072). Uscirne non ferma il workout: lo garantisce il runner. */
export interface FullscreenController {
  enter(): Promise<void>;
  exit(): Promise<void>;
}

export function createFullscreen(
  deps: { document?: Document; matchMedia?: (query: string) => { matches: boolean } } = {},
): FullscreenController {
  const getDoc = (): Document | undefined =>
    deps.document ?? (typeof document === 'undefined' ? undefined : document);

  const isInstalled = (): boolean => {
    if (deps.matchMedia) return deps.matchMedia('(display-mode: standalone)').matches;
    if (typeof globalThis.matchMedia !== 'function') return false;
    return globalThis.matchMedia('(display-mode: standalone)').matches;
  };

  return {
    async enter() {
      if (isInstalled()) return;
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
