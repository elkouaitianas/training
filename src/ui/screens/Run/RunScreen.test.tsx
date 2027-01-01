import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BodyFigure, breathAt, cycleSeconds } from '../../../animation';
import { EXERCISES } from '../../../content/exercises';
import { workoutsAt } from '../../../content/workouts';
import { compile, type Segment } from '../../../domain/compiler';
import { exerciseOf, FixturePage, fixtures, snapshotOf, timeline } from './fixtures';
import { RunScreen, type RunScreenProps } from './RunScreen';

afterEach(cleanup);

const byId = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

const byKind = (kind: Segment['kind'], exerciseId: string): Segment =>
  timeline.find((s) => s.kind === kind && s.exerciseId === exerciseId)!;

function show(over: Partial<RunScreenProps> = {}) {
  const props: RunScreenProps = {
    snapshot: fixtures.reps,
    exerciseOf,
    onPause: vi.fn(),
    onSkip: vi.fn(),
    onCompleteReps: vi.fn(),
    reducedMotion: false,
    ...over,
  };
  const view = render(<RunScreen {...props} />);
  return { ...view, props };
}

// I due strati sono uguali: `querySelector` legge il primo, quello sotto e accessibile.
const text = (selector: string) => document.querySelector(selector)?.textContent;
const layer = (name: 'empty' | 'full') => document.querySelector<HTMLElement>(`.l-${name}`)!;
const tone = () => layer('full').dataset['tone'];
/** Altezza del colore pieno, in percentuale. */
const filled = () => 100 - parseFloat(layer('full').style.clipPath.slice('inset('.length));
const buttonNames = () => screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'));
const figure = () => screen.getByRole('img').innerHTML;
const FINISH = '10 ripetizioni, completa la serie';
const finish = () => screen.queryByRole('button', { name: /completa la serie/ });

/** Disegno atteso della figura a una fase data. */
function figureAt(id: string, phase: number, reducedMotion = false): string {
  const ex = exerciseOf(id);
  const { unmount } = render(
    <BodyFigure clip={ex.animation} phase={phase} reducedMotion={reducedMotion} title={ex.name} />,
  );
  const html = figure();
  unmount();
  return html;
}

describe('REQ-RUN-01 / REQ-RUN-16 esercizio', () => {
  it('REQ-RUN-01: esercizio a ripetizioni mostra solo giro, tempo, numero, nome e figura', () => {
    show();
    expect(layer('empty').textContent).toBe('Giro 2 di 504:326Flessioni');
    expect(text('.run-meta')).toBe('Giro 2 di 504:32');
    expect(text('.run-count')).toBe('6');
    expect(text('.run-name')).toBe('Flessioni');
    expect(screen.getByRole('img', { name: 'Flessioni' })).toBeInTheDocument();
    expect(document.querySelector('.run-orb')).toBeNull();
    expect(tone()).toBe('work');
  });

  it('REQ-RUN-16: ordine numero, nome, figura, pulsanti', () => {
    show();
    const classes = [...document.querySelector('.run-screen')!.children].map((c) => c.className);
    expect(classes).toEqual(['run-meta', 'run-count', 'run-namebox', 'run-stage', 'run-controls']);
  });

  it.each([
    [0, '40'],
    [999, '40'],
    [1000, '39'],
    [39_001, '1'],
    [40_000, '0'],
  ])('REQ-RUN-04: esercizio a tempo, dopo %i ms mostra %s (per eccesso)', (ms, expected) => {
    show({ snapshot: snapshotOf(byKind('exercise', 'squat'), ms / 40_000) });
    expect(text('.run-count')).toBe(expected);
    expect(text('.run-name')).toBe('Squat');
    // Senza ripetizioni il corpo segue il numero mostrato.
    expect(document.querySelector('.run-count')).not.toHaveClass('run-count-wide');
  });

  it.each([
    [0, '00:00'],
    [59_999, '00:59'],
    [60_000, '01:00'],
    [3_725_000, '62:05'],
  ])('REQ-RUN-01: tempo trascorso %i ms = %s', (ms, expected) => {
    show({ snapshot: { ...fixtures.reps, workoutElapsedMs: ms } });
    expect(document.querySelectorAll('.run-meta span')[1]!.textContent).toBe(expected);
  });

  it('REQ-RUN-01 / REQ-ANI-02: la fase della figura segue il tempo del segmento e il ciclo', () => {
    const ex = exerciseOf('flessioni');
    const segment = byKind('exercise', 'flessioni');
    const cycle = cycleSeconds(ex.secondsPerRep, ex.animation);
    const expected = figureAt('flessioni', 3 / cycle);
    expect(expected).not.toBe(figureAt('flessioni', 0));
    show({ snapshot: snapshotOf(segment, 3000 / segment.durationMs) });
    expect(figure()).toBe(expected);
  });

  it('REQ-NFR-05: con "riduci animazioni" la figura resta ferma', () => {
    const expected = figureAt('flessioni', 0, true);
    show({ reducedMotion: true });
    expect(figure()).toBe(expected);
  });
});

