import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { model } from '../../scripts/coach-model.ts';

// Pagina di prova "Coach" (T-925): build separata in dist/coach-lab, dopo quella dell'app.
const root = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(root, '../..');

const WASM = ['vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm'];
const MODELS = {
  lite: '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a',
  full: '5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1',
};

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
