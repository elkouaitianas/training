import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATALOG } from '../../../content';
import { adaptWorkout } from '../../../domain/levels';
import type { Level, Step, Workout } from '../../../domain/model/types';
import { PreStartFlow } from './PreStartFlow';

const catalog = CATALOG.exercises;

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const workoutOf = (...steps: Step[]): Workout => ({
  id: 'w',
  name: 'Prova',
  description: 'd',
  categories: ['core'],
  level: 'principiante',
  equipment: 'nessuna',
  countdownSec: 3,
  transitionSec: 5,
  blocks: [{ rounds: 2, steps, restBetweenStepsSec: 0, restBetweenRoundsSec: 30 }],
});
const SQUAT: Step = { kind: 'reps', exerciseId: 'squat', reps: 10 };
const PLANK: Step = { kind: 'time', exerciseId: 'plank', seconds: 20 };
const BRUCO: Step = { kind: 'reps', exerciseId: 'bruco', reps: 6 };

/** Come fa l'app: livello e scelte fuori, il workout ricalcolato dal dominio. */
function show(base = workoutOf(SQUAT, PLANK, BRUCO), initial: string[] = []) {
  const saved = { level: vi.fn(), chosen: vi.fn() };
  const onClose = vi.fn();
  function Host() {
    const [level, setLevel] = useState<Level>('principiante');
    const [chosen, setChosen] = useState<readonly string[]>(initial);
    const [sheetOpen, setSheet] = useState(false);
    return (
      <PreStartFlow
        workout={adaptWorkout(base, { level, chosen }, catalog)}
        exerciseOf={(id) => catalog[id]!}
        personal={{
          catalog,
          level,
          chosen,
          onLevel: (next) => {
            saved.level(next);
            setLevel(next);
          },
          onChosen: (next) => {
            saved.chosen(next);
            setChosen(next);
          },
          sheetOpen,
          onOpenSheet: () => setSheet(true),
          onCloseSheet: () => {
            onClose();
            setSheet(false);
          },
        }}
        history={{
          add: () => Promise.resolve(1),
          finish: () => Promise.resolve(),
          list: () => Promise.resolve([]),
        }}
        feedback={{ unlock: () => Promise.resolve(), handle: vi.fn(), stop: vi.fn() }}
        onExit={vi.fn()}
      />
    );
  }
  render(<Host />);
  openTiming();
  return { saved, onClose };
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
/** Apre le righe di giri e riposo (D-101). */
const openTiming = () => fireEvent.click(document.querySelector('.pre-rounds')!);
const rows = () => [...document.querySelectorAll('.pre-head')].map((el) => el.textContent);
const openRow = (i: number) => fireEvent.click(document.querySelectorAll('.pre-head')[i]!);
const notice = () => document.querySelector('.pre-notice[role="status"]')!.textContent;
const dialog = () => document.querySelector('dialog')!;
const level = (name: string) => {
  press(/^Livello:/);
  fireEvent.click(
    [...dialog().querySelectorAll('button')].find((b) => b.textContent!.startsWith(name))!,
  );
};
const variants = () =>
  [...document.querySelectorAll('.pre-variants button')].map((b) => b.textContent);

describe('Dettagli: livello (REQ-LEV-01)', () => {
  it('REQ-LEV-01: il pannello cambia il livello e il fuoco torna sul pulsante', () => {
    const { saved, onClose } = show();
    expect(button('Livello: Principiante')).toHaveAttribute('aria-haspopup', 'dialog');
    expect(dialog().open).toBe(false);
    press('Livello: Principiante');
    expect(screen.getByRole('dialog', { name: 'Livello generale' })).toBe(dialog());
    expect(dialog()).toHaveTextContent(
      'Si applica a tutti gli allenamenti. Le varianti che scegli tu hanno la precedenza.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Intermedio' }));
    expect(saved.level).toHaveBeenCalledExactlyOnceWith('intermedio');
    expect(dialog().open).toBe(false);
    expect(onClose).toHaveBeenCalledOnce();
    expect(button('Livello: Intermedio')).toHaveFocus();
    // Scala del plank: Intermedio ha il tocco spalle, a ripetizioni.
    expect(rows()[1]).toContain('Plank con tocco spalle 10 volte');
  });

  it('REQ-LEV-01 / D-076: con una quantità cambiata compare l’avviso e torna il valore', () => {
    show();
    openRow(2);
    press('Volte: più');
    press('Giri: più');
    press('Riposo tra giri, secondi: più');
    expect(rows()[2]).toContain('7 volte');
    expect(notice()).toBe('');
    level('Intermedio');
    expect(notice()).toBe('Quantità riportate ai valori del livello Intermedio.');
    expect(rows()[2]).toContain('6 volte');
    // Giri e riposi restano.
    expect(document.querySelector('.pre-rounds')).toHaveTextContent('3 giri');
    expect(screen.getByRole('group', { name: 'Riposo tra giri, secondi' })).toHaveTextContent('35');
    // La modifica successiva toglie l'avviso.
    press('Giri: più');
    expect(notice()).toBe('');
  });

  it.each([
    ['senza modifiche', () => {}],
    ['solo giri', () => press('Giri: più')],
    [
      'quantità cambiata e poi riportata',
      () => {
        openRow(2);
        press('Volte: più');
        press('Volte: meno');
      },
    ],
  ])('D-076: %s: nessun avviso', (_, change) => {
    show();
    change();
    level('Avanzato');
    expect(notice()).toBe('');
  });

  it('D-076: lo stesso livello non cambia nulla', () => {
    const { saved } = show();
    openRow(2);
    press('Volte: più');
    level('Principiante');
    expect(saved.level).not.toHaveBeenCalled();
    expect(rows()[2]).toContain('7 volte');
    expect(notice()).toBe('');
  });

  it('REQ-LEV-01: il secondo tocco dopo la chiusura non preme Inizia; la tastiera sì', () => {
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    show();
    level('Intermedio');
    now = 1499;
    fireEvent.click(button('Inizia'), { detail: 1 });
    expect(document.querySelector('main.run')).toBeNull();
    press('Giri: più'); // detail 0: tastiera.
    expect(document.querySelector('.pre-rounds')).toHaveTextContent('3 giri');
    now = 1500;
    fireEvent.click(button('Giri: più'), { detail: 1 });
    expect(document.querySelector('.pre-rounds')).toHaveTextContent('4 giri');
  });
});

