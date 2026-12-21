import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Editor } from './Editor';

const el = document.getElementById('root');
if (!el) throw new Error('Elemento #root mancante');
createRoot(el).render(
  <StrictMode>
    <Editor />
  </StrictMode>,
);
