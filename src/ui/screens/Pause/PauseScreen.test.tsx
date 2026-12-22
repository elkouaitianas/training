import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { exerciseOf, FixturePage, fixtures } from '../Run/fixtures';
import { PauseScreen, type PauseScreenProps } from './PauseScreen';

afterEach(cleanup);

function show(over: Partial<PauseScreenProps> = {}) {
  const props: PauseScreenProps = {
    snapshot: fixtures.reps,
    exerciseOf,
    onResume: vi.fn(),
    onRestart: vi.fn(),
    onSkip: vi.fn(),
    onEnd: vi.fn(),
    ...over,
  };
  render(<PauseScreen {...props} />);
  return props;
}

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const names = () => screen.getAllByRole('button').map((b) => b.textContent);
const meta = () => document.querySelector('.pause-meta')!.textContent;
const calls = (p: PauseScreenProps) =>
  [p.onResume, p.onRestart, p.onSkip, p.onEnd].map((f) => vi.mocked(f).mock.calls.length);
const MENU = ['Riprendi', 'Ricomincia esercizio', 'Salta esercizio', 'Termina allenamento'];

describe('PauseScreen', () => {
  it('REQ-RUN-09: mostra esercizio, giro, tempo trascorso e i quattro pulsanti', () => {
    show();
    expect(screen.getByRole('heading').textContent).toBe('In pausa');
    expect(meta()).toBe('Flessioni, giro 2 di 5Tempo trascorso 04:32');
    expect(names()).toEqual(MENU);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it.each(['rest', 'transition', 'countdown'] as const)(
    'REQ-RUN-09: in fase %s indica il prossimo esercizio',
    (kind) => {
      show({ snapshot: fixtures[kind] });
      const name = exerciseOf(fixtures[kind].segment!.exerciseId!).name;
      expect(meta()).toContain(`Prossimo: ${name}, giro ${fixtures[kind].currentRound} di 5`);
    },
  );

  it.each([
    ['Riprendi', [1, 0, 0, 0]],
    ['Ricomincia esercizio', [0, 1, 0, 0]],
    ['Salta esercizio', [0, 0, 1, 0]],
  ])('REQ-RUN-09 / D-030: "%s" chiama solo la sua azione', (name, expected) => {
    const props = show();
    press(name);
    expect(calls(props)).toEqual(expected);
  });

  it('REQ-RUN-09: "Termina allenamento" chiede conferma; il fuoco va su Annulla', () => {
    const props = show();
    press('Termina allenamento');
    expect(
      screen.getByRole('alertdialog', { name: 'Terminare l’allenamento?' }),
    ).toBeInTheDocument();
    expect(names()).toEqual(['Sì, termina', 'Annulla']);
    expect(screen.getByRole('button', { name: 'Annulla' })).toHaveFocus();
    expect(calls(props)).toEqual([0, 0, 0, 0]);
  });

  it('REQ-RUN-09: Annulla torna alla pausa senza azioni', () => {
    const props = show();
    press('Termina allenamento');
    press('Annulla');
    expect(names()).toEqual(MENU);
    expect(calls(props)).toEqual([0, 0, 0, 0]);
  });

  it('REQ-RUN-09 / REQ-NFR-05: dopo "Annulla" il fuoco torna su "Termina allenamento"', () => {
    show();
    // All'apertura della pausa nessun pulsante prende il fuoco.
    expect(document.body).toHaveFocus();
    for (let i = 0; i < 2; i++) {
      press('Termina allenamento');
      press('Annulla');
      expect(screen.getByRole('button', { name: 'Termina allenamento' })).toHaveFocus();
    }
  });

  it('REQ-RUN-09: "Sì, termina" chiama solo onEnd', () => {
    const props = show();
    press('Termina allenamento');
    press('Sì, termina');
    expect(calls(props)).toEqual([0, 0, 0, 1]);
  });

  it('REQ-RUN-09: senza segmento non mostra nulla', () => {
    show({ snapshot: { ...fixtures.reps, segment: null } });
    expect(document.body.textContent).toBe('');
  });

  it('REQ-RUN-09: la pagina di prova "pause" mostra la pausa', () => {
    render(<FixturePage name="pause" />);
    expect(names()).toEqual(MENU);
    for (const name of MENU) press(name);
    press('Sì, termina');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('REQ-RUN-09 / REQ-UI-01: blu pieno senza ritaglio; la conferma è un foglio chiaro', () => {
    show();
    const main = screen.getByRole('main');
    expect(main).toHaveClass('pause', 'l-full');
    expect(main.getAttribute('style')).toBeNull();
    press('Termina allenamento');
    expect(screen.getByRole('alertdialog')).toHaveClass('l-empty');
  });
});
