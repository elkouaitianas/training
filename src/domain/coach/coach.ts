// Il Coach di una serie contata (T-934): la stessa interfaccia per l'app e la pagina di prova.
// Riceve i punti con il loro istante e dice in che stato è. Senza DOM.
import { autoFraming, BRIDGE, createAuto, createTurn, riseThresholds, support } from './auto';
import type { AutoId } from './auto';
import { createCounter, createGate, createWatchdog } from './count';
import { createExit, sideOf, type Side } from './exit';
import {
  exerciseById,
  exerciseFor,
  framing,
  FRAMING_OK,
  isPlausible,
  measure,
  type Frame,
  type Measure,
  type Size,
  type Thresholds,
} from './pose';
import { createReady } from './ready';

export type CoachExercise = AutoId | 'flessioni';

/** Nomi degli ingressi del motore (T-931). */
export type CoachInput = 'coachReady' | 'coachRep' | 'coachStill' | 'coachLost' | 'coachGiveUp';

/** `held`: il via lo dà chi chiama e il consiglio non si calcola più. */
export type CoachPhase = 'waiting' | 'held' | 'set';

export const SIDE_ONLY = 'Mettiti di fianco al telefono.';
/** Squat e affondi: senza il riferimento in piedi non si conta, e va detto. */
export const STAND_STILL = 'Fermati in piedi un momento: così conto.';
/** Fuori dall'inquadratura da così tanto: persona persa. */
export const LOST_AFTER_MS = 1500;

export interface CoachOptions {
  /** Falso: niente via "quando sei pronto"; chi chiama usa `ok`, `hold` e `start`. */
  autoStart?: boolean;
  /** Soglie tarate delle viste di lato e, per le flessioni, di fronte. */
  thresholds?: { lato?: Thresholds; fronte?: Thresholds };
}

export interface CoachStep {
  /**
   * Che cosa è successo con questo fotogramma. `coachGiveUp` non esce mai dai punti: un guasto
   * della fotocamera lo vede solo chi la gestisce.
   */
  input: Exclude<CoachInput, 'coachGiveUp'> | null;
  /** In attesa: che cosa manca, o `FRAMING_OK`. Altrimenti vuoto. */
  advice: string;
  /** In attesa: posa e inquadratura vanno bene. */
  ok: boolean;
  /** Avviso sulla vista o sul riferimento: vuoto = nessuno, `null` = qui non si controlla. */
  warning: string | null;
  /** Che cosa si è letto in questo fotogramma. */
  reading: Pick<Measure, 'visible' | 'angle' | 'skip' | 'missing'>;
  /** Fuori dall'inquadratura da almeno `LOST_AFTER_MS`, a serie aperta. */
  out: boolean;
  /** Lato dell'immagine da cui la persona sta uscendo, subito (200 ms); `null` = nessuno. */
  edge: Side | null;
  /** Lo scheletro è incastrato: riavviare il rilevamento. */
  restart: boolean;
}

