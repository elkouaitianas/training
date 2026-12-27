import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import { coachAssets } from './scripts/coach-assets.ts';

// --l-bg del tema scuro (src/ui/theme/level.css). L'E2E `offline.spec.ts` controlla che coincidano.
const DARK_BG = '#0a1230';

export default defineConfig({
  base: '/training/',
  // Il worker del Coach importa il caricatore del wasm: serve il formato a moduli.
  worker: { format: 'es' },
  plugins: [
    react(),
    coachAssets(), // file del Coach in dist/coach (T-932)
    // Precache di tutta la build. `prompt` senza richiesta di aggiornamento: la nuova versione
    // si attiva solo quando l'app è stata chiusa, quindi mai durante un allenamento.
    VitePWA({
      registerType: 'prompt',
      injectRegister: false, // la registrazione è in src/main.tsx
      includeManifestIcons: false, // le icone sono già in globPatterns
      // Il manifest lo aggiunge già il plugin.
      workbox: {
        globPatterns: ['**/*'],
        // I file del Coach (circa 21 MB) si scaricano solo se lo si accende, in una cache loro.
        globIgnores: ['manifest.webmanifest', 'coach/**'],
        // La pagina di prova (tools/coach-lab) non è l'app: il suo indirizzo va in rete.
        navigateFallbackDenylist: [/^\/training\/coach-lab/],
      },
      manifest: {
        name: 'Home Workout',
        short_name: 'Workout',
        lang: 'it',
        display: 'standalone',
        orientation: 'any',
        start_url: '/training/',
        scope: '/training/',
        theme_color: DARK_BG,
        background_color: DARK_BG,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
  test: {
    // jsdom per tutti i test (più semplice); i test .ts del dominio non usano il DOM.
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'tools/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: [
        'src/domain/**',
        'src/animation/**',
        'src/feedback/**',
        'src/storage/**',
        'src/platform/**',
        'src/runner/**',
        'src/ui/screens/Run/**',
        'src/ui/screens/{Pause,Summary,Workout}/**',
        'src/ui/screens/PreStart/**',
        'src/ui/screens/Home/**',
        'src/ui/screens/Settings/**',
        'src/ui/screens/History/**',
        'src/ui/screens/Coach/**',
        'src/ui/components/**',
        'src/app/**',
      ],
      exclude: ['**/*.test.{ts,tsx}', '**/index.ts'],
      // Soglie per area (TEST_STRATEGY §3). Le cartelle ancora vuote non fanno fallire il comando.
      thresholds: {
        'src/domain/**': { lines: 95, branches: 90 },
        'src/animation/**': { lines: 85, branches: 80 },
        'src/feedback/cues.ts': { lines: 85, branches: 80 },
        'src/feedback/**': { lines: 85, branches: 80 },
        'src/storage/**': { lines: 85, branches: 80 },
        'src/platform/**': { lines: 85, branches: 80 },
        'src/runner/**': { lines: 90, branches: 85 },
        'src/ui/screens/Run/**': { lines: 90, branches: 85 },
        'src/ui/screens/{Pause,Summary,Workout}/**': { lines: 90, branches: 85 },
        'src/ui/screens/PreStart/**': { lines: 90, branches: 85 },
        'src/ui/screens/Home/**': { lines: 90, branches: 85 },
        'src/ui/screens/Settings/**': { lines: 90, branches: 85 },
        'src/ui/screens/History/**': { lines: 90, branches: 85 },
        'src/ui/screens/Coach/**': { lines: 90, branches: 85 },
        'src/ui/components/**': { lines: 90, branches: 85 },
        'src/app/**': { lines: 90, branches: 85 },
      },
    },
  },
});
