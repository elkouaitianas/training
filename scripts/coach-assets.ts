// Copia in `dist/coach` i file del Coach (T-932): il wasm dal pacchetto, il modello con lo
// stesso meccanismo e la stessa cache della pagina di prova. Il precache li ignora.
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { COACH_FILES, type CoachFile } from '../src/platform/coach/files.ts';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';

const sha256 = (data: Buffer) => createHash('sha256').update(data).digest('hex');

async function model({ sha256: hash }: CoachFile): Promise<Buffer> {
  const cache = path.join(repo, 'node_modules/.cache/coach-lab', hash);
  const cached = await readFile(cache).catch(() => null);
  if (cached && sha256(cached) === hash) return cached;
  let failure: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      // `fetch` di Node usa il proxy solo con NODE_USE_ENV_PROXY=1.
      const response = await fetch(MODEL_URL, { signal: AbortSignal.timeout(60_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = Buffer.from(await response.arrayBuffer());
      if (sha256(data) !== hash) throw new Error('SHA-256 diverso da quello atteso');
      await mkdir(path.dirname(cache), { recursive: true });
      await writeFile(`${cache}.${process.pid}`, data);
      await rename(`${cache}.${process.pid}`, cache);
      return data;
    } catch (error) {
      failure = error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
    }
  }
  throw new Error(`Modello del Coach non scaricato: ${String(failure)}`);
}

export const coachAssets = (): Plugin => ({
  name: 'coach-assets',
  apply: 'build',
  async generateBundle() {
    const wasm = path.join(repo, 'node_modules/@mediapipe/tasks-vision/wasm');
    for (const file of Object.values(COACH_FILES)) {
      const source =
        file === COACH_FILES.model ? await model(file) : await readFile(path.join(wasm, file.path));
      // Un pacchetto aggiornato senza aggiornare `files.ts` ferma la build.
      if (source.length !== file.bytes || sha256(source) !== file.sha256) {
        throw new Error(`Coach: ${file.path} è diverso da src/platform/coach/files.ts`);
      }
      this.emitFile({ type: 'asset', fileName: `coach/${file.path}`, source });
    }
  },
});
