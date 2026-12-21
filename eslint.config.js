import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'playwright-report', 'test-results', 'prototypes', 'docs'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
    plugins: { 'react-hooks': reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
  },
  {
    files: ['*.config.{js,ts}', 'tests/**/*.ts'],
    languageOptions: { globals: { ...globals.node } },
  },
  // TD-04: il dominio resta puro e testabile. I file in src/domain/** non possono importare
  // react, react-dom né alcun modulo fuori da src/domain/ (percorsi relativi che escono dalla
  // cartella, alias o altre cartelle di src). Sono ammessi solo import dentro src/domain/ e,
  // se serve, pacchetti non UI. Le API del browser non si vietano via import: la regola
  // riguarda solo gli import.
  {
    files: ['src/domain/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'react', message: 'Il dominio non può importare React (TD-04).' },
            { name: 'react-dom', message: 'Il dominio non può importare React DOM (TD-04).' },
          ],
          patterns: [
            {
              group: ['react/*', 'react-dom/*'],
              message: 'Il dominio non può importare React (TD-04).',
            },
            {
              group: ['../../*', '../../../*', '../../../../*'],
              message: 'Il dominio non può importare moduli fuori da src/domain/ (TD-04).',
            },
            {
              group: ['@/*', 'src/*', '/src/*'],
              message: 'Il dominio non può importare moduli fuori da src/domain/ (TD-04).',
            },
          ],
        },
      ],
    },
  },
);
