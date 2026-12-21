export type Theme = 'auto' | 'light' | 'dark';

/** La media query segue il sistema. Le impostazioni gestiscono la persistenza. */
export function applyTheme(theme: Theme = 'auto'): void {
  document.documentElement.dataset.theme = theme;
}
