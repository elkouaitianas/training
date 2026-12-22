import { useRef, type ReactNode } from 'react';
import '../theme/level.css';
import './level.css';

export interface LevelProps {
  /** Frazione piena, dal basso. Fuori da 0–1 viene limitata. */
  value: number;
  tone: 'work' | 'rest';
  children: ReactNode;
}

/** Posizione di `node` sotto `from`: a ogni passo l'indice tra i fratelli. */
function pathFrom(from: Element, node: Element): number[] {
  const path: number[] = [];
  for (let el = node; el !== from; el = el.parentElement!) {
    path.unshift(Array.prototype.indexOf.call(el.parentElement!.children, el));
  }
  return path;
}

/**
 * Segna nello strato sopra il gemello di `focused`, se il suo fuoco è visibile (da tastiera).
 * Il segno sta sul nodo: resta anche quando i figli si ridisegnano.
 */
function mirrorFocus(empty: Element, full: Element, focused: Element | null): void {
  full.querySelector('[data-l-focus]')?.removeAttribute('data-l-focus');
  if (!focused?.matches(':focus-visible')) return;
  let twin: Element | undefined = full;
  for (const index of pathFrom(empty, focused)) twin = twin?.children[index];
  twin?.setAttribute('data-l-focus', '');
}

/**
 * La pressione di un pulsante non si vede sotto il colore: segna il gemello con `data-l-press`
 * finché il puntatore resta giù.
 */
function mirrorPress(empty: Element, full: Element, target: Element): void {
  const button = target.closest('button');
  if (!button) return;
  let twin: Element | undefined = full;
  for (const index of pathFrom(empty, button)) twin = twin?.children[index];
  twin?.setAttribute('data-l-press', '');
  const release = new AbortController();
  const clear = () => {
    twin?.removeAttribute('data-l-press');
    release.abort();
  };
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, clear, { capture: true, signal: release.signal });
  }
}

/**
 * Il campo di colore che mostra il tempo. Disegna `children` due volte: sotto sullo sfondo
 * vuoto, sopra sul colore pieno, ritagliato dal basso alla frazione `value`.
 * Tocchi, tastiera e lettori di schermo usano solo lo strato sotto.
 *
 * `children` deve essere solo presentazione: niente stato proprio (le due copie
 * divergerebbero), niente scorrimento, niente `id` o `autoFocus`.
 */
export function Level({ value, tone, children }: LevelProps) {
  const emptyRef = useRef<HTMLDivElement>(null);
  const fullRef = useRef<HTMLDivElement>(null);
  // `value > 0` scarta anche NaN.
  const fill = value > 0 ? Math.min(value, 1) : 0;
  const mirror = (focused: Element | null) =>
    mirrorFocus(emptyRef.current!, fullRef.current!, focused);

  return (
    <div className="level">
      {/* keyup: un tasto rende visibile anche il fuoco dato con il puntatore. */}
      <div
        className="l-empty"
        data-tone={tone}
        ref={emptyRef}
        onFocus={(event) => mirror(event.target)}
        onBlur={() => mirror(null)}
        onKeyUp={(event) => mirror(event.target as Element)}
        onPointerDown={(event) =>
          mirrorPress(emptyRef.current!, fullRef.current!, event.target as Element)
        }
      >
        {children}
      </div>
      <div
        className="l-full"
        data-tone={tone}
        ref={fullRef}
        inert
        aria-hidden="true"
        style={{ clipPath: `inset(${(1 - fill) * 100}% 0 0 0)` }}
      >
        {children}
      </div>
    </div>
  );
}
