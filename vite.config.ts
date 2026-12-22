import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/training/',
  plugins: [react()],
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
        'src/ui/components/**': { lines: 90, branches: 85 },
        'src/app/**': { lines: 90, branches: 85 },
      },
    },
  },
});
