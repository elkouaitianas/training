import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { BodyFigure, cycleSeconds } from '../../../animation';
import type { Catalog, Category, Workout } from '../../../domain/model';
import { suggest } from '../../../domain/suggest';
import { Level } from '../../components';
import { prefersReducedMotion } from '../Workout/session';
import { formatDuration } from '../Workout/summary';
import { CATEGORIES } from './categories';
import './home.css';
import './chips.css';
import './level-home.css';

export interface HomeChoices {
  minutes: number;
  /** Categoria della proposta. */
  category: Category | 'all';
}

export const HOME_CHOICES: HomeChoices = { minutes: 20, category: 'all' };

export interface HomeScreenProps {
  /** Già validati. */
  workouts: readonly Workout[];
  catalog: Catalog;
  choices: HomeChoices;
  onChoose: (change: Partial<HomeChoices>) => void;
  /** Il pannello della categoria è aperto: è una voce di cronologia, gestita da fuori. */
  categoryOpen: boolean;
  onOpenCategory: () => void;
  onCloseCategory: () => void;
  /** Avvia subito. Chiamata dentro il tocco su "Inizia". */
  onStart: (workout: Workout) => void;
  onDetails: (workout: Workout) => void;
  onList: () => void;
  onHistory: () => void;
  onSettings: () => void;
}

const MIN = 10;
const MAX = 30;
const STEP = 5;
/** Altezza del colore a 10 e a 30 minuti (REQ-HOME-05). */
const LOW = 0.42;
const HIGH = 0.89;
/** Mentre si trascina, il colore segue il dito un poco oltre i limiti. */
const DRAG_LOW = 0.3;
const DRAG_HIGH = 0.94;
/** Sotto questa distanza in verticale il gesto è un tocco. */
const SLOP_PX = 8;
/** Dopo la chiusura del pannello i tocchi sulla Home non valgono: è il resto di un doppio tocco. */
const GUARD_MS = 500;

const clamp = (n: number, low: number, high: number) => Math.min(Math.max(n, low), high);

export const levelOf = (minutes: number): number =>
  LOW + ((minutes - MIN) / (MAX - MIN)) * (HIGH - LOW);

/** I minuti (passi di 5) scelti da un colore alto `level`. */
export function minutesAt(level: number): number {
  const exact = MIN + ((level - LOW) / (HIGH - LOW)) * (MAX - MIN);
  return clamp(Math.round(exact / STEP) * STEP, MIN, MAX);
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {children}
    </svg>
  );
}

/**
 * `Level` con il tempo dell'animazione. Solo questa parte si ridisegna a ogni fotogramma.
 * Il tempo arriva ai figli come proprietà: è uguale nei due strati.
 */
