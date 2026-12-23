// La GPU si prova per prima; se non parte o dà errore, si passa alla CPU.
export type Delegate = 'CPU' | 'GPU';

export function createDetector<T extends { close(): void }>(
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
    /** `null`: la GPU ha dato errore e ora c'è la CPU. Il fotogramma si perde. */
    async run<R>(job: (instance: T) => R | Promise<R>): Promise<R | null> {
      try {
        return await job(current);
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
