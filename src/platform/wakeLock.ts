/** Wake Lock dello schermo (REQ-RUN-11). */
export interface WakeLockController {
  acquire(): Promise<void>;
  release(): Promise<void>;
  readonly active: boolean;
}

interface Deps {
  navigator?: Navigator;
  document?: Document;
}

export function createWakeLock(deps: Deps = {}): WakeLockController {
  let sentinel: WakeLockSentinel | null = null;
  let wanted = false;
  let requesting = false;
  let listening = false;
  let doc: Document | undefined;

  const getNav = (): Navigator | undefined =>
    deps.navigator ?? (typeof navigator === 'undefined' ? undefined : navigator);
  const getDoc = (): Document | undefined =>
    deps.document ?? (typeof document === 'undefined' ? undefined : document);

  async function request(): Promise<void> {
    if (requesting || sentinel) return;
    const wakeLock = getNav()?.wakeLock;
    if (!wakeLock) return;
    requesting = true;
    try {
      const s = await wakeLock.request('screen');
      if (!wanted) {
        // rilasciato mentre la richiesta era in corso
        await s.release().catch(() => undefined);
        return;
      }
      sentinel = s;
      s.addEventListener('release', () => {
        if (sentinel === s) sentinel = null;
      });
    } catch {
      sentinel = null;
    } finally {
      requesting = false;
    }
  }

  const onVisible = (): void => {
    if (wanted && doc?.visibilityState === 'visible') {
      void request();
    }
  };

  return {
    get active() {
      return sentinel !== null;
    },
    async acquire() {
      wanted = true;
      if (!listening) {
        doc = getDoc();
        doc?.addEventListener('visibilitychange', onVisible);
        listening = true;
      }
      await request();
    },
    async release() {
      wanted = false;
      if (listening) {
        doc?.removeEventListener('visibilitychange', onVisible);
        listening = false;
      }
      const s = sentinel;
      sentinel = null;
      if (s) {
        try {
          await s.release();
        } catch {
          // ignorato
        }
      }
    },
  };
}
