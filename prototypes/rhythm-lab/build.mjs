// node prototypes/rhythm-lab/build.mjs → index.html autonomo.
import { build } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const result = await build({
  configFile: false, logLevel: 'error', define: { 'process.env.NODE_ENV': '"production"' },
  build: { write: false, lib: { entry: here + 'main.tsx', formats: ['iife'], name: 'lab' } },
});
const js = [result].flat()[0].output[0].code.replaceAll('</script', '<\\/script');
writeFileSync(here + 'index.html', readFileSync(here + 'template.html', 'utf8').replace('/*APP*/', () => js));