/** Un oggetto per ogni serie. */
export function createCoach(id: CoachExercise, options: CoachOptions = {}) {
  const { autoStart = true, thresholds = {} } = options;
  const exercise = exerciseById(id);
  const front = exerciseFor('flessioni', 'fronte');
  const sideThresholds = thresholds.lato ?? exercise.thresholds;
  const frontThresholds = thresholds.fronte ?? front.thresholds;
  const pushups = id === 'flessioni';
  // Squat, affondi e ponte: il conteggio nuovo. Le flessioni usano quello della vista vista.
  const auto = id === 'flessioni' ? null : createAuto(id);
  const posture = autoStart ? createReady(id) : null;
  /** Il metodo "Di lato": conta le flessioni di profilo, per gli altri è il confronto. */
  const sideCounter = createCounter(exercise.rest, sideThresholds);
  const frontCounter = createCounter(front.rest, frontThresholds);
  const turn = createTurn();
  /** Senza attesa (un video) la vista si riconosce in serie: basta che duri 1 s. */
  const videoView = createGate(1000);
  const watchdog = createWatchdog();
  /** A serie aperta: di nuovo nella posa di partenza e fermi. */
  const rest = createReady(id);
  const away = createExit(LOST_AFTER_MS);
  /** Per il bordo: l'uscita breve, e l'ultimo lato visto (chi sparisce è uscito da lì). */
  const near = createExit();
  let side: Side | null = null;
  let phase: CoachPhase = 'waiting';
  /** Flessioni: la vista riconosciuta, fissa per tutta la serie. */
  let chosen: 'fronte' | 'lato' | null = null;
  let candidate: 'fronte' | 'lato' | null = null;
  let lost = false;

  const count = () => auto?.count ?? (chosen === 'fronte' ? frontCounter : sideCounter).count;
  /** L'esercizio della vista in uso: anche prima di fissarla, per non credere assurdo il fronte. */
  const active = () => ((chosen ?? candidate) === 'fronte' ? front : exercise);

  /** Flessioni, prima del via: che cosa dire, e se la vista è certa. */
  function recognise(now: number, points: Frame, size: Size): { advice: string; ok: boolean } {
    const position = support(points, size);
    if (!position) return { advice: points ? 'Mettiti in appoggio.' : 'Non ti vedo', ok: false };
    // Posizione intermedia: si chiede di girarsi, ma non per sempre.
    const { view, forced } = turn(now, position);
    if (!view) return { advice: 'Girati: di fronte o di profilo al telefono.', ok: false };
    const same = candidate === view;
    candidate = view;
    const framed = framing(points, active(), size);
    if (framed !== FRAMING_OK) return { advice: framed, ok: false };
    const name = view === 'fronte' ? 'fronte' : 'profilo';
    return { advice: forced ? `Uso la vista di ${name}, la più vicina.` : framed, ok: same };
  }

  /** Il consiglio della sola inquadratura. */
  function inFrame(now: number, points: Frame, size: Size): { advice: string; ok: boolean } {
    if (pushups) return recognise(now, points, size);
    const advice = autoFraming(points, exercise, size);
    const ok = advice === FRAMING_OK;
    // Squat e affondi: prima del via serve il riferimento in piedi.
    if (ok && id !== 'ponte' && !auto!.ready) {
      const together = id === 'affondi' ? 'a piedi uniti' : 'in piedi';
      return { advice: `Stai ${together} e fermo.`, ok: false };
    }
    return { advice, ok };
  }

  /** Il consiglio prima di partire, e se si può partire. */
  function prepare(t: number, now: number, points: Frame, size: Size, tooFrontal: boolean) {
    const base = inFrame(now, points, size);
    const ok = base.ok;
    let advice = base.advice;
    if (!posture) return { advice, ok };
    // Prima l'inquadratura, poi la posa, poi il riferimento e la fermezza.
    const inView = pushups ? ok : autoFraming(points, exercise, size) === FRAMING_OK;
    const framed = inView && !tooFrontal;
    if (inView && tooFrontal) advice = SIDE_ONLY;
    // L'inquadratura deve reggere per tutto il secondo di fermo: senza, si ricomincia.
    const pose = posture(t, framed ? points : null, size);
    if (framed && pose.missing) advice = pose.missing;
    return { advice, ok: ok && pose.ok && (!auto || auto.fresh(t)) };
  }

  /** Fissa la vista delle flessioni con quella vista finora. */
  const fix = () => {
    if (pushups) chosen ??= candidate;
  };

  return {
    get phase() {
      return phase;
    },
    /** Ripetizioni contate. */
    get count() {
      return count();
    },
    /** Il conteggio del metodo "Di lato". */
    get sideCount() {
      return sideCounter.count;
    },
    /** Flessioni: la vista fissata; `null` = non ancora, o un altro esercizio. */
    get view() {
      return chosen;
    },
    /** Squat, affondi, ponte: il riferimento c'è. */
    get referenced() {
      return auto?.ready ?? false;
    },
    get rejected() {
      return auto?.rejected ?? {};
    },
    /** Le soglie in uso. */
    get thresholds(): Thresholds {
      if (id === 'flessioni') return chosen === 'fronte' ? frontThresholds : sideThresholds;
      return id === 'ponte' ? BRIDGE : riseThresholds(id);
    },
    /** Il riferimento è di adesso: si può dare il via. */
    fresh: (t: number) => auto?.fresh(t) ?? true,
    /** Il via arriverà da fuori (conto alla rovescia): la vista si fissa ora. */
    hold(): void {
      fix();
      phase = 'held';
    },
    /** Via dato da fuori: da qui si conta. */
    start(): void {
      phase = 'set';
    },
    /** `t`: istante del fotogramma in ms; `now`: orologio, se il fotogramma viene da un video. */
    push(t: number, points: Frame, size: Size, now = t): CoachStep {
      const before = count();
      if (points) side = sideOf(points);
      const edge = near(t, points) ? side : null;
      // Il riferimento si prende anche prima del via, senza contare.
      const own = auto?.push(t, points, size, phase === 'set');
      const profile = measure(points, exercise, size);
      const frontal = pushups ? measure(points, front, size) : null;
      // Ponte visto troppo dalla testa o dai piedi: il conteggio sbaglierebbe.
      const tooFrontal = id === 'ponte' && own!.skip === 'vista';
      // Per squat, affondi e ponte una vista insolita non è uno scheletro incastrato.
      const stuck = own
        ? own.skip === 'scheletro'
        : !!points && !isPlausible(points, active(), size);
      const restart = watchdog(now, stuck);
      const { advice, ok } =
        phase === 'waiting' ? prepare(t, now, points, size, tooFrontal) : { advice: '', ok: false };
      const reading = own ?? (chosen === 'fronte' ? frontal! : profile);
      let warning: string | null = null;
      if (id === 'ponte') warning = tooFrontal ? SIDE_ONLY : '';
      else if (auto && phase === 'set') warning = auto.lost(t) ? STAND_STILL : '';

      let input: CoachStep['input'] = null;
      let out = false;
      if (phase === 'set') {
        // La vista si riconosce mentre tutti i conteggi vanno avanti.
        if (pushups && !chosen) {
          const position = support(points, size);
          const clear = position === 'fronte' || position === 'lato' ? position : null;
          if (videoView(t, !!clear && clear === candidate)) chosen = clear;
          candidate = clear;
        }
        sideCounter.push(t, profile.angle, profile.hip, profile.hands);
        if (frontal) frontCounter.push(t, frontal.angle, frontal.hip, frontal.hands);
        out = away(t, points);
        const still = rest(t, points, size).ok;
        if (count() > before) {
          // Il motore, con una ripetizione, toglie "persona persa".
          [input, lost] = ['coachRep', false];
        } else if (out !== lost) {
          // Al rientro un nuovo "pronto" toglie "persona persa".
          [input, lost] = [out ? 'coachLost' : 'coachReady', out];
        } else if (still) input = 'coachStill';
      } else if (autoStart && ok) {
        fix();
        phase = 'set';
        input = 'coachReady';
      }
      return { input, advice, ok, warning, reading, out, edge, restart };
    },
  };
}

export type Coach = ReturnType<typeof createCoach>;
