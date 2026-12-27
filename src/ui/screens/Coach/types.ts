// Ciò che le schermate sanno del Coach (T-935). Solo tipi: il codice si carica a richiesta.
import type { ComponentType, ReactNode } from 'react';
import type { Exercise } from '../../../domain/model/types';
import type { Feedback } from '../../../feedback';
import type { Runner } from '../../../runner';

/** Perché il Coach non si è acceso. */
export type CoachFailure =
  'denied' | 'missing' | 'busy' | 'camera' | 'network' | 'quota' | 'damaged' | 'detector' | 'lost';

export type Preparing =
  { stage: 'camera' | 'load' } | { stage: 'download'; received: number; total: number };

/** Ciò che si può perdere dopo l'accensione. */
export type CoachFault = Extract<CoachFailure, 'lost' | 'detector'>;

/** Lato dello schermo (l'immagine è specchiata). */
export type ScreenSide = 'left' | 'right';

export interface CoachView {
  /** Specchio grande al posto della schermata: posizione, o fuori dall'inquadratura. */
  mirror: { message: string } | null;
  edge: ScreenSide | null;
  /** Serie contata in corso: si vede la sagoma. */
  sagoma: boolean;
  /** Sottotitolo dell'esercizio; `null`: quello di sempre. */
  hint: string | null;
  /** Tempo di lavoro da cui riparte la figura guida; `null`: la figura segue il segmento. */
  guideFromMs: number | null;
  /** Per il riepilogo: almeno una ripetizione contata, e almeno un affondo. */
  counted: boolean;
  lunges: boolean;
  /** Fotocamera persa o rilevamento guasto: il Coach non riprende. */
  failure: CoachFault | null;
}

export interface MirrorProps {
  stream: MediaStream | null;
  name: string;
  message: string;
  exercise: Exercise;
  count: ReactNode;
  meta: ReactNode;
  controls: ReactNode;
  guideMs: number;
  reducedMotion: boolean;
}

/** Un Coach acceso: vive dall'accensione alla fine dell'allenamento. */
export interface CoachSession {
  /** Apre la fotocamera, scarica i file e avvia il rilevamento. */
  prepare(onProgress: (step: Preparing) => void): Promise<void>;
  /** Segue un allenamento. Ritorna la funzione che smette di seguirlo. */
  bind(runner: Runner, feedback: Feedback, exerciseOf: (id: string) => Exercise): () => void;
  subscribe(listener: () => void): () => void;
  getView(): CoachView;
  stream(): MediaStream | null;
  /** Il posto della sagoma sulla schermata. */
  setSlot(element: HTMLElement | null): void;
  /** Spegne tutto: fotocamera, rilevamento, scaricamento in corso. */
  dispose(): void;
  Mirror: ComponentType<MirrorProps>;
}