describe('REQ-RUN-03 / REQ-ANI-04 il numero delle ripetizioni scende (D-079)', () => {
  const segment = byKind('exercise', 'flessioni'); // 10 ripetizioni da 2,4 s
  const series = (reps: number, perRepMs: number): Segment => ({
    ...segment,
    durationMs: reps * perRepMs,
    target: { reps },
  });
  const at = (of: Segment, remainingMs: number) => ({ ...snapshotOf(of, 0), remainingMs });
  const count = () => text('.run-count');

  it.each([
    [25_000, '10'],
    [22_501, '10'],
    [22_500.6, '10'],
    // Errore della virgola mobile sul confine: la ripetizione è già cambiata.
    [22_500.000001, '9'],
    [22_500, '9'],
    [2501, '2'],
    [2500, '1'],
    [1, '1'],
    [0, '1'],
  ])('REQ-RUN-03: 10 ripetizioni da 2,5 s, residuo %f ms = %s', (remainingMs, expected) => {
    show({ snapshot: at(series(10, 2500), remainingMs) });
    expect(count()).toBe(expected);
  });

  it('REQ-RUN-03: la sequenza completa va da 10 a 1, senza 0 né salti', () => {
    const of = series(10, 2500);
    const { rerender, props } = show({ snapshot: at(of, of.durationMs) });
    const seen: string[] = [];
    for (let ms = of.durationMs; ms >= 0; ms -= 100) {
      rerender(<RunScreen {...props} snapshot={at(of, ms)} />);
      if (seen.at(-1) !== count()) seen.push(count()!);
    }
    expect(seen).toEqual(['10', '9', '8', '7', '6', '5', '4', '3', '2', '1']);
  });

  it('REQ-RUN-03: una sola ripetizione mostra 1 dall’inizio alla fine', () => {
    const of = series(1, 2400);
    const { rerender, props } = show({ snapshot: at(of, 2400) });
    for (const ms of [2400, 1200, 0]) {
      rerender(<RunScreen {...props} snapshot={at(of, ms)} />);
      expect(count()).toBe('1');
    }
  });

  it('REQ-RUN-03 / REQ-NFR-05: il nome del comando resta il totale mentre il numero scende', () => {
    const { rerender, props } = show({ snapshot: at(segment, segment.durationMs) });
    const button = finish()!;
    rerender(<RunScreen {...props} snapshot={at(segment, 2400)} />);
    expect(button).toHaveTextContent(/^1$/);
    expect(button).toHaveAccessibleName(FINISH);
    expect(document.querySelector('[aria-live]')).toBeNull();
  });

  it.each([100, 200])('REQ-RUN-13: da %i a 1 il corpo del numero non cambia', (reps) => {
    const of = series(reps, 1000);
    const { rerender, props } = show({ snapshot: at(of, of.durationMs) });
    const className = document.querySelector('.run-count')!.className;
    expect(className).toContain('run-count-wide');
    rerender(<RunScreen {...props} snapshot={at(of, 1000)} />);
    expect(count()).toBe('1');
    expect(document.querySelector('.run-count')!.className).toBe(className);
  });

  it('REQ-ANI-04: ogni passo a ripetizioni del catalogo cambia numero a inizio ripetizione', () => {
    const steps = new Map<string, Segment>();
    for (const item of (['principiante', 'intermedio', 'avanzato'] as const).flatMap(workoutsAt)) {
      for (const of of compile(item, byId)) {
        if (of.kind !== 'exercise' || !('reps' in of.target!)) continue;
        steps.set(`${of.exerciseId} ${of.target.reps}`, of);
      }
    }
    const perCycle = new Set<number>();
    const view = show();
    for (const of of steps.values()) {
      const exercise = byId[of.exerciseId!]!;
      const { repsPerCycle, cycle } = exercise.animation;
      const { reps } = of.target as { reps: number };
      const perRep = of.durationMs / reps;
      const cycleMs = cycleSeconds(exercise.secondsPerRep, exercise.animation) * 1000;
      perCycle.add(repsPerCycle);
      // Un ciclo dura `repsPerCycle` ripetizioni e ognuna parte da una posa chiave.
      expect(cycleMs, of.exerciseId!).toBeCloseTo(repsPerCycle * perRep, 6);
      expect(cycle.length % repsPerCycle, of.exerciseId!).toBe(0);
      for (let done = 1; done < reps; done++) {
        const boundary = of.durationMs - done * perRep;
        for (const [remainingMs, expected] of [
          [boundary + 1, reps - done + 1],
          [boundary, reps - done],
        ] as const) {
          view.rerender(
            <RunScreen
              {...view.props}
              exerciseOf={() => exercise}
              snapshot={at(of, remainingMs)}
              reducedMotion
            />,
          );
          expect(count(), `${of.exerciseId} ${remainingMs}`).toBe(String(expected));
        }
      }
    }
    expect([...perCycle].sort()).toEqual([1, 2]);
  }, 30_000);
});

