import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FixturePage } from '../Run/fixtures';
import { SummaryScreen } from './SummaryScreen';

afterEach(cleanup);

const rows = () => [...document.querySelectorAll('.summary-row')].map((r) => r.textContent);
const title = () => screen.getByRole('heading').textContent;

describe('SummaryScreen', () => {
  it.each([
    [true, 'Allenamento completato'],
    [false, 'Allenamento interrotto'],
  ])('REQ-RUN-15: completed %s mostra "%s" con durata, esercizi e giri', (completed, heading) => {
    render(
      <SummaryScreen
        summary={{ durationMs: 754_999, exercisesCompleted: 10, roundsCompleted: 4, completed }}
        onExit={vi.fn()}
      />,
    );
    expect(title()).toBe(heading);
    expect(rows()).toEqual(['Durata12:34', 'Esercizi completati10', 'Giri completati4']);
  });

  it('REQ-RUN-15: "Fine" chiama onExit una volta', () => {
    const onExit = vi.fn();
    render(
      <SummaryScreen
        summary={{ durationMs: 0, exercisesCompleted: 0, roundsCompleted: 0, completed: false }}
        onExit={onExit}
      />,
    );
    expect(onExit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Fine' }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['summary', 'Allenamento completato', 'Durata12:34'],
    ['summary-ended', 'Allenamento interrotto', 'Durata04:32'],
  ])('REQ-RUN-15: la pagina di prova "%s" mostra il riepilogo', (name, heading, duration) => {
    render(<FixturePage name={name} />);
    fireEvent.click(screen.getByRole('button', { name: 'Fine' }));
    expect(title()).toBe(heading);
    expect(rows()[0]).toBe(duration);
  });

  it('REQ-RUN-15 / REQ-UI-01: blu pieno senza ritaglio, durata per prima', () => {
    render(<FixturePage name="summary" />);
    const main = screen.getByRole('main');
    expect(main).toHaveClass('summary', 'l-full');
    expect(main.getAttribute('style')).toBeNull();
  });
});

describe('SummaryScreen con il Coach (T-935)', () => {
  const summary = {
    durationMs: 60_000,
    exercisesCompleted: 3,
    roundsCompleted: 1,
    completed: true,
  };

  it('distingue le serie incomplete, senza cambiare gli esercizi completati', () => {
    render(
      <SummaryScreen
        summary={summary}
        onExit={vi.fn()}
        coach={{ incomplete: 2, counted: false, lunges: true }}
      />,
    );
    expect(rows()).toEqual([
      'Durata01:00',
      'Esercizi completati3',
      'Giri completati1',
      'Serie incomplete2',
    ]);
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('REQ-COA-04: la domanda è facoltativa e la risposta si vede', () => {
    const onExit = vi.fn();
    render(
      <SummaryScreen
        summary={summary}
        onExit={onExit}
        coach={{ incomplete: 0, counted: true, lunges: false }}
      />,
    );
    expect(rows()).toHaveLength(3);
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
