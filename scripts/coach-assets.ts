// Copia in `dist/coach` i file del Coach (T-932): il wasm dal pacchetto, il modello con lo
// stesso meccanismo e la stessa cache della pagina di prova. Il precache li ignora.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { COACH_FILES } from '../src/platform/coach/files.ts';
import { model, sha256 } from './coach-model.ts';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const coachAssets = (): Plugin => ({
  name: 'coach-assets',
  apply: 'build',
  async generateBundle() {
    const wasm = path.join(repo, 'node_modules/@mediapipe/tasks-vision/wasm');
    for (const file of Object.values(COACH_FILES)) {
      const source =
        file === COACH_FILES.model
          ? await model('full', file.sha256)
          : await readFile(path.join(wasm, file.path));
      // Un pacchetto aggiornato senza aggiornare `files.ts` ferma la build.
      if (source.length !== file.bytes || sha256(source) !== file.sha256) {
        throw new Error(`Coach: ${file.path} è diverso da src/platform/coach/files.ts`);
      }
      this.emitFile({ type: 'asset', fileName: `coach/${file.path}`, source });
    }
  },
});