describe('REQ-RUN-13 numeri lunghi', () => {
  it.each([
    [9, false],
    [99, false],
    [100, true],
  ])('REQ-RUN-13: %i ripetizioni, numero ridotto in orizzontale = %s', (reps, wide) => {
    const segment = { ...byKind('exercise', 'flessioni'), target: { reps } };
    show({ snapshot: snapshotOf(segment, 0) });
    expect(document.querySelector('.run-count')!.classList.contains('run-count-wide')).toBe(wide);
  });
});

describe('REQ-RUN-02 nomi lunghi', () => {
  it.each([
    [14, false],
    [15, true],
  ])('REQ-RUN-02: nome di %i caratteri, corpo ridotto = %s', (length, long) => {
    show({ exerciseOf: (id) => ({ ...exerciseOf(id), name: 'a'.repeat(length) }) });
    expect(document.querySelector('.run-name')!.classList.contains('run-name-long')).toBe(long);
  });
});

describe('REQ-RUN-13 numeri di cinque caratteri', () => {
  it.each([
    [597_000, false],
    [600_000, true],
  ])('REQ-RUN-13: residuo %i ms, corpo minimo = %s', (remainingMs, longest) => {
    show({ snapshot: { ...fixtures.rest, remainingMs } });
    const classes = document.querySelector('.run-count')!.classList;
    expect(classes.contains('run-count-longest')).toBe(longest);
  });
});

describe('REQ-RUN-05 transizione', () => {
  it('REQ-RUN-05: prossimo esercizio, figura e conto alla rovescia nel colore della transizione', () => {
    show({ snapshot: fixtures.transition });
    expect(text('.run-count')).toBe('3');
    expect(text('.run-name')).toBe('Squat');
    expect(text('.run-sub')).toBe('Preparati: 40 secondi');
    expect(screen.getByRole('img', { name: 'Squat' })).toBeInTheDocument();
    expect(tone()).toBe('rest');
  });

  it.each([
    [{ reps: 8 }, 'Preparati: 8 volte'],
    [{ reps: 1 }, 'Preparati: 1 volta'],
    [{ seconds: 30 }, 'Preparati: 30 secondi'],
  ])('REQ-RUN-05: sotto il nome la quantità %o è "%s"', (target, line) => {
    show({ snapshot: snapshotOf({ ...byKind('transition', 'flessioni'), target }, 0) });
    expect(text('.run-sub')).toBe(line);
  });

  it('REQ-RUN-05: in una transizione verso un esercizio a ripetizioni il numero è il tempo', () => {
    show({ snapshot: snapshotOf(byKind('transition', 'flessioni'), 0) });
    expect(text('.run-count')).toBe('5');
  });
});

