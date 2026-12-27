// Messaggi tra la pagina e il worker.
import type { Frame } from '../../domain/coach/pose';
import type { CoachData } from './store';

/** `init` con indirizzi (pagina di prova) o con i file scaricati dal Coach (app). */
export type ToWorker =
  | { type: 'init'; wasm: string; model: string; delegate: 'CPU' | 'GPU' }
  | { type: 'init'; files: CoachData; delegate: 'CPU' | 'GPU' }
  | { type: 'frame'; bitmap: ImageBitmap }
  | { type: 'restart' };

export type FromWorker =
  | { type: 'ready'; delegate: 'CPU' | 'GPU' }
  | { type: 'pose'; delegate: 'CPU' | 'GPU'; points: Frame }
  | { type: 'error'; message: string };
