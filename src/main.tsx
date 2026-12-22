import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app';
import { applyTheme } from './ui/theme';
import './ui/theme/fonts.css';
import './ui/theme/tokens.css';

applyTheme();

// Solo nella build: il service worker rende l'app installabile e offline.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // Se la registrazione fallisce, l'app funziona comunque in rete.
  void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('Elemento radice non trovato');
}

const fixture = new URLSearchParams(location.search).get('fixture');
// `?fixture=<nome>` monta una pagina di prova (Playwright) invece dell'app.
const page = fixture
  ? import('./ui/screens/Run/fixtures').then(({ FixturePage }) => <FixturePage name={fixture} />)
  : Promise.resolve(<App />);

void page.then((content) => {
  createRoot(root).render(<StrictMode>{content}</StrictMode>);
});