describe('REQ-RUN-06 / REQ-RUN-07 riposo', () => {
  const orb = () => document.querySelector<HTMLElement>('.run-orb')!;

  it('REQ-RUN-06: tempo residuo, "Riposo", "Dopo: <nome>, obiettivo" e respiro, senza figura', () => {
    show({ snapshot: fixtures.rest });
    expect(text('.run-count')).toBe('20');
    expect(text('.run-name')).toBe('Riposo');
    expect(text('.run-sub')).toBe('Dopo: Flessioni, 10 volte');
    expect(screen.queryByRole('img')).toBeNull();
    expect(orb()).not.toBeNull();
    expect(tone()).toBe('rest');
  });

  it.each([
    [90_000, '1:30', true],
    [69_000, '1:09', true],
    [60_000, '1:00', true],
    [59_001, '1:00', true],
    [59_000, '59', false],
    [9000, '9', false],
  ])('REQ-RUN-06 / REQ-RUN-13: residuo %i ms = %s', (remainingMs, expected, wide) => {
    show({ snapshot: { ...fixtures.rest, remainingMs } });
    expect(text('.run-count')).toBe(expected);
    expect(document.querySelector('.run-count')!.classList.contains('run-count-wide')).toBe(wide);
  });

  it('REQ-RUN-07: parola e dimensione del respiro dal tempo, uguali nei due strati', () => {
    const segment = byKind('rest', 'flessioni');
    const at = (ms: number) => snapshotOf(segment, ms / segment.durationMs);
    const { rerender, props } = show({ snapshot: at(0) });
    for (const ms of [0, 2000, 4000, 5000]) {
      rerender(<RunScreen {...props} snapshot={at(ms)} />);
      const { word, scale } = breathAt(ms);
      expect(orb().textContent).toBe(word);
      expect(parseFloat(orb().style.transform.slice('scale('.length))).toBeCloseTo(
        0.68 + 0.32 * scale,
        5,
      );
      expect(layer('full').innerHTML).toBe(layer('empty').innerHTML);
    }
    expect(breathAt(5000).word).toBe('Espira');
  });

  it('REQ-NFR-05: con "riduci animazioni" il cerchio non cambia e la parola resta', () => {
    const segment = byKind('rest', 'flessioni');
    const at = (ms: number) => snapshotOf(segment, ms / segment.durationMs);
    const { rerender, props } = show({ snapshot: at(0), reducedMotion: true });
    for (const ms of [0, 2000, 4000]) {
      rerender(<RunScreen {...props} snapshot={at(ms)} />);
      expect(orb().style.transform).toBe('scale(1)');
      expect(orb().textContent).toBe(breathAt(ms).word);
    }
  });
});

