/// <reference lib="dom" />
/// <reference types="vite/client" />
// T-932: nessuna schermata usa ancora il Coach. L'E2E compila questo file e lo inserisce nella
// pagina dell'app: usa il modulo vero e avvia il rilevamento sui file letti dalla cache.
import { coachStore, type CoachData } from '../../../src/platform/coach';
import Worker from './worker.ts?worker&inline';

/** Quante persone vede in un fotogramma vuoto: la risposta dimostra che il rilevamento gira. */
function detect(data: CoachData): Promise<number> {
  const worker = new Worker();
  return new Promise<number>((resolve, reject) => {
    worker.onmessage = ({ data: answer }: MessageEvent<{ poses?: number; error?: string }>) => {
      if (answer.error !== undefined) reject(new Error(answer.error));
      else resolve(answer.poses!);
    };
    worker.onerror = (event) => reject(new Error(event.message));
    worker.postMessage(data);
  }).finally(() => worker.terminate());
}

Object.assign(window, { coach: { store: coachStore, detect } });