describe('Dettagli: varianti (REQ-LEV-02, REQ-PRE-02)', () => {
  it('REQ-LEV-02: il pulsante manca se la variante non c’è', () => {
    show();
    openRow(0);
    expect(variants()).toEqual(['Più difficile Squat del gambero']);
    openRow(2);
    expect(variants()).toEqual([]);
    expect(document.querySelector('.pre-variants')).toBeNull();
  });

  it('REQ-LEV-02 / REQ-NFR-05: la scelta si salva, la riga resta aperta, il fuoco resta', () => {
    const { saved } = show();
    openRow(0);
    expect(screen.queryByText('Scelta personale')).toBeNull();
    press(/^Più difficile/);
    expect(saved.chosen).toHaveBeenLastCalledWith(['squat-del-gambero']);
    expect(rows()[0]).toContain('Squat del gambero');
    expect(rows()[0]).toContain('Scelta personale');
    expect(rows()[1]).not.toContain('Scelta personale');
    expect(document.querySelectorAll('.pre-head')[0]).toHaveAttribute('aria-expanded', 'true');
    expect(button(/^Più difficile/)).toHaveFocus();
    press(/^Più difficile/);
    expect(saved.chosen).toHaveBeenLastCalledWith(['squat-con-salto']);
    // "Più difficile" sparisce: il fuoco passa a "Più facile".
    expect(variants()).toEqual(['Più facile Squat del gambero']);
    expect(button(/^Più facile/)).toHaveFocus();
    press(/^Più facile/);
    expect(button(/^Più facile/)).toHaveFocus();
    press(/^Più facile/);
    expect(button(/^Più difficile/)).toHaveFocus();
    // Tornato all'esercizio del livello, resta una scelta personale.
    expect(rows()[0]).toContain('Scelta personale');
  });

  it('REQ-LEV-02 / D-077: la quantità a mano vale solo per il suo esercizio', () => {
    show();
    openRow(2);
    press('Volte: più');
    openRow(0);
    press('Volte: più');
    expect(rows()[0]).toContain('11 volte');
    openRow(1);
    press('Secondi: più');
    // Plank (tempo) → tocco spalle (ripetizioni): la misura cambia, vale il valore calcolato.
    press(/^Più difficile/);
    expect(rows()[1]).toContain('10 volte');
    expect(rows()[2]).toContain('7 volte');
    // Un'altra modifica non cancella la quantità messa da parte.
    press('Giri: più');
    press(/^Più facile/);
    expect(rows()[1]).toContain('25 s');
    // Stessa misura: la variante usa il valore calcolato, non quello a mano.
    openRow(0);
    press(/^Più difficile/);
    expect(rows()[0]).toContain('Squat del gambero 6 volte');
    press('Volte: più');
    press(/^Più facile/);
    expect(rows()[0]).toContain('Squat 11 volte');
    expect(rows()[2]).toContain('7 volte');
    press(/^Più difficile/);
    expect(rows()[0]).toContain('Squat del gambero 7 volte');
    // D-076: il livello riporta tutte le quantità, anche quelle non in vista.
    press(/^Più facile/);
    level('Intermedio');
    expect(notice()).not.toBe('');
    expect(rows()[0]).toContain('10 volte');
  });

  it('REQ-PRE-03 / D-077: la quantità a mano resta sul suo passo, non su quelli uguali', () => {
    const one = workoutOf(SQUAT, PLANK, SQUAT);
    show({ ...one, blocks: [one.blocks[0]!, one.blocks[0]!] });
    openRow(0);
    press('Volte: più');
    expect(rows()[0]).toContain('11 volte');
    expect(rows().filter((row) => row!.includes('11 volte'))).toHaveLength(1);
  });

  it('D-076: la scelta di una variante toglie l’avviso', () => {
    show();
    openRow(0);
    press('Volte: più');
    level('Intermedio');
    expect(notice()).not.toBe('');
    press(/^Più difficile/);
    expect(notice()).toBe('');
  });

  it('REQ-LEV-02: una variante già nel blocco resta visibile, non agisce e dice perché', () => {
    const { saved } = show(
      workoutOf(SQUAT, { kind: 'reps', exerciseId: 'squat-del-gambero', reps: 8 }),
    );
    // Livello e scelte vuote: il dominio tiene distinti i due esercizi.
    openRow(0);
    const taken = button(/^Più difficile/);
    expect(taken).toHaveAttribute('aria-disabled', 'true');
    expect(taken).toHaveAccessibleDescription('Squat del gambero è già in questo blocco.');
    fireEvent.click(taken);
    expect(saved.chosen).not.toHaveBeenCalled();
  });

  it('REQ-LEV-02: un allenamento partito usa la variante scelta', async () => {
    show(undefined, ['squat-con-salto']);
    await act(async () => press('Inizia'));
    expect(document.querySelector('main.run')).toHaveTextContent('Squat con salto');
  });
});
