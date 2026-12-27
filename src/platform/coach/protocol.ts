// Messaggi tra la pagina e il worker.
import type { Frame } from '../../domain/coach/pose';

export type ToWorker =
  | { type: 'init'; wasm: string; model: string; delegate: 'CPU' | 'GPU' }
  | { type: 'frame'; bitmap: ImageBitmap }
  | { type: 'restart' };

export type FromWorker =
  | { type: 'ready'; delegate: 'CPU' | 'GPU' }
  | { type: 'pose'; delegate: 'CPU' | 'GPU'; points: Frame }
  | { type: 'error'; message: string };
