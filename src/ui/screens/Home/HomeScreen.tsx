import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { BodyFigure, cycleSeconds } from '../../../animation';
import type { Catalog, Category, Level as UserLevel, Workout } from '../../../domain/model';
import { suggest } from '../../../domain/suggest';
import type { UpdateState } from '../../../platform';
import { Level, LevelButton, LevelOptions, Sheet, useSheet } from '../../components';
import { prefersReducedMotion } from '../Workout/session';
import { formatDuration } from '../Workout/summary';
import { CATEGORIES } from './categories';
import './home.css';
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
  /** Ultima data di ogni workout nello storico (REQ-SUG-01). */
  lastDone?: ReadonlyMap<string, number>;
  choices: HomeChoices;
  onChoose: (change: Partial<HomeChoices>) => void;
  /** Il livello salvato (REQ-LEV-01). `workouts` è già adattato. */
  level: UserLevel;
  onLevel: (level: UserLevel) => void;
  /** Un pannello (categoria o livello) è aperto: è una voce di cronologia, gestita da fuori. */
  sheetOpen: boolean;
  onOpenSheet: () => void;
  onCloseSheet: () => void;
  /** Avvia subito. Chiamata dentro il tocco su "Inizia". */
  onStart: (workout: Workout) => void;
  onDetails: (workout: Workout) => void;
  onList: () => void;
  onHistory: () => void;
  onSettings: () => void;
  /** La versione nuova dell'app (T-933). */
  update?: UpdateState;
  onUpdate?: () => void;
}

const MIN = 10;
const MAX = 30;
const STEP = 5;
/** Altezza del colore a 10 e a 30 minuti (REQ-HOME-05). A 20 non taglia la frase (D-101). */
const LOW = 0.45;
const HIGH = 0.89;
/** Mentre si trascina, il colore segue il dito un poco oltre i limiti. */
const DRAG_LOW = 0.3;
const DRAG_HIGH = 0.94;
/** Sotto questa distanza in verticale il gesto è un tocco. */
const SLOP_PX = 8;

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

/** La zona nasce vuota anche se la versione è già pronta al ritorno nella Home. */
function UpdateAnnouncement({ available }: { available: boolean }) {
  const [message, setMessage] = useState('');

  useEffect(() => {
    // Dai al browser il tempo di registrare la zona vuota nell'albero di accessibilità.
    const timer = window.setTimeout(() => setMessage(available ? 'Nuova versione' : ''), 100);
    return () => window.clearTimeout(timer);
  }, [available]);

  return (
    <p className="sr-only home-update-announcement" aria-live="polite" aria-atomic="true">
      {message}
    </p>
  );
}

/** Home "Ho X minuti" (D-067, D-068): il colore è il tempo e si trascina. */
export function HomeScreen({
  workouts,
  catalog,
  lastDone,
  choices,
  onChoose,
  level,
  onLevel,
  sheetOpen,
  onOpenSheet,
  onCloseSheet,
  onStart,
  onDetails,
  onList,
  onHistory,
  onSettings,
  update = 'none',
  onUpdate,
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
  const root = useRef<HTMLElement>(null);
  /** Che cosa mostra il pannello. */
  const [panel, setPanel] = useState<'category' | 'level'>('category');
  const sheet = useSheet(sheetOpen, onOpenSheet, onCloseSheet, () =>
    root.current!.querySelector<HTMLElement>(
      `.l-empty ${panel === 'level' ? '.home-level' : '.home-word'}`,
    )!,
  );
  const openPanel = (next: typeof panel) => {
    // Prima del pannello: il fuoco va sul primo comando giusto.
    flushSync(() => setPanel(next));
    sheet.show();
  };
  const proposal = useMemo(
    () => suggest(minutes, workouts, catalog, category === 'all' ? undefined : category, lastDone),
    [minutes, workouts, catalog, category, lastDone],
  );

  const bar = (
    <div className="home-bar">
      <LevelButton
        level={level}
        className="home-level"
        data-key="level"
        data-pressed={pressed === 'level' || undefined}
        onClick={() => openPanel('level')}
      />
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

  const press = (key: string) => ({
    'data-key': key,
    'data-pressed': pressed === key || undefined,
  });

  const updateAvailable = update !== 'none';
  const notice = (
    <div className="home-update">
      {updateAvailable && (
        <>
          <span>Nuova versione</span>
          <button
            type="button"
            aria-disabled={update === 'applying'}
            {...press('update')}
            onClick={onUpdate}
          >
            Aggiorna
          </button>
        </>
      )}
    </div>
  );

  const sheetNode = (
    <Sheet
      {...sheet.props}
      title={panel === 'level' ? 'Livello generale' : 'Per cosa ti alleni?'}
      closable={panel === 'level'}
    >
      {panel === 'level' ? (
        <LevelOptions value={level} onSelect={(value) => value !== level && onLevel(value)} />
      ) : (
        <div className="sheet-options">
          {CATEGORIES.map(([key, name]) => (
            <button
              key={key}
              type="button"
              className="level-chip"
              aria-pressed={key === category}
              data-close
              onClick={() => onChoose({ category: key })}
            >
              {key === 'all' ? 'Qualsiasi' : name}
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );

  if (workouts.length === 0) {
    return (
      <>
        <main className="level-home l-empty" ref={root}>
          <h1 className="sr-only">Home Workout</h1>
          <UpdateAnnouncement available={updateAvailable} />
          <div className="home-page">
            {bar}
            {notice}
            <p>Nessun allenamento disponibile. Il catalogo è in costruzione.</p>
          </div>
        </main>
        {sheetNode}
      </>
    );
  }

  const word = CATEGORIES.find(([key]) => key === category)![2];
  const exercise = proposal && catalog[proposal.workout.blocks[0]!.steps[0]!.exerciseId]!;
  const change = (step: number) => {
    const next = clamp(minutes + step, MIN, MAX);
    if (next !== minutes) onChoose({ minutes: next });
  };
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
    ignored.current = sheet.justClosed();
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
        <UpdateAnnouncement available={updateAvailable} />
        <p className="sr-only" role="status">
          {minutes} minuti.{' '}
          {proposal ? proposal.workout.name : 'Nessun allenamento in questa categoria.'}
        </p>
        <LiveLevel value={drag ?? levelOf(minutes)} still={still}>
          {(elapsedMs) => (
            <div className="home-page">
              {bar}
              <div className="home-ask">
                {notice}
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
                    onClick={() => openPanel('category')}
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
      {sheetNode}
    </>
  );
}
