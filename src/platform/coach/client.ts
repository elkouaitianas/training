// Il rilevamento nel worker, visto dalla pagina (T-935): un fotogramma alla volta.
import type { Frame } from '../../domain/coach/pose';
import type { FromWorker, ToWorker } from './protocol';
import type { CoachData } from './store';
import PoseWorker from './worker.ts?worker&inline';

export interface PoseClientEvents {
  pose: (points: Frame) => void;
  /** Il worker o il modello non funzionano: non si riprende. */
  error: () => void;
}

export function createPoseClient(
  files: CoachData,
  events: PoseClientEvents,
  create: () => Worker = () => new PoseWorker(),
) {
  let settle: (ok: boolean) => void = () => {};
  const ready = new Promise<void>((resolve, reject) => {
    settle = (ok) => (ok ? resolve() : reject(new Error('Rilevamento non partito')));
  });
  let closed = false;
  /** C'è un fotogramma di cui si aspetta la risposta. */
  let busy = false;
  const worker = create();
  const post = (data: ToWorker, transfer: Transferable[] = []) =>
    worker.postMessage(data, transfer);
  const fail = () => {
    if (closed) return;
    settle(false);
    events.error();
  };
  worker.onerror = fail;
  worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
    if (closed) return;
    if (data.type === 'error') return fail();
    if (data.type === 'ready') return settle(true);
    busy = false;
    events.pose(data.points);
  };
  // La GPU per prima, con ripiego sulla CPU (D-085).
  post({ type: 'init', files, delegate: 'GPU' });

  return {
    ready,
    get busy() {
      return busy;
    },
    /** Il chiamante controlla `busy`. */
    send(source: ImageBitmapSource): void {
      busy = true;
      createImageBitmap(source).then(
        (bitmap) => (closed ? bitmap.close() : post({ type: 'frame', bitmap }, [bitmap])),
        () => (busy = false),
      );
    },
    restart: () => post({ type: 'restart' }),
    close(): void {
      closed = true;
      settle(false);
      worker.terminate();
    },
  };
}

export type PoseClient = ReturnType<typeof createPoseClient>;
