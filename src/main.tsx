import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app';
import { createAppUpdate } from './platform';
import { applyTheme } from './ui/theme';
import './ui/theme/fonts.css';
import './ui/theme/tokens.css';

applyTheme();

// Solo nella build: il service worker rende l'app installabile e offline.
const update =
  import.meta.env.PROD && 'serviceWorker' in navigator
    ? createAppUpdate({
        register: () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`),
        reload: () => location.reload(),
      })
    : undefined;

const root = document.getElementById('root');
if (!root) {
  throw new Error('Elemento radice non trovato');
}

const fixture = new URLSearchParams(location.search).get('fixture');
// `?fixture=<nome>` monta una pagina di prova (Playwright) invece dell'app.
const page = fixture
  ? import('./ui/screens/Run/fixtures').then(({ FixturePage }) => <FixturePage name={fixture} />)
  : Promise.resolve(<App {...(update && { update })} />);

void page.then((content) => {
  createRoot(root).render(<StrictMode>{content}</StrictMode>);
});
