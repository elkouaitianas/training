import type { ThemeChoice } from '../../storage';
import './level.css';

/** La media query segue il sistema. Le impostazioni gestiscono la persistenza. */
export function applyTheme(theme: ThemeChoice = 'auto'): void {
  document.documentElement.dataset.theme = theme;
}
