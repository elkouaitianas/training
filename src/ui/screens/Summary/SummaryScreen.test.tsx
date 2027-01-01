import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FixturePage } from '../Run/fixtures';
import { SummaryScreen, type SummaryScreenProps } from './SummaryScreen';
import { countsText, ordinalText } from './text';

afterEach(cleanup);

const text = (selector: string) => document.querySelector(selector)?.textContent ?? null;
const title = () => screen.getByRole('heading', { level: 1 }).textContent;
const time = () => document.querySelector('.summary-time')!.lastChild!.textContent;

const summary = {
  durationMs: 804_999,
  exercisesCompleted: 20,
  roundsCompleted: 5,
  completed: true,
};
const week = {
  count: 3,
  durationMs: 0,
  days: [true, false, true, false, true, false, false],
};

const show = (props: Partial<SummaryScreenProps> = {}) =>
  render(
    <SummaryScreen
      name="Circuito classico"
      summary={summary}
      week={week}
      onExit={vi.fn()}
      {...props}
    />,
  );

describe('SummaryScreen', () => {
  it.each([
    [true, 'Completato', 'cheer'],
    [false, 'Interrotto', 'stand'],
  ])('REQ-RUN-15: completed %s: nome, "%s", figura, durata, conti', (completed, state, pose) => {
    show({ summary: { ...summary, completed } });
    expect(title()).toBe('Circuito classico');
    expect(text('.summary-state')).toBe(state);
    expect(time()).toBe('13:24');
    expect(text('.summary-counts')).toBe('5 giri, 20 esercizi');
    const figure = document.querySelector('svg')!;
    expect(figure.getAttribute('data-pose')).toBe(pose);
    expect(figure.classList.contains('summary-cheer')).toBe(completed);
    // Ordine di lettura: nome, stato, figura, durata, conti, settimana.
    const order = ['h1', '.summary-state', 'svg', '.summary-time', '.summary-counts', 'ul'];
    const nodes = order.map((s) => document.querySelector(s)!);
    nodes.slice(1).forEach((node, i) => {
      expect(nodes[i]!.compareDocumentPosition(node)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });
  });

  it('REQ-RUN-15: braccia in alto se completato, in basso se interrotto', () => {
    const forearms = () =>
      [...document.querySelectorAll('[data-part="forearm"]')].map((p) => p.getAttribute('d'));
    show();
    const up = forearms();
    cleanup();
    show({ summary: { ...summary, completed: false } });
    expect(forearms()).toHaveLength(2);
    expect(forearms()).not.toEqual(up);
  });

  it('REQ-RUN-15: la riga della settimana e i sette giorni da lunedì', () => {
    show();
    expect(text('.summary-ordinal')).toBe('Terzo della settimana');
    const days = [...document.querySelectorAll('.summary-days li')];
    expect(days.map((d) => d.querySelector('[aria-hidden]')!.textContent).join('')).toBe('LMMGVSD');
    expect(days.map((d) => d.hasAttribute('data-done'))).toEqual(week.days);
    expect(days[0]).toHaveTextContent('Lunedì, fatto');
    expect(days[1]).toHaveTextContent('Martedì, non fatto');
  });

  it('REQ-RUN-15: senza settimana il posto resta, vuoto e nascosto', () => {
    show({ week: null });
    const block = document.querySelector('.summary-week')!;
    expect(block).toHaveAttribute('data-empty');
    expect(text('.summary-ordinal')!.trim()).toBe('');
    expect(block.querySelectorAll('li')).toHaveLength(7);
    expect(block.querySelectorAll('li[data-done]')).toHaveLength(0);
  });

  it.each([
    [1, 'Primo della settimana'],
    [2, 'Secondo della settimana'],
    [3, 'Terzo della settimana'],
    [4, 'Quarto della settimana'],
    [5, 'Quinto della settimana'],
    [6, 'Sesto della settimana'],
    [7, 'Settimo della settimana'],
    [8, 'Ottavo della settimana'],
    [9, 'Nono della settimana'],
    [10, 'Decimo della settimana'],
    [11, '11 allenamenti questa settimana'],
    [21, '21 allenamenti questa settimana'],
  ])('REQ-RUN-15: allenamento numero %i: "%s"', (count, expected) => {
    expect(ordinalText(count)).toBe(expected);
  });

  it.each([
    [1, 1, '1 giro, 1 esercizio'],
    [0, 0, '0 giri, 0 esercizi'],
    [2, 1, '2 giri, 1 esercizio'],
    [1, 2, '1 giro, 2 esercizi'],
  ])('REQ-RUN-15: %i e %i: "%s"', (rounds, exercises, expected) => {
    expect(countsText(rounds, exercises)).toBe(expected);
  });

  it('REQ-RUN-15: "Fine" chiama onExit una volta', () => {
    const onExit = vi.fn();
    show({ onExit });
    expect(onExit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Fine' }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['summary', 'Completato', '12:34'],
    ['summary-ended', 'Interrotto', '04:32'],
  ])('REQ-RUN-15: la pagina di prova "%s" mostra il riepilogo', (name, state, duration) => {
    render(<FixturePage name={name} />);
    fireEvent.click(screen.getByRole('button', { name: 'Fine' }));
    expect(text('.summary-state')).toBe(state);
    expect(time()).toBe(duration);
  });

  it('REQ-RUN-15 / REQ-UI-01: blu pieno senza ritaglio, "Fine" fuori dalla parte che scorre', () => {
    render(<FixturePage name="summary" />);
    const main = screen.getByRole('main');
    expect(main).toHaveClass('summary', 'l-full');
    expect(main.getAttribute('style')).toBeNull();
    expect(screen.getByRole('button', { name: 'Fine' }).parentElement).toBe(main);
  });
});

describe('SummaryScreen con il Coach (T-935)', () => {
  it('distingue le serie incomplete, senza cambiare gli esercizi completati', () => {
    show({ coach: { incomplete: 2, counted: false, lunges: true } });
    expect(text('.summary-counts')).toBe('5 giri, 20 esercizi');
    expect(text('.summary-incomplete')).toBe('Serie incomplete: 2');
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('REQ-COA-04: la domanda è facoltativa e la risposta si vede', () => {
    const onExit = vi.fn();
    show({ onExit, coach: { incomplete: 0, counted: true, lunges: false } });
    expect(text('.summary-incomplete')).toBeNull();
    const group = screen.getByRole('group', { name: 'Il conto era giusto?' });
    const [yes, no] = [...group.querySelectorAll('button')];
    expect([yes!.textContent, no!.textContent]).toEqual(['Sì', 'No']);
    expect(yes).toHaveAttribute('aria-pressed', 'false');
    expect(no).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(yes!);
    expect(yes).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(no!);
    expect(yes).toHaveAttribute('aria-pressed', 'false');
    expect(no).toHaveAttribute('aria-pressed', 'true');
    expect(onExit).not.toHaveBeenCalled();
  });
});
