import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { breathAt, cycleSeconds, Figure } from '../../../animation';
import type { Segment } from '../../../domain/compiler';
import { exerciseOf, FixturePage, fixtures, snapshotOf, timeline } from './fixtures';
import { RunScreen, type RunScreenProps } from './RunScreen';

afterEach(cleanup);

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

const text = (selector: string) => document.querySelector(selector)?.textContent;
const phaseColor = () =>
  document.querySelector<HTMLElement>('.run')!.style.getPropertyValue('--phase');
const bandWidth = () => parseFloat(screen.getByTestId('band-fill').style.width);
const buttonNames = () => screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'));
const figure = () => screen.getByRole('img').innerHTML.replace(/_r_\w+_|«\w+»|:\w+:/g, 'id');

/** Disegno atteso della figura a una fase data. */
function figureAt(id: string, phase: number, reducedMotion = false): string {
  const ex = exerciseOf(id);
  const { unmount } = render(
    <Figure clip={ex.animation} phase={phase} reducedMotion={reducedMotion} title={ex.name} />,
  );
  const html = figure();
  unmount();
  return html;
}

describe('REQ-RUN-01 / REQ-RUN-16 esercizio', () => {
  it('REQ-RUN-01: esercizio a ripetizioni mostra solo giro, tempo, numero, nome e figura', () => {
    show();
    expect(document.querySelector('.run')!.textContent).toBe('Giro 2 di 504:3210Flessioni');
    expect(text('.run-meta')).toBe('Giro 2 di 504:32');
    expect(text('.run-count')).toBe('10');
    expect(text('.run-name')).toBe('Flessioni');
    expect(screen.getByRole('img', { name: 'Flessioni' })).toBeInTheDocument();
    expect(document.querySelector('.breath-disc')).toBeNull();
    expect(phaseColor()).toBe('var(--work)');
  });

  it('REQ-RUN-16: ordine numero, nome, figura, pulsanti', () => {
    show();
    const classes = [...document.querySelector('.run')!.children].map((c) => c.className);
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

describe('REQ-RUN-05 transizione', () => {
  it('REQ-RUN-05: prossimo esercizio, figura e conto alla rovescia nel colore della transizione', () => {
    show({ snapshot: fixtures.transition });
    expect(text('.run-count')).toBe('3');
    expect(text('.run-name')).toBe('Squat');
    expect(text('.run-sub')).toBe('Preparati');
    expect(screen.getByRole('img', { name: 'Squat' })).toBeInTheDocument();
    expect(phaseColor()).toBe('var(--prep)');
  });

  it('REQ-RUN-05: in una transizione verso un esercizio a ripetizioni il numero è il tempo', () => {
    show({ snapshot: snapshotOf(byKind('transition', 'flessioni'), 0) });
    expect(text('.run-count')).toBe('5');
  });
});

describe('REQ-RUN-06 / REQ-RUN-07 riposo', () => {
  it('REQ-RUN-06: tempo residuo, "Riposo", "Dopo: <nome>" e respiro, senza figura', () => {
    show({ snapshot: fixtures.rest });
    expect(text('.run-count')).toBe('0:20');
    expect(text('.run-name')).toBe('Riposo');
    expect(text('.run-sub')).toBe('Dopo: Flessioni');
    expect(screen.queryByRole('img')).toBeNull();
    expect(document.querySelector('.breath-disc')).not.toBeNull();
    expect(phaseColor()).toBe('var(--rest)');
  });

  it.each([
    [61_000, '1:01'],
    [60_000, '1:00'],
    [59_001, '1:00'],
    [9000, '0:09'],
  ])('REQ-RUN-06: residuo %i ms = %s', (remainingMs, expected) => {
    show({ snapshot: { ...fixtures.rest, remainingMs } });
    expect(text('.run-count')).toBe(expected);
  });

  it('REQ-RUN-07: il respiro usa il tempo trascorso del riposo', () => {
    const segment = byKind('rest', 'flessioni');
    show({ snapshot: snapshotOf(segment, 5000 / segment.durationMs) });
    expect(document.querySelector('svg text')!.textContent).toBe(breathAt(5000).word);
    expect(breathAt(5000).word).toBe('Espira');
  });

  it('REQ-NFR-05: con "riduci animazioni" il cerchio non cambia', () => {
    const radius = () => document.querySelector('.breath-disc')!.getAttribute('r');
    show({ snapshot: fixtures.rest, reducedMotion: true });
    expect(radius()).toBe('26.10');
  });
});

describe('REQ-PRE-04 conto alla rovescia', () => {
  it.each([
    [0, '3'],
    [0.34, '2'],
    [0.9, '1'],
  ])('REQ-PRE-04: a progresso %f mostra solo %s', (progress, expected) => {
    show({ snapshot: snapshotOf(byKind('countdown', 'flessioni'), progress) });
    expect(document.body.textContent).toBe(expected);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByTestId('band')).toBeNull();
    expect(phaseColor()).toBe('var(--prep)');
  });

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
  ] as const)('REQ-RUN-08: %s mostra solo Pausa e %s', (name, skip) => {
    const { props } = show({ snapshot: fixtures[name] });
    expect(buttonNames()).toEqual(['Pausa', skip]);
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

describe('REQ-RUN-18 fascia del tappetino', () => {
  it.each(['reps', 'time', 'transition', 'rest'] as const)(
    'REQ-RUN-18: %s, larghezza = progresso',
    (name) => {
      for (const progress of [0, 0.004, 0.333, 0.5, 1]) {
        show({ snapshot: { ...fixtures[name], segmentProgress: progress } });
        expect(Math.abs(bandWidth() - progress * 100)).toBeLessThanOrEqual(1e-9);
        cleanup();
      }
    },
  );

  it('REQ-RUN-18: la fascia è allineata al suolo della figura', () => {
    show();
    const [x, y, width, height] = screen.getByRole('img').getAttribute('viewBox')!.split(' ');
    const style = screen.getByTestId('band').style;
    expect(x).toBeDefined();
    expect(style.getPropertyValue('--view-width')).toBe(width);
    expect(style.getPropertyValue('--view-height')).toBe(height);
    expect(Number(style.getPropertyValue('--ground'))).toBeCloseTo(
      -1 - (Number(y) + Number(height) / 2),
      10,
    );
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
    expect(text('.run-count')).toBe('10');
  });

  it('un nome sconosciuto non monta la schermata', () => {
    render(<FixturePage name="toString" />);
    expect(document.body.textContent).toBe('Pagina di prova sconosciuta');
  });
});
