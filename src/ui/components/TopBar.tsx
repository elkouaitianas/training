import '../theme/level.css';
import './topbar.css';

export interface TopBarProps {
  title: string;
  onBack: () => void;
}

/** Intestazione delle pagine che scorrono: Indietro e titolo. Sta in una `.l-page`. */
export function TopBar({ title, onBack }: TopBarProps) {
  return (
    <header className="top-bar">
      <button type="button" aria-label="Indietro" onClick={onBack}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </button>
      <h1>{title}</h1>
    </header>
  );
}