describe('REQ-PRE-04 conto alla rovescia', () => {
  it.each([
    [0, '3'],
    [0.34, '2'],
    [0.9, '1'],
  ])('REQ-PRE-04: a progresso %f mostra %s, "Preparati" e il prossimo', (progress, expected) => {
    show({ snapshot: snapshotOf(byKind('countdown', 'flessioni'), progress) });
    expect(text('.run-count')).toBe(expected);
    expect(text('.run-name')).toBe('Preparati');
    expect(text('.run-sub')).toBe('Dopo: Flessioni, 10 volte');
    expect(screen.getByRole('img', { name: 'Flessioni' })).toBeInTheDocument();
    expect(buttonNames()).toEqual(['Pausa', 'Salta preparazione']);
    expect(tone()).toBe('rest');
    expect(document.querySelector('main')).toHaveClass('run-countdown');
  });

  it.each([
    [{ seconds: 40 }, '40 secondi'],
    [{ reps: 12 }, '12 volte'],
    [{ reps: 1 }, '1 volta'],
    [{ reps: 2 }, '2 volte'],
  ])('REQ-RUN-06: obiettivo %o = "%s"', (target, goal) => {
    show({ snapshot: snapshotOf({ ...byKind('countdown', 'flessioni'), target }, 0) });
    expect(text('.run-sub')).toBe(`Dopo: Flessioni, ${goal}`);
  });

  it.each([
    [0, 0],
    [499, 0],
    [500, 1],
  ])('REQ-PRE-04: dopo %i ms di conto Pausa e Salta chiamano %i volte', (ms, calls) => {
    const segment = byKind('countdown', 'flessioni');
    const { props } = show({ snapshot: snapshotOf(segment, ms / segment.durationMs) });
    fireEvent.click(screen.getByRole('button', { name: 'Pausa' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salta preparazione' }));
    expect(props.onPause).toHaveBeenCalledTimes(calls);
    expect(props.onSkip).toHaveBeenCalledTimes(calls);
  });

  it.each(['reps', 'transition', 'rest'] as const)(
    'REQ-RUN-08: all’inizio di %s Pausa e Salta rispondono subito',
    (name) => {
      const { props } = show({ snapshot: snapshotOf(fixtures[name].segment!, 0) });
      fireEvent.click(screen.getByRole('button', { name: 'Pausa' }));
      fireEvent.click(screen.getByRole('button', { name: /^Salta/ }));
      expect(props.onPause).toHaveBeenCalledTimes(1);
      expect(props.onSkip).toHaveBeenCalledTimes(1);
    },
  );

  it('REQ-PRE-04: il tocco nel conto alla rovescia non fa nulla', () => {
    const { props } = show({ snapshot: fixtures.countdown });
    fireEvent.click(document.querySelector('.run-count')!);
    expect(props.onCompleteReps).not.toHaveBeenCalled();
  });

  it('REQ-RUN-15: senza segmento (allenamento finito) non mostra nulla', () => {
    const { container } = show({ snapshot: { ...fixtures.reps, segment: null } });
    expect(container).toBeEmptyDOMElement();
  });
});

describe('REQ-RUN-08 / REQ-NFR-05 pulsanti', () => {
  it.each([
    ['reps', 'Salta esercizio'],
    ['time', 'Salta esercizio'],
    ['transition', 'Salta esercizio'],
    ['rest', 'Salta riposo'],
    ['countdown', 'Salta preparazione'],
  ] as const)('REQ-RUN-08: %s mostra solo Pausa e %s', (name, skip) => {
    const { props } = show({ snapshot: fixtures[name] });
    // Il comando di fine serie ha l'aspetto del numero (T-917): i pulsanti visibili sono due.
    expect(buttonNames()).toEqual([...(name === 'reps' ? [FINISH] : []), 'Pausa', skip]);
    expect(document.querySelectorAll('.l-empty .run-button')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Pausa' }));
    expect(props.onPause).toHaveBeenCalledTimes(1);
    expect(props.onSkip).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: skip }));
    expect(props.onSkip).toHaveBeenCalledTimes(1);
    expect(props.onPause).toHaveBeenCalledTimes(1);
    expect(props.onCompleteReps).not.toHaveBeenCalled();
  });

  it("REQ-RUN-03 / REQ-RUN-08: il tocco sull'icona di un pulsante non chiude l'esercizio", () => {
    const { props } = show();
    fireEvent.click(document.querySelector('.run-button svg rect')!);
    expect(props.onPause).toHaveBeenCalledTimes(1);
    expect(props.onCompleteReps).not.toHaveBeenCalled();
  });

  it.each(['.run', '.run-count', '.run-name', '.run-stage', '.run-meta'])(
    'REQ-RUN-03: tocco su %s in un esercizio a ripetizioni lo chiude',
    (selector) => {
      const { props } = show();
      fireEvent.click(document.querySelector(selector)!);
      expect(props.onCompleteReps).toHaveBeenCalledTimes(1);
    },
  );

  it.each(['time', 'transition', 'rest'] as const)(
    'REQ-RUN-03 / REQ-RUN-08: il tocco fuori dai pulsanti in %s non fa nulla',
    (name) => {
      const { props } = show({ snapshot: fixtures[name] });
      fireEvent.click(document.querySelector('.run-count')!);
      expect(props.onCompleteReps).not.toHaveBeenCalled();
    },
  );
});

describe('REQ-RUN-18 il colore è il tempo', () => {
  it.each([
    ['reps', 55],
    ['time', 70],
    // Transizione senza riposo: da 0 a 100. Riposo di 25 s + transizione di 5 s: 5 s su 30.
    ['transition', 40],
    ['rest', (5 / 30) * 100],
    ['countdown', 20],
  ] as const)('REQ-RUN-18: %s, colore pieno al %f%%', (name, percent) => {
    show({ snapshot: fixtures[name] });
    expect(filled()).toBeCloseTo(percent, 3);
  });

  it('REQ-RUN-16 / REQ-UI-01: due strati uguali, uno solo accessibile', () => {
    show();
    expect(layer('full').innerHTML).toBe(layer('empty').innerHTML);
    expect(layer('full')).toHaveAttribute('inert');
    expect(screen.getAllByRole('img')).toHaveLength(1);
    // Un solo comando di fine serie, con Pausa e Salta: lo strato sopra non ne espone.
    expect(screen.getAllByRole('button')).toHaveLength(3);
    expect(layer('empty')).toContainElement(finish());
  });
});

describe('REQ-RUN-03 / REQ-NFR-05 fine serie da tastiera', () => {
  const series = (reps: number, index = fixtures.reps.state.index) => ({
    ...fixtures.reps,
    state: { ...fixtures.reps.state, index },
    segment: { ...fixtures.reps.segment!, target: { reps } },
  });
  const main = () => document.querySelector('main')!;

  it.each([
    [1, '1 ripetizione, completa la serie'],
    [2, '2 ripetizioni, completa la serie'],
    [20, '20 ripetizioni, completa la serie'],
  ])('REQ-NFR-05 / REQ-RUN-03: con %i il nome è "%s"', (reps, name) => {
    show({ snapshot: { ...series(reps), remainingMs: series(reps).segment.durationMs } });
    expect(text('.run-count')).toBe(String(reps));
    const button = screen.getByRole('button', { name });
    expect(button).toHaveClass('run-count');
    expect(button).toHaveAttribute('type', 'button');
  });

  it('REQ-RUN-03: il numero completa la serie una volta sola', () => {
    const { props } = show();
    fireEvent.click(finish()!);
    expect(props.onCompleteReps).toHaveBeenCalledTimes(1);
  });

  it.each(['time', 'transition', 'rest', 'countdown'] as const)(
    'REQ-RUN-03 / REQ-RUN-08: in %s il comando non esiste',
    (name) => {
      show({ snapshot: fixtures[name] });
      expect(finish()).toBeNull();
      expect(document.querySelector('.run-count')!.tagName).toBe('DIV');
    },
  );

  it.each(['transition', 'countdown', 'rest'] as const)(
    'REQ-RUN-03 / REQ-RUN-08: in %s verso una serie a ripetizioni il comando non esiste',
    (kind) => {
      show({ snapshot: snapshotOf(byKind(kind, 'flessioni'), 0.5) });
      expect(finish()).toBeNull();
    },
  );

  it('REQ-RUN-03: il tasto tenuto premuto non ripete l’azione', () => {
    show();
    // `false`: l'azione predefinita (il clic) è annullata.
    expect(fireEvent.keyDown(finish()!, { key: 'Enter', repeat: true })).toBe(false);
    expect(fireEvent.keyDown(finish()!, { key: 'Enter' })).toBe(true);
  });

  it.each([
    ['una fase a tempo', fixtures.transition],
    ['un’altra serie', series(12, fixtures.reps.state.index + 2)],
  ])('REQ-NFR-05: il fuoco passa alla schermata quando arriva %s', (_, next) => {
    const { props, rerender } = show();
    const before = finish()!;
    before.focus();
    rerender(<RunScreen {...props} snapshot={next} />);
    expect(before).not.toBeInTheDocument();
    expect(main()).toHaveFocus();
    expect(main()).toHaveAttribute('tabindex', '-1');
  });

  it('REQ-NFR-05: nella stessa serie il fuoco resta sul numero', () => {
    const { props, rerender } = show();
    finish()!.focus();
    const before = finish();
    rerender(<RunScreen {...props} snapshot={{ ...fixtures.reps, remainingMs: 1000 }} />);
    expect(finish()).toBe(before);
    expect(before).toHaveFocus();
  });

  it('REQ-NFR-05: senza un fuoco sul numero la schermata non ne prende', () => {
    const { props, rerender } = show();
    rerender(<RunScreen {...props} snapshot={fixtures.transition} />);
    expect(document.body).toHaveFocus();
  });

  it('REQ-NFR-05: un fuoco che sta altrove non si sposta', () => {
    const { props, rerender } = show();
    const pause = screen.getByRole('button', { name: 'Pausa' });
    pause.focus();
    rerender(<RunScreen {...props} snapshot={fixtures.transition} />);
    expect(pause).toHaveFocus();
  });
});

describe('REQ-RUN-17 numeri pieni', () => {
  it.each(Object.keys(fixtures))('REQ-RUN-17: %s, il numero è solo testo senza stili', (name) => {
    render(<FixturePage name={name} />);
    const count = document.querySelector('.run-count')!;
    expect(count.children).toHaveLength(0);
    expect(count.getAttribute('style')).toBeNull();
  });
});

describe('pagine di prova (supporto ai test)', () => {
  it('le pagine di prova hanno pulsanti senza effetto', () => {
    render(<FixturePage name="reps" />);
    for (const button of screen.getAllByRole('button')) fireEvent.click(button);
    fireEvent.click(document.querySelector('.run')!);
    expect(text('.run-count')).toBe('6');
  });

  it('un nome sconosciuto non monta la schermata', () => {
    render(<FixturePage name="toString" />);
    expect(document.body.textContent).toBe('Pagina di prova sconosciuta');
  });
});

describe('T-935: la figura guida ha un tempo suo', () => {
  it('con il Coach segue il tempo di lavoro, non il segmento', () => {
    const coach = { hint: null, edge: null, guideFromMs: null, slot: null, mirror: null };
    const view = show({ coach });
    const bySegment = figure();
    view.unmount();
    const { snapshot } = view.props;
    show({ coach: { ...coach, guideFromMs: snapshot.workoutElapsedMs - 700 } });
    const ex = exerciseOf(snapshot.segment!.exerciseId!);
    const own = figure();
    cleanup();
    expect(own).toBe(figureAt(ex.id, 0.7 / cycleSeconds(ex.secondsPerRep, ex.animation)));
    expect(own).not.toBe(bySegment);
  });
});

describe('REQ-COA-01 / D-098 tocco con il Coach', () => {
  const at = (phase: 'waiting' | 'set') => ({
    ...fixtures.reps,
    state: { ...fixtures.reps.state, coach: { phase } as never },
  });
  const coach = {
    hint: null,
    edge: null,
    guideFromMs: null,
    slot: null,
    // Lo specchio con le stesse parti che riceve quello vero.
    mirror: ({ count, controls }: { count: ReactNode; controls: ReactNode }) => (
      <div data-testid="mirror">
        {count}
        {controls}
      </div>
    ),
  };

  it('in attesa della posizione non completa; Pausa e Salta restano', () => {
    const { props } = show({ snapshot: at('waiting'), coach });
    fireEvent.click(screen.getByTestId('mirror'));
    // Il numero non è un comando: né tastiera né lettori di schermo.
    expect(finish()).toBeNull();
    fireEvent.click(document.querySelector('.run-count')!);
    expect(props.onCompleteReps).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Pausa' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salta esercizio' }));
    expect(props.onPause).toHaveBeenCalledTimes(1);
    expect(props.onSkip).toHaveBeenCalledTimes(1);
  });

  it('a serie aperta, anche con lo specchio, il tocco e il numero completano', () => {
    const { props } = show({ snapshot: at('set'), coach });
    fireEvent.click(screen.getByTestId('mirror'));
    fireEvent.click(finish()!);
    expect(props.onCompleteReps).toHaveBeenCalledTimes(2);
  });
});
