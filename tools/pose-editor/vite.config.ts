import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Strumento solo per lo sviluppo: non fa parte della build dell'app (vedi README).
const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root,
  base: './',
  plugins: [react()],
  // Porta di partenza 5174; se è occupata Vite ne sceglie un'altra libera.
  server: { port: 5174, strictPort: false },
});
