import path from 'node:path';
import { fileURLToPath } from 'node:url';
import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const DOMAIN_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'src/domain');

const MSG_OUT =
  'TD-04: il dominio non può importare moduli fuori da src/domain/ (import "{{spec}}").';
const MSG_REACT = 'TD-04: il dominio non può importare React ("{{spec}}").';
const MSG_TSX = 'TD-04: il dominio contiene solo file .ts: i file .tsx non sono ammessi.';
const MSG_ALIAS =
  'TD-04: il dominio non può usare alias o percorsi assoluti verso altre cartelle ("{{spec}}").';

// Regola locale (nessuna dipendenza): vale a qualunque profondità del file.
const domainBoundary = {
  meta: {
    type: 'problem',
    schema: [],
    messages: { out: MSG_OUT, react: MSG_REACT, alias: MSG_ALIAS, tsx: MSG_TSX },
  },
  create(context) {
    function check(node, spec) {
      if (typeof spec !== 'string') return;
      if (spec.startsWith('.')) {
        const target = path.resolve(path.dirname(context.filename), spec);
        const rel = path.relative(DOMAIN_DIR, target);
        if (rel.startsWith('..') || path.isAbsolute(rel)) {
          context.report({ node, messageId: 'out', data: { spec } });
        }
      } else if (/^(react|react-dom)(\/|$)/.test(spec)) {
        context.report({ node, messageId: 'react', data: { spec } });
      } else if (spec.startsWith('/') || spec.startsWith('@/') || spec.startsWith('src/')) {
        context.report({ node, messageId: 'alias', data: { spec } });
      }
    }
    const fromSource = (node) => {
      if (node.source) check(node.source, node.source.value);
    };
    return {
      Program(node) {
        if (context.filename.endsWith('.tsx')) context.report({ node, messageId: 'tsx' });
      },
      ImportDeclaration: fromSource,
      ExportNamedDeclaration: fromSource,
      ExportAllDeclaration: fromSource,
      ImportExpression(node) {
        const src = node.source;
        if (src.type === 'Literal') check(src, src.value);
        else if (src.type === 'TemplateLiteral' && src.expressions.length === 0) {
          check(src, src.quasis[0]?.value.cooked);
        }
      },
    };
  },
};

const localPlugin = { rules: { 'domain-boundary': domainBoundary } };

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
    files: ['scripts/**/*.mjs', '*.config.{js,ts}', 'tests/**/*.ts'],
    languageOptions: { globals: { ...globals.node } },
  },
  // TD-04: il dominio resta puro e testabile. La regola locale local/domain-boundary vale per
  // ogni file in src/domain/** a qualunque profondità. Controlla import statici, export con
  // sorgente (export ... from) e import() con stringa letterale. Un import relativo viene
  // risolto e deve restare dentro src/domain/. Sono vietati react, react-dom (e sottopercorsi),
  // gli alias '@/...', 'src/...' e i percorsi assoluti. Il dominio contiene solo file .ts:
  // un file .tsx in src/domain/ è un errore. Gli altri pacchetti npm sono ammessi.
  // Le API del browser non si vietano via import: la regola riguarda solo gli import.
  {
    files: ['src/domain/**/*.{ts,tsx}'],
    plugins: { local: localPlugin },
    rules: { 'local/domain-boundary': 'error' },
  },
);
