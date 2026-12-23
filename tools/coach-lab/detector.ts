// La GPU si prova per prima; se non parte o dà errore, si passa alla CPU.
export type Delegate = 'CPU' | 'GPU';

export function createDetector<T extends { close(): void; lost?(): boolean }>(
  create: (delegate: Delegate) => Promise<T>,
) {
  let current: T;
  let delegate: Delegate = 'CPU';
  async function load(wanted: Delegate): Promise<void> {
    current = await create(wanted);
    delegate = wanted;
  }
  return {
    get delegate() {
      return delegate;
    },
    async start(wanted: Delegate): Promise<void> {
      try {
        await load(wanted);
      } catch (error) {
        if (wanted !== 'GPU') throw error;
        await load('CPU');
      }
    },
    /**
     * `null`: la GPU ha dato errore o ha perso il contesto, e ora c'è la CPU. Il fotogramma
     * si perde. Senza contesto MediaPipe non dà errori, solo fotogrammi vuoti.
     */
    async run<R>(job: (instance: T) => R | Promise<R>): Promise<R | null> {
      try {
        const result = await job(current);
        if (current.lost?.()) throw new Error('Contesto WebGL perso');
        return result;
      } catch (error) {
        if (delegate !== 'GPU') throw error;
        try {
          current.close();
        } catch {
          // Una GPU rotta può non chiudersi: non importa.
        }
        await load('CPU');
        return null;
      }
    },
  };
}
