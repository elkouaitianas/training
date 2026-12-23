import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { USEFUL_TIPS } from '../../../content';
import { fixtures, snapshotOf, timeline } from './fixtures';
import { TipCard, type TipCardProps } from './Tip';

afterEach(cleanup);

const countdown = (seconds: number) => ({ ...timeline[0]!, durationMs: seconds * 1000 });
const TEXT = USEFUL_TIPS[0]!.text;

/** La cartolina a `ms` dall'inizio di un conto di `seconds` secondi. */
function at(ms: number, { seconds = 10, ...props }: Partial<TipCardProps> & { seconds?: number }) {
  const segment = countdown(seconds);
  const snapshot = {
    ...snapshotOf(segment, 0),
    remainingMs: segment.durationMs - ms,
    workoutElapsedMs: ms,
  };
  return (
    <TipCard
      tip={USEFUL_TIPS[0]!}
      snapshot={snapshot}
      closedAt={null}
      onClose={() => undefined}
      buttonRef={null}
      {...props}
    />
  );
}

const card = () => screen.queryByRole('button');
const leaving = () => card()!.classList.contains('tip-out');

describe('TipCard', () => {
  it('REQ-TIP-01: si vede da 1 a 6 s del conto iniziale, poi esce ed è tolta', () => {
    const view = render(at(999, {}));
    expect(card()).toBeNull();
    view.rerender(at(1000, {}));
    expect(card()).toHaveTextContent(TEXT);
    expect(leaving()).toBe(false);
    view.rerender(at(5999, {}));
    expect(leaving()).toBe(false);
    view.rerender(at(6000, {}));
    expect(leaving()).toBe(true);
    view.rerender(at(6249, {}));
    expect(card()).not.toBeNull();
    view.rerender(at(6250, {}));
    expect(card()).toBeNull();
  });

  it('REQ-TIP-01: con un conto sotto i 10 s non c’è', () => {
    render(at(3000, { seconds: 9 }));
    expect(card()).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('REQ-TIP-01: fuori dal conto iniziale non c’è', () => {
    render(at(3000, { snapshot: fixtures.rest }));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('REQ-TIP-01: chiusa, esce per 250 ms e non torna anche se il conto ricomincia', () => {
    const view = render(at(3000, { closedAt: 3000 }));
    expect(leaving()).toBe(true);
    view.rerender(at(3249, { closedAt: 3000 }));
    expect(card()).not.toBeNull();
    view.rerender(at(3250, { closedAt: 3000 }));
    expect(card()).toBeNull();
    // Conto ricominciato: 2 s nella fase, 8 s di tempo attivo.
    const segment = countdown(10);
    const again = { ...snapshotOf(segment, 0.2), workoutElapsedMs: 8000 };
    view.rerender(at(0, { closedAt: 3000, snapshot: again }));
    expect(card()).toBeNull();
  });

  it('REQ-TIP-01 REQ-RUN-13: il lettore di schermo ha la frase in una regione e sa che si chiude', () => {
    const onClose = vi.fn();
    const view = render(at(0, { onClose }));
    const region = screen.getByRole('status');
    expect(region).toBeEmptyDOMElement();
    view.rerender(at(1000, { onClose }));
    expect(screen.getByRole('status')).toBe(region);
    expect(region.textContent).toBe(`${TEXT} Tocca per chiudere.`);
    expect(card()).toHaveAccessibleName(`${TEXT} Tocca per chiudere.`);
    expect(card()!.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    fireEvent.click(card()!);
    expect(onClose).toHaveBeenCalledOnce();
  });
});
