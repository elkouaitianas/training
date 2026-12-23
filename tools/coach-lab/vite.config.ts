import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

// Pagina di prova "Coach" (T-925): build separata in dist/coach-lab, dopo quella dell'app.
const root = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(root, '../..');

const WASM = ['vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm'];
const MODELS = {
  lite: '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a',
  full: '5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1',
};

const sha256 = (data: Buffer) => createHash('sha256').update(data).digest('hex');

/** Modello dalla cache locale o da Google (versione 1 fissata), sempre controllato. */
async function model(name: string, hash: string): Promise<Buffer> {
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

/** Copia nella build il runtime WASM del pacchetto e i due modelli. */
const assets = (): Plugin => ({
  name: 'coach-lab-assets',
  apply: 'build',
  async generateBundle() {
    const wasm = path.join(repo, 'node_modules/@mediapipe/tasks-vision/wasm');
    for (const file of WASM) {
      const source = await readFile(path.join(wasm, file));
      this.emitFile({ type: 'asset', fileName: `wasm/${file}`, source });
    }
    for (const [name, hash] of Object.entries(MODELS)) {
      const source = await model(name, hash);
      this.emitFile({ type: 'asset', fileName: `models/pose_landmarker_${name}.task`, source });
    }
  },
});

export default defineConfig({
  root,
  base: './',
  publicDir: false,
  plugins: [assets()],
  worker: { format: 'es' },
  build: {
    outDir: path.join(repo, 'dist/coach-lab'),
    emptyOutDir: true,
    // Il precaricamento dei moduli userebbe `document` anche nel worker.
    modulePreload: false,
    chunkSizeWarningLimit: 600,
  },
});
