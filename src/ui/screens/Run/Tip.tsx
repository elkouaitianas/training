import type { ReactNode, Ref } from 'react';
import type { Tip, TipArt } from '../../../content';
import type { RunnerSnapshot } from '../../../runner';
import './tip.css';

/** Il conto iniziale più corto non ha cartolina. */
const MIN_COUNTDOWN_MS = 10_000;
const FROM_MS = 1000;
const TO_MS = 6000;
/** Durata dell'uscita, come in `tip.css`. */
const LEAVE_MS = 250;

/** Disegni nello stile dell'omino: il colore del testo, più poche tinte fisse. */
const ART: Record<TipArt, ReactNode> = {
  indica: (
    <>
      <circle cx="21" cy="10" r="7" fill="currentColor" stroke="none" />
      <path d="M21 22V36" strokeWidth="9" />
      <path d="M21 38L15 50M21 38L28 50M22 22L36 17L49 9M20 23L12 32" strokeWidth="6" />
    </>
  ),
  respira: (
    <>
      <circle cx="17" cy="11" r="7" fill="currentColor" stroke="none" />
      <path d="M17 23V36" strokeWidth="9" />
      <path d="M17 38L11 50M17 38L24 50M15 24L7 33M19 24L27 32" strokeWidth="5" />
      <path
        d="M30 9q5-5 10 0t12 0M30 18q5-5 10 0t12 0M30 27q5-5 10 0t12 0"
        stroke="#2f86c8"
        strokeWidth="3.5"
      />
    </>
  ),
  divano: (
    <>
      <rect x="9" y="12" width="40" height="26" rx="6" fill="#d9825c" stroke="none" />
      <rect x="3" y="33" width="52" height="13" rx="5" fill="#c05a33" stroke="none" />
      <path d="M8 46V50M50 46V50" stroke="#c05a33" strokeWidth="4" />
      <path d="M4 24V38M54 24V38" stroke="#c05a33" strokeWidth="7" />
      <circle cx="15" cy="22" r="6.5" fill="currentColor" stroke="none" />
      <path d="M22 29H33" strokeWidth="8" />
      <path d="M34 29L41 20L47 30M24 29L29 39" strokeWidth="5" />
    </>
  ),
  telecomando: (
    <>
      <rect x="18" y="14" width="22" height="38" rx="7" strokeWidth="4" />
      <circle cx="29" cy="23" r="4" fill="#d0503a" stroke="none" />
      <path d="M25 33h0M33 33h0M25 40h0M33 40h0M25 46h0M33 46h0" strokeWidth="4.5" />
      <path d="M22 9q7-4 14 0M17 5q12-6 24 0" stroke="#2f86c8" strokeWidth="3" />
    </>
  ),
  suda: (
    <>
      <circle cx="29" cy="14" r="9" fill="currentColor" stroke="none" />
      <path d="M29 28V38" strokeWidth="11" />
      <path d="M29 40L21 51M29 40L37 51M26 28L17 39M32 28L41 39" strokeWidth="5" />
      <path
        d="M11 5q6 8 0 11q-6-3 0-11zM47 5q6 8 0 11q-6-3 0-11zM50 23q5 7 0 9q-5-2 0-9zM8 23q5 7 0 9q-5-2 0-9z"
        fill="#2f86c8"
        stroke="none"
      />
    </>
  ),
};

export interface TipCardProps {
  tip: Tip;
  snapshot: RunnerSnapshot;
  /** `workoutElapsedMs` al tocco che l'ha chiusa; `null`: non ancora chiusa. */
  closedAt: number | null;
  onClose: () => void;
  buttonRef: Ref<HTMLButtonElement>;
}

/**
 * La cartolina con il consiglio (REQ-TIP-01). Si vede da 1 a 6 s del conto iniziale. Il tempo
 * viene solo dallo snapshot: pausa e ripresa funzionano da sole.
 */
export function TipCard({ tip, snapshot, closedAt, onClose, buttonRef }: TipCardProps) {
  const { segment, remainingMs, workoutElapsedMs } = snapshot;
  if (segment?.kind !== 'countdown' || segment.durationMs < MIN_COUNTDOWN_MS) return null;
  const elapsedMs = segment.durationMs - remainingMs;
  // Il tempo attivo non torna indietro: chiusa resta chiusa, anche se il conto ricomincia.
  const shown =
    elapsedMs >= FROM_MS &&
    elapsedMs < TO_MS + LEAVE_MS &&
    (closedAt === null || workoutElapsedMs < closedAt + LEAVE_MS);
  const leaving = closedAt !== null || elapsedMs >= TO_MS;

  return (
    // La regione esiste prima della cartolina: così il lettore di schermo la annuncia.
    <div role="status">
      {shown && (
        // `l-empty` e `data-tone`: i token del riposo, qui invertiti (`tip.css`).
        <button
          type="button"
          ref={buttonRef}
          className={leaving ? 'tip-card l-empty tip-out' : 'tip-card l-empty'}
          data-tone="rest"
          onClick={onClose}
        >
          <svg
            viewBox="0 0 58 54"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {ART[tip.art]}
          </svg>
          <span>
            {tip.text} <span className="sr-only">Tocca per chiudere.</span>
          </span>
        </button>
      )}
    </div>
  );
}
