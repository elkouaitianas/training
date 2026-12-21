import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app';
import { applyTheme } from './ui/theme';
import './ui/theme/fonts.css';
import './ui/theme/tokens.css';

applyTheme();

const root = document.getElementById('root');
if (!root) {
  throw new Error('Elemento radice non trovato');
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
