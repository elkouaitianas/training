// node prototypes/coach-flow/build.mjs → index.html autonomo.
import { build } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const result = await build({
  configFile: false, publicDir: false, logLevel: 'error', define: { 'process.env.NODE_ENV': '"production"' },
  build: { write: false, cssMinify: false, lib: { entry: here + 'main.tsx', formats: ['iife'], name: 'lab', cssFileName: 'lab' } },
});
const files = [result].flat()[0].output;
const js = files.find((f) => f.type === 'chunk').code.replaceAll('</script', '<\\/script');
const css = files.find((f) => f.fileName.endsWith('.css')).source;
writeFileSync(here + 'index.html', readFileSync(here + 'template.html', 'utf8').replace('/*CSS*/', () => css).replace('/*APP*/', () => js));
