// Il modello del Coach per le due build: l'app (`coach-assets.ts`) e la pagina di prova.
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const sha256 = (data: Buffer) => createHash('sha256').update(data).digest('hex');

/** Modello dalla cache locale o da Google (versione 1 fissata), sempre controllato. */
export async function model(name: string, hash: string): Promise<Buffer> {
  const cache = path.join(repo, 'node_modules/.cache/coach-lab', hash);
  const cached = await readFile(cache).catch(() => null);
  if (cached && sha256(cached) === hash) return cached;
  const file = `pose_landmarker_${name}`;
  const url = `https://storage.googleapis.com/mediapipe-models/pose_landmarker/${file}/float16/1/${file}.task`;
  let failure: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      // `fetch` di Node usa il proxy solo con NODE_USE_ENV_PROXY=1.
      const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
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
  throw new Error(`Modello ${name} non scaricato: ${String(failure)}`);
}
