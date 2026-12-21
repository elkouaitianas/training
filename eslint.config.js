import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const OUT_MSG = 'Il dominio non può importare moduli fuori da src/domain/ (TD-04).';
const MAX_DEPTH = 5;

function domainBlocks() {
  return Array.from({ length: MAX_DEPTH + 1 }, (_, depth) => ({
    files: [`src/domain/${'*/'.repeat(depth)}*.{ts,tsx}`],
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
            { group: [`${'../'.repeat(depth + 1)}*`], message: OUT_MSG },
            { group: ['@/*', 'src/*', '/src/*'], message: OUT_MSG },
          ],
        },
      ],
    },
  }));
}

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
  // react, react-dom né alcun modulo fuori da src/domain/ (alias, altre cartelle di src).
  // Il divieto sugli import relativi dipende dalla profondità del file: un file in
  // src/domain/ esce dal dominio con '../', uno in src/domain/<a>/ con '../../', e così via.
  // Per questo c'è un blocco per ogni profondità (da 0 a 5 sottocartelle sotto src/domain).
  // Gli import relativi interni al dominio restano ammessi a ogni profondità.
  // Le API del browser non si vietano via import: la regola riguarda solo gli import.
  ...domainBlocks(),
);
