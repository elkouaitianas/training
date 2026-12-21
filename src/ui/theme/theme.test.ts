import { applyTheme } from './index';

afterEach(() => {
  delete document.documentElement.dataset.theme;
});

it('REQ-UI-01: senza scelta usa Automatico', () => {
  applyTheme();
  expect(document.documentElement).toHaveAttribute('data-theme', 'auto');
});

it('REQ-UI-01: cambia subito la scelta sulla radice e torna al sistema', () => {
  for (const theme of ['light', 'dark', 'auto'] as const) {
    applyTheme(theme);
    expect(document.documentElement).toHaveAttribute('data-theme', theme);
  }
  applyTheme('light');
  applyTheme();
  expect(document.documentElement).toHaveAttribute('data-theme', 'auto');
});