function LiveLevel({
  value,
  still,
  children,
}: {
  value: number;
  still: boolean;
  children: (elapsedMs: number) => ReactNode;
}) {
  const [elapsedMs, setElapsedMs] = useState(0);
  useEffect(() => {
    if (still) return;
    let start: number | null = null;
    let frame = requestAnimationFrame(function loop(now) {
      start ??= now;
      setElapsedMs(now - start);
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [still]);
  return (
    <Level value={value} tone="work">
      {children(elapsedMs)}
    </Level>
  );
}

/** Pannello modale della categoria, fuori da `Level`. */
function CategorySheet({
  dialog,
  open,
  value,
  onSelect,
  onClosing,
  onClosed,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  open: boolean;
  value: HomeChoices['category'];
  onSelect: (value: HomeChoices['category']) => void;
  /** Chiamata dentro il tocco che chiude: l'evento `close` arriva dopo. */
  onClosing: () => void;
  /** Chiamata a pannello chiuso, in qualunque modo. */
  onClosed: () => void;
}) {
  useEffect(() => {
    const node = dialog.current!;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
  }, [open, dialog]);
  const close = () => {
    onClosing();
    dialog.current!.close();
  };
  return (
    // Esc e Indietro di Android chiudono un <dialog> modale da soli: basta `onClose`.
    <dialog
      ref={dialog}
      className="home-sheet l-empty"
      aria-labelledby="home-sheet-title"
      // Se nel frattempo è riaperto, l'evento è di una chiusura superata.
      onClose={() => dialog.current!.open || onClosed()}
      // Un tocco sullo sfondo scuro arriva al <dialog>, uno sul pannello ai suoi figli.
      onClick={(event) => event.target === event.currentTarget && close()}
    >
      <div className="home-sheet-body">
        <h2 id="home-sheet-title">Per cosa ti alleni?</h2>
        <div className="home-sheet-options">
          {CATEGORIES.map(([key, name]) => (
            <button
              key={key}
              type="button"
              className="level-chip"
              aria-pressed={key === value}
              onClick={() => {
                onSelect(key);
                close();
              }}
            >
              {key === 'all' ? 'Qualsiasi' : name}
            </button>
          ))}
        </div>
      </div>
    </dialog>
  );
}

/** Home "Ho X minuti" (D-067, D-068): il colore è il tempo e si trascina. */
export function HomeScreen({
  workouts,
  catalog,
  choices,
  onChoose,
  categoryOpen,
  onOpenCategory,
  onCloseCategory,
  onStart,
  onDetails,
  onList,
  onHistory,
  onSettings,
}: HomeScreenProps) {
  const { minutes, category } = choices;
  const [still] = useState(prefersReducedMotion);
  /** Altezza del colore sotto il dito; `null` fuori dal trascinamento. */
  const [drag, setDrag] = useState<number | null>(null);
  /** Pulsante premuto: `:active` non si vede sotto il colore. */
  const [pressed, setPressed] = useState<string | null>(null);
  const gesture = useRef<{
    id: number;
    y: number;
    level: number;
    minutes: number;
    moved: boolean;
  } | null>(null);
  /** Il tocco in corso è un trascinamento o è da ignorare: il suo clic non vale. */
  const ignored = useRef(false);
  /** Ultima chiusura del pannello, sull'orologio di `performance.now()`. */
  const closedAt = useRef(-Infinity);
  const sheet = useRef<HTMLDialogElement>(null);
  const markClosed = () => {
    closedAt.current = performance.now();
  };
  const root = useRef<HTMLElement>(null);
  const proposal = useMemo(
    () => suggest(minutes, workouts, catalog, category === 'all' ? undefined : category),
    [minutes, workouts, catalog, category],
  );

  const bar = (
    <div className="home-bar">
      <button type="button" aria-label="Storico" data-key="history" onClick={onHistory}>
        <Icon>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3.5 2" />
        </Icon>
      </button>
      <button type="button" aria-label="Impostazioni" data-key="settings" onClick={onSettings}>
        <Icon>
          <path d="M4 7h8M18 7h2M4 17h2M12 17h8" />
          <circle cx="15" cy="7" r="3" />
          <circle cx="9" cy="17" r="3" />
        </Icon>
      </button>
    </div>
  );

  if (workouts.length === 0) {
    return (
      <main className="level-home l-empty">
        <h1 className="sr-only">Home Workout</h1>
        <div className="home-page">
          {bar}
          <p>Nessun allenamento disponibile. Il catalogo è in costruzione.</p>
        </div>
      </main>
    );
  }

  const word = CATEGORIES.find(([key]) => key === category)![2];
  const exercise = proposal && catalog[proposal.workout.blocks[0]!.steps[0]!.exerciseId]!;
  const change = (step: number) => {
    const next = clamp(minutes + step, MIN, MAX);
    if (next !== minutes) onChoose({ minutes: next });
  };
  const press = (key: string) => ({
    'data-key': key,
    'data-pressed': pressed === key || undefined,
  });

  const release = () => {
    gesture.current = null;
    setDrag(null);
    setPressed(null);
  };
  const down = (event: PointerEvent) => {
    // Il secondo dito (non `isPrimary`) ingrandisce la pagina: il gesto del primo non vale.
    if (!event.isPrimary) {
      ignored.current = true;
      const from = gesture.current;
      if (!from) return;
      if (from.minutes !== minutes) onChoose({ minutes: from.minutes });
      release();
      return;
    }
    if (event.button !== 0) return;
    ignored.current = performance.now() - closedAt.current < GUARD_MS;
    if (ignored.current) return;
    gesture.current = {
      id: event.pointerId,
      y: event.clientY,
      level: levelOf(minutes),
      minutes,
      moved: false,
    };
    setPressed((event.target as Element).closest('button')?.dataset['key'] ?? null);
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    const from = gesture.current;
    if (!from || event.pointerId !== from.id) return;
    const up = from.y - event.clientY;
    if (!from.moved) {
      if (Math.abs(up) < SLOP_PX) return;
      from.moved = ignored.current = true;
      // Il dito può essere partito da un elemento che poi cambia: gli eventi restano qui.
      event.currentTarget.setPointerCapture?.(from.id);
      setPressed(null);
    }
    const level = clamp(from.level + up / event.currentTarget.clientHeight, DRAG_LOW, DRAG_HIGH);
    setDrag(level);
    const next = minutesAt(level);
    if (next !== minutes) onChoose({ minutes: next });
  };
  const end = (event: PointerEvent) => {
    if (event.pointerId === gesture.current?.id) release();
  };
  const swallow = (event: MouseEvent) => {
    // `detail` è 0 per i clic da tastiera: quelli valgono sempre.
    if (ignored.current && event.detail !== 0) event.stopPropagation();
  };

  return (
    <>
      <main
        ref={root}
        className="level-home"
        data-dragging={drag !== null || undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onClickCapture={swallow}
        onKeyDown={(event) => {
          const step = { ArrowUp: STEP, ArrowDown: -STEP }[event.key];
          if (!step) return;
          event.preventDefault();
          change(step);
        }}
      >
        <h1 className="sr-only">Home Workout</h1>
        <p className="sr-only" role="status">
          {minutes} minuti.{' '}
          {proposal ? proposal.workout.name : 'Nessun allenamento in questa categoria.'}
        </p>
        <LiveLevel value={drag ?? levelOf(minutes)} still={still}>
          {(elapsedMs) => (
            <div className="home-page">
              {bar}
              <div className="home-ask">
                <p className="home-say">Ho</p>
                <div className="home-minutes">{minutes}</div>
                <p className="home-say">
                  minuti per{' '}
                  <button
                    type="button"
                    className="home-word"
                    aria-haspopup="dialog"
                    aria-label={`${word}: cambia categoria`}
                    {...press('category')}
                    onClick={() => {
                      // Subito: la rotta può restare uguale, e l'effetto non ripartire.
                      sheet.current!.showModal();
                      onOpenCategory();
                    }}
                  >
                    {word}
                  </button>
                </p>
                <div className="home-steps">
                  <button
                    type="button"
                    aria-label="5 minuti in meno"
                    // `aria-disabled` e non `disabled`: il fuoco della tastiera resta qui.
                    aria-disabled={minutes <= MIN}
                    {...press('less')}
                    onClick={() => change(-STEP)}
                  >
                    −
                  </button>
                  <button
                    type="button"
                    aria-label="5 minuti in più"
                    aria-disabled={minutes >= MAX}
                    {...press('more')}
                    onClick={() => change(STEP)}
                  >
                    +
                  </button>
                  <span>o trascina il colore</span>
                </div>
              </div>
              <div className="home-proposal">
                <div className="home-stage">
                  {exercise && (
                    <BodyFigure
                      clip={exercise.animation}
                      phase={
                        elapsedMs / 1000 / cycleSeconds(exercise.secondsPerRep, exercise.animation)
                      }
                    />
                  )}
                </div>
                {proposal ? (
                  <>
                    <h2>{proposal.workout.name}</h2>
                    <p>{formatDuration(proposal.plannedMs)}</p>
                  </>
                ) : (
                  <p>Nessun allenamento in questa categoria.</p>
                )}
                <button
                  type="button"
                  className="home-start"
                  disabled={!proposal}
                  {...press('start')}
                  onClick={() => onStart(proposal!.workout)}
                >
                  Inizia
                </button>
                <div className="home-links">
                  <button
                    type="button"
                    disabled={!proposal}
                    {...press('details')}
                    onClick={() => onDetails(proposal!.workout)}
                  >
                    Vedi esercizi
                  </button>
                  <button type="button" {...press('list')} onClick={onList}>
                    Tutti gli allenamenti
                  </button>
                </div>
              </div>
            </div>
          )}
        </LiveLevel>
      </main>
      <CategorySheet
        dialog={sheet}
        open={categoryOpen}
        value={category}
        onSelect={(value) => onChoose({ category: value })}
        onClosing={markClosed}
        onClosed={() => {
          markClosed();
          // Ancora aperto per la cronologia: chiuso da Esc, sfondo o scelta.
          if (categoryOpen) onCloseCategory();
          root.current!.querySelector<HTMLElement>('.l-empty .home-word')!.focus();
        }}
      />
    </>
  );
}
