import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Catalog, Exercise, Workout } from '../domain/model';
import { App } from './App';

afterEach(cleanup);

const catalog: Catalog = { plank: { muscles: ['Core'], secondsPerRep: 2 } as Exercise };
const workout: Workout = {
  id: 'core',
  name: 'Core breve',
  description: 'Addome controllato',
  categories: ['core'],
  level: 'principiante',
  equipment: 'tappetino',
  countdownSec: 3,
  transitionSec: 5,
  blocks: [
    {
      rounds: 4,
      steps: [{ kind: 'time', exerciseId: 'plank', seconds: 30 }],
      restBetweenStepsSec: 0,
      restBetweenRoundsSec: 30,
    },
  ],
};

const show = () => render(<App workouts={[workout]} catalog={catalog} />);
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const title = () => screen.getByRole('heading', { level: 1 }).textContent;
/** `history.back` è asincrono: aspetta l'evento. */
const androidBack = () =>
  act(
    () =>
      new Promise<void>((resolve) => {
        window.addEventListener('popstate', () => resolve(), { once: true });
        window.history.back();
      }),
  );

describe('App', () => {
  it("REQ-HOME-01: all'apertura mostra subito l'elenco, senza schermate intermedie", () => {
    show();
    expect(title()).toBe('Home Workout');
    expect(screen.getByRole('button', { name: /Addome controllato/ })).toBeInTheDocument();
  });

  it('REQ-HOME-01: senza dati mostra lo stato vuoto', () => {
    render(<App />);
    expect(title()).toBe('Home Workout');
    expect(screen.getByText(/Nessun allenamento disponibile/)).toBeInTheDocument();
  });

  it.each([/Addome controllato/, 'Inizia'])(
    'REQ-SUG-01: %s apre "prima della partenza" e Indietro torna alla home',
    async (name) => {
      show();
      click(name);
      expect(title()).toBe('Core breve');
      expect(screen.queryByRole('button', { name: 'Inizia' })).toBeNull();
      click('Indietro');
      await act(() => new Promise((resolve) => window.addEventListener('popstate', resolve)));
      expect(title()).toBe('Home Workout');
    },
  );

  it.each(['Storico', 'Impostazioni'])(
    'REQ-HOME-06: %s si apre e il tasto Indietro di Android torna alla home',
    async (name) => {
      show();
      click(name);
      expect(title()).toBe(name);
      await androidBack();
      expect(title()).toBe('Home Workout');
      click(name);
      click('Indietro');
      await act(() => new Promise((resolve) => window.addEventListener('popstate', resolve)));
      expect(title()).toBe('Home Workout');
    },
  );

  it('REQ-HOME-01: al ritorno da "prima della partenza" l\'elenco è dove era', async () => {
    show();
    const scrolled = () =>
      [...document.querySelectorAll('.home, .home-col:not(.ask)')].map((el) => el.scrollTop);
    expect(scrolled()).toEqual([0, 0]);
    document.querySelector('.home')!.scrollTop = 120;
    document.querySelector('.home-col:not(.ask)')!.scrollTop = 45;
    click(/Addome controllato/);
    expect(scrolled()).toEqual([0]);
    await androidBack();
    expect(scrolled()).toEqual([120, 45]);
  });

  it('REQ-HOME-02 / REQ-HOME-05: le scelte della home restano dopo Indietro', async () => {
    show();
    click('30');
    const filter = () => screen.getByRole<HTMLSelectElement>('combobox', { name: /categoria$/ });
    fireEvent.change(filter(), { target: { value: 'core' } });
    click('Storico');
    await androidBack();
    expect(screen.getByRole('button', { name: '30' })).toHaveAttribute('aria-pressed', 'true');
    expect(filter()).toHaveValue('core');
  });
});
