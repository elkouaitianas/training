// node prototypes/redesign-lab/livello/build.mjs <font.woff2> -> prototypes/redesign-lab/livello.html
import { build } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const out = await build({
  configFile: false, logLevel: 'warn', publicDir: false,
  build: { write: false, minify: false, target: 'es2022', lib: { entry: at('proto.ts'), formats: ['iife'], name: 'livello' } },
});
const code = [out].flat()[0].output[0].code.replaceAll('</script', '<\\/script');
const font = readFileSync(process.argv[2]).toString('base64');
const html = readFileSync(at('modello.html'), 'utf8')
  .replace('/*FONT*/', () => `@font-face{font-family:Schibsted;font-weight:400 900;src:url(data:font/woff2;base64,${font}) format("woff2")}`)
  .replace('/*SCRIPT*/', () => code);
writeFileSync(at('../livello.html'), html);
