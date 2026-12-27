// Una serie: fotocamera o video, rilevamento, inquadratura, conteggio. Qui c'è il DOM.
import { createVoice } from '../../src/feedback/voice';
import { onVisibilityChange } from '../../src/platform/visibility';
import { createWakeLock } from '../../src/platform/wakeLock';
import {
  autoFraming,
  createAuto,
  facing,
  riseThresholds,
  BRIDGE,
  support,
  createTurn,
} from './auto';
import {
  createAnnouncer,
  createCalibration,
  createCounter,
  createGate,
  createHold,
  createSteady,
  createTally,
  createWatchdog,
  stats,
  type Reasons,
  type Stats,
} from './count';
import { h } from './dom';
import { createExit } from './figure';
import { createFigureView } from './figureView';
import { createRecording, type Row } from './points';
import {
  framing,
  FRAMING_OK,
  isPlausible,
  measure,
  mismatch,
  position,
  type Exercise,
  type Frame,
  type Size,
  type Thresholds,
  type View,
} from './pose';
import type { FromWorker, ToWorker } from './protocol';
import { createReady } from './ready';
import PoseWorker from './worker.ts?worker&inline';

export interface Config {
  exercise: Exercise;
  view: View;
  thresholds: Thresholds;
  model: 'full' | 'lite';
  delegate: 'CPU' | 'GPU';
  /** Un video scelto dal telefono, o `null` per la fotocamera. */
  file: File | null;
  calibration: boolean;
  /** "Movimenti liberi": finisce da sola, ogni conteggio è falso. */
  free: boolean;
  /** Vista automatica: le flessioni di fronte, con le loro soglie. */
  front: { exercise: Exercise; thresholds: Thresholds };
}

export interface Outcome extends Stats {
  counted: number;
  delegate: 'CPU' | 'GPU';
  restarts: number;
  reasons: Reasons;
  /** Taratura riuscita: le soglie da salvare. */
  thresholds: Thresholds | null;
  /** Solo in vista automatica: il metodo "Di lato" e come era girata la persona. */
  before?: number;
  seen?: 'fronte' | 'diagonale' | 'lato';
  /** Via quando sei pronto: secondi tra la fotocamera accesa e il via. */
  waited?: number;
}

/** I punti di una serie, da salvare in un file solo se l'utente lo chiede. */
export interface Points {
  size: Size;
  thresholds: Thresholds;
  frames: Row[];
}

/** `null`: annullata prima di iniziare a contare. */
type Done = (outcome: Outcome | null, points?: Points) => void;

const BONES: readonly [number, number][] = [
  [11, 12],
  [11, 23],
  [12, 24],
  [23, 24],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
];

const voice = createVoice();

/** Durata della prova "Movimenti liberi". */
export const FREE_MS = 60_000;
const SIDE_ONLY = 'Mettiti di fianco al telefono.';
/** Squat e affondi: senza il riferimento in piedi non si conta, e va detto. */
const STAND_STILL = 'Fermati in piedi un momento: così conto.';
const WAIT_STILL = 'Resta fermo in piedi.';
/** Oltre questa attesa l'app vera passerebbe a tempo. */
const PATIENCE_MS = 40_000;
export const PATIENCE_TEXT = 'Dopo 40 s l’app passerebbe a tempo. Qui aspetto ancora.';
const BACK_IN = 'Torna nell’inquadratura';
/** Fuori da così tanto: si dice anche a voce. */
const SAY_OUT_MS = 1500;
/** Affondi: il passo si fa durante il conto, dopo che la pagina ha visto i piedi uniti. */
const LUNGE_STEP = 'Sul posto: fai il passo adesso. Alternati: resta a piedi uniti.';
/** A voce più corta: il "3" la interromperebbe. */
const LUNGE_SAID = 'Sul posto, fai il passo.';
/** Quanto il via può aspettare il riferimento. */
const EXTRA_MS = 3000;

function cameraError(error: unknown): string {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Non hai dato il permesso di usare la fotocamera. Consentilo e riprova.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'Non trovo una fotocamera.';
  }
  if (name === 'NotReadableError' || name === 'AbortError') {
    return 'La fotocamera è occupata. Chiudi l’altra app e riprova.';
  }
  return 'La fotocamera non parte.';
}

/** Mostra la serie in `root`. Ritorna la funzione che ferma tutto senza risultato. */
export function runSession(
  root: HTMLElement,
  config: Config,
  done: Done,
  retry: () => void,
): () => void {
  const { exercise, file } = config;
  const plank = exercise.id === 'plank';
  const automatic = config.view === 'auto';
  const pushups = automatic && exercise.id === 'flessioni';
  // Squat, affondi e ponte: il conteggio nuovo. Le flessioni usano quello della vista vista.
  const auto =
    automatic && (exercise.id === 'squat' || exercise.id === 'affondi' || exercise.id === 'ponte')
      ? createAuto(exercise.id)
      : null;
  // Con la fotocamera e in automatica: sagoma durante la serie, e via quando si è pronti (non nei
  // movimenti liberi, che partono come prima).
  const guided = !file && (!!auto || pushups);
  const posture =
    guided && !config.free ? createReady(auto ? (exercise.id as 'squat') : 'flessioni') : null;
  const floor = pushups || exercise.id === 'ponte';

  const video = h('video', { muted: true, playsInline: true });
  const canvas = h('canvas', {});
  const view = h('div', { className: file ? 'view' : 'view mirror' }, video, canvas);
  const state = h('p', { className: 'state', role: 'status' }, 'Preparo il rilevamento…');
  const big = h('p', { className: 'big' });
  const message = h('p', { className: 'message advice' });
  const warning = h('p', { className: 'warning', role: 'alert' });
  const notice = h('p', { className: 'notice' });
  const end = h('button', { className: 'primary', onclick: () => finish() }, 'Annulla');
  const stage = h(
    'section',
    { className: 'stage' },
    view,
    state,
    big,
    warning,
    message,
    notice,
    end,
  );
  root.replaceChildren(stage);

  let alive = true;
  let stream: MediaStream | null = null;
  let worker: Worker | null = null;
  let url = '';
  let raf = 0;
  let workerReady = false;
  let busy = false;
  let lastMediaTime = -1;
  let frameTime = 0;
  let delegate = config.delegate;

  let phase: 'inquadra' | 'conto' | 'serie' = 'inquadra';
  const gate = createGate();
  const steady = createSteady();
  const announce = createAnnouncer();
  // Un fotogramma sbagliato non deve far parlare l'avviso.
  const steadyWarning = createSteady(1000);
  const tally = createTally();
  const recording = createRecording();
  const calibration = config.calibration ? createCalibration(exercise.rest) : null;
  const watchdog = createWatchdog();
  let countdownEnd = 0;
  let size: Size = { w: 0, h: 0 };
  let shown = 0;
  let restarts = 0;
  let start = 0;
  let seenFrames = 0;
  const times: number[] = [];
  const counter = createCounter(exercise.rest, config.thresholds);
  const frontCounter = createCounter(config.front.exercise.rest, config.front.thresholds);
  /** Flessioni in automatica: la vista riconosciuta, fissa per tutta la serie. */
  let chosen: 'fronte' | 'lato' | null = null;
  let candidate: 'fronte' | 'lato' | null = null;
  const turn = createTurn();
  let seen: Outcome['seen'];
  /** Vista riconosciuta su un video: basta che duri 1 s. */
  const videoView = createGate(1000);
  const hold = createHold(config.thresholds.hi);
  let cameraAt = 0;
  let waited: number | undefined;
  let patient = true;
  let figure: ReturnType<typeof createFigureView> | null = null;
  const exit = createExit();
  const away = createExit(SAY_OUT_MS);
  let called = false;
  let out = false;
  let serieText = '';

  const wakeLock = createWakeLock();
  void wakeLock.acquire();
  const unwatch = onVisibilityChange((hidden) => hidden && finish());
  const onLeave = () => finish();
  window.addEventListener('pagehide', onLeave);

  function stop(): void {
    alive = false;
    cancelAnimationFrame(raf);
    stream?.getTracks().forEach((track) => track.stop());
    video.pause();
    video.srcObject = null;
    video.removeAttribute('src');
    if (url) URL.revokeObjectURL(url);
    worker?.terminate();
    voice.cancel();
    void wakeLock.release();
    unwatch();
    window.removeEventListener('pagehide', onLeave);
  }

  const isFront = () => chosen === 'fronte';
  /** L'esercizio della vista in uso: anche prima di fissarla, per non credere assurdo il fronte. */
  const active = () => ((chosen ?? candidate) === 'fronte' ? config.front.exercise : exercise);
  const count = () => {
    if (plank) return hold.seconds;
    if (auto) return auto.count;
    return isFront() ? frontCounter.count : counter.count;
  };

  function finish(): void {
    if (!alive) return;
    stop();
    if (phase !== 'serie') return done(null);
    let thresholds = isFront() ? config.front.thresholds : config.thresholds;
    if (auto) {
      thresholds = exercise.id === 'ponte' ? BRIDGE : riseThresholds(exercise.id as 'squat');
    }
    const view = pushups ? (chosen ?? 'lato') : seen;
    const points: Points = {
      size: { w: size.w, h: size.h },
      thresholds,
      frames: recording.rows(),
    };
    const outcome: Outcome = {
      counted: count(),
      delegate,
      restarts,
      reasons: {
        ...tally.result(thresholds),
        ...(auto && Object.keys(auto.rejected).length && { rejected: auto.rejected }),
      },
      ...(automatic && { before: counter.count }),
      ...(automatic && view && { seen: view }),
      ...(waited !== undefined && { waited }),
      thresholds: calibration?.thresholds ?? null,
      ...stats(start, performance.now(), times, seenFrames),
    };
    done(outcome, points);
  }

  function fail(text: string): void {
    stop();
    root.replaceChildren(
      h(
        'section',
        { className: 'page' },
        h('p', { className: 'error', role: 'alert' }, text),
        h('button', { className: 'primary', onclick: retry }, 'Riprova'),
        h('button', { onclick: () => done(null) }, 'Indietro'),
      ),
    );
  }

  function begin(now: number): void {
    phase = 'serie';
    start = now;
    big.textContent = '0';
    warning.textContent = '';
    message.classList.remove('advice');
    message.textContent = calibration ? 'Taratura: fai 5 ripetizioni. Finisce da sola.' : '';
    if (config.free) {
      message.textContent = 'Movimenti liberi: finisce da sola dopo 60 s.';
    }
    serieText = message.textContent!;
    end.textContent = 'Termina';
  }

  /** Il via di chi è pronto: subito, senza conto alla rovescia. */
  function go(now: number, points: NonNullable<Frame>): void {
    if (pushups) choose(candidate!);
    waited = Math.round((now - cameraAt) / 1000);
    begin(now);
    // L'avviso dell'attesa non ha più senso.
    if (notice.textContent === PATIENCE_TEXT) notice.textContent = '';
    message.textContent = serieText =
      exercise.id === 'affondi' ? 'Via! Sul posto: fai il passo adesso.' : 'Via!';
    voice.speak(pushups ? `Via. ${notice.textContent}` : 'Via');
    showFigure(points);
  }

  /** Niente video, numero grande e sagoma: la persona non deve guardarsi. */
  function showFigure(points: NonNullable<Frame>): void {
    figure = createFigureView(points, size, floor);
    message.before(figure.element);
    stage.classList.add('doing');
  }

  /** Fuori dall'inquadratura torna lo specchio grande; al rientro la sagoma. */
  function follow(now: number, points: Frame): void {
    if (!figure) {
      // Partiti senza persona (movimenti liberi): la sagoma arriva con il primo che si vede.
      if (points) showFigure(points);
      return;
    }
    figure.push(now, points);
    // Sdraiati lo schermo non si legge: oltre 1,5 s fuori si dice, una volta per uscita.
    const long = away(frameTime, points);
    if (long && !called) voice.speak(BACK_IN);
    called = long;
    const gone = exit(frameTime, points);
    if (gone === out) return;
    out = gone;
    stage.classList.toggle('doing', !out);
    message.textContent = out ? BACK_IN : serieText;
  }

  function draw(points: Frame): void {
    const { videoWidth: w, videoHeight: ht } = video;
    if (canvas.width !== w || canvas.height !== ht) [canvas.width, canvas.height] = [w, ht];
    const context = canvas.getContext('2d')!;
    context.clearRect(0, 0, w, ht);
    if (!points) return;
    context.strokeStyle = getComputedStyle(canvas).color;
    context.lineWidth = Math.max(w, ht) / 120;
    context.lineCap = 'round';
    context.beginPath();
    for (const [a, b] of BONES) {
      const [p, q] = [points[a]!, points[b]!];
      if (p.v < 0.5 || q.v < 0.5) continue;
      context.moveTo(p.x * w, p.y * ht);
      context.lineTo(q.x * w, q.y * ht);
    }
    context.stroke();
  }

  /** Fissa la vista delle flessioni, la scrive e la dice. */
  function choose(view: 'fronte' | 'lato'): void {
    chosen = view;
    notice.textContent = `Vista riconosciuta: di ${view === 'lato' ? 'profilo' : 'fronte'}.`;
  }

  /** Flessioni in automatica, prima del via: che cosa dire, e se la vista è certa. */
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

  /** Il consiglio prima di partire, e se si può partire. */
  function ready(now: number, points: Frame, size: Size): { advice: string; ok: boolean } {
    if (pushups) return recognise(now, points, size);
    const advice = auto ? autoFraming(points, exercise, size) : framing(points, exercise, size);
    const ok = advice === FRAMING_OK;
    // Squat e affondi: prima del via serve il riferimento in piedi.
    if (ok && auto && exercise.id !== 'ponte' && !auto.ready) {
      const together = exercise.id === 'affondi' ? 'a piedi uniti' : 'in piedi';
      return { advice: `Stai ${together} e fermo.`, ok: false };
    }
    return { advice, ok };
  }

  function onPose(points: Frame): void {
    size = { w: video.videoWidth, h: video.videoHeight };
    const now = performance.now();
    if (!stage.classList.contains('doing')) draw(points);
    const before = count();
    // In automatica il riferimento si prende anche prima del via, senza contare.
    const own = auto?.push(frameTime, points, size, phase === 'serie');
    const side = measure(points, exercise, size);
    const front = pushups ? measure(points, config.front.exercise, size) : null;
    // Ponte visto troppo dalla testa o dai piedi: il conteggio sbaglierebbe.
    const tooFrontal = !!auto && exercise.id === 'ponte' && own!.skip === 'vista';

    // In automatica squat, affondi e ponte: una vista insolita non è uno scheletro incastrato.
    const stuck = own ? own.skip === 'scheletro' : !!points && !isPlausible(points, active(), size);
    if (watchdog(now, stuck)) {
      restarts++;
      post({ type: 'restart' });
      notice.textContent = `Rilevamento riavviato (${restarts}).`;
    }
    let { advice, ok } =
      phase === 'inquadra' ? ready(now, points, size) : { advice: '', ok: false };
    if (posture && phase === 'inquadra') {
      // Prima l'inquadratura, poi la posa, poi il riferimento e la fermezza.
      const inView = pushups ? ok : autoFraming(points, exercise, size) === FRAMING_OK;
      const framed = inView && !tooFrontal;
      if (inView && tooFrontal) advice = SIDE_ONLY;
      // L'inquadratura deve reggere per tutto il secondo di fermo: senza, si ricomincia.
      const pose = posture(frameTime, framed ? points : null, size);
      if (framed && pose.missing) advice = pose.missing;
      ok = ok && pose.ok && (!auto || auto.fresh(frameTime));
    }
    const text = phase === 'inquadra' ? steady(now, advice) : '';
    const reading = own ?? (isFront() ? front! : side);
    // Prima di partire "Non ti vedo" vale solo se non c'è nessuno: lo stato segue il messaggio.
    const visible =
      phase === 'serie' ? reading.visible : phase === 'conto' ? !!points : text !== 'Non ti vedo';
    state.textContent = visible ? 'Ti vedo' : 'Non ti vedo';
    state.classList.toggle('lost', !visible);
    let wrong: string | null = null;
    if (phase !== 'serie' && !automatic && exercise.id === 'flessioni') {
      wrong = mismatch(config.view, position(points, size));
    } else if (auto && exercise.id === 'ponte') {
      wrong = own!.skip === 'vista' ? SIDE_ONLY : '';
    } else if (auto && phase === 'serie') {
      wrong = auto.lost(frameTime) ? STAND_STILL : '';
    }
    if (wrong !== null) {
      // Il primo valore vuoto resta: così un avviso deve durare prima di comparire.
      const next = steadyWarning(now, wrong || ' ').trim();
      if (next && next !== warning.textContent && phase !== 'inquadra') voice.speak(next);
      warning.textContent = next;
    }
    if (phase === 'inquadra') {
      // La stessa frase non si scrive due volte.
      message.textContent = text === warning.textContent ? '' : text;
      // L'avviso si dice al posto del consiglio; non blocca la partenza.
      const spoken = announce(now, warning.textContent || text);
      if (spoken) voice.speak(spoken);
      if (posture) {
        if (ok) go(now, points!);
      } else if (gate(now, ok)) {
        phase = 'conto';
        countdownEnd = now + 5000;
        message.classList.remove('advice');
        message.textContent = 'Mettiti in posizione.';
        if (pushups) {
          choose(candidate!);
          voice.speak(notice.textContent!);
        }
        if (auto) {
          if (exercise.id === 'squat') message.textContent = 'Resta in piedi.';
          if (exercise.id === 'affondi') message.textContent = LUNGE_STEP;
        }
      }
    } else if (phase === 'serie') {
      // Un video parte subito: la vista si riconosce mentre tutti i conteggi vanno avanti.
      if (file && pushups && !chosen) {
        const position = support(points, size);
        const clear = position === 'fronte' || position === 'lato' ? position : null;
        if (videoView(frameTime, !!clear && clear === candidate)) choose(clear!);
        candidate = clear;
      }
      if (file && auto && !seen && auto.ready) seen = facing(points!, size);
      if (guided) follow(now, points);
      times.push(now);
      if (reading.visible) seenFrames++;
      // Nel plank conta solo il corpo appoggiato.
      const skip =
        reading.skip ??
        (plank && !('supported' in reading && reading.supported) ? 'postura' : undefined);
      tally.push(frameTime, { ...reading, ...(skip && { skip }) });
      if (calibration) {
        if (side.angle === null) return;
        const reps = calibration.reps;
        const over = calibration.push(frameTime, side.angle, side.hip, side.hands);
        big.textContent = String(calibration.reps);
        if (calibration.reps > reps) voice.speak(String(calibration.reps));
        if (over) finish();
        return;
      }
      if (plank) hold.push(frameTime, side.angle, side.supported);
      else {
        // In automatica il metodo "Di lato" conta in parallelo, per il confronto.
        counter.push(frameTime, side.angle, side.hip, side.hands);
        if (front) frontCounter.push(frameTime, front.angle, front.hip, front.hands);
      }
      const value = count();
      if (value <= before) return;
      // La vista mostrata nei risultati è quella della prima ripetizione.
      if (auto && !seen && points) seen = facing(points, size);
      big.textContent = String(value);
      // Il plank si annuncia ogni 5 secondi: ogni secondo coprirebbe la voce.
      if (!plank || value % 5 === 0) voice.speak(String(value));
    }
  }

  const post = (data: ToWorker, transfer: Transferable[] = []) =>
    worker?.postMessage(data, transfer);

  function loop(): void {
    if (!alive) return;
    raf = requestAnimationFrame(loop);
    const now = performance.now();
    figure?.draw(now);
    if (posture && patient && phase === 'inquadra' && cameraAt && now - cameraAt >= PATIENCE_MS) {
      patient = false;
      notice.textContent = PATIENCE_TEXT;
      voice.speak(PATIENCE_TEXT);
    }
    if (phase === 'conto') {
      const left = Math.ceil((countdownEnd - now) / 1000);
      // Chi si è spostato durante il conto: il via aspetta un riferimento di adesso.
      if (left <= 0 && auto && !auto.fresh(frameTime) && now < countdownEnd + EXTRA_MS) {
        if (message.textContent !== WAIT_STILL) {
          message.textContent = WAIT_STILL;
          voice.speak(WAIT_STILL);
        }
      } else if (left <= 0) {
        begin(now);
        voice.speak('Via');
      } else if (left !== shown) {
        shown = left;
        big.textContent = String(left);
        // Con una frase da dire, il 5 e il 4 le lasciano il posto.
        const step = auto && exercise.id === 'affondi' ? LUNGE_SAID : '';
        const wrong = warning.textContent || step;
        if (!wrong || left <= 3) voice.speak(String(left));
        else if (left === 5) voice.speak(wrong);
      }
    }
    if (phase === 'serie' && config.free && now - start >= FREE_MS) {
      finish();
      voice.speak('Fine. Prova finita.');
      return;
    }
    if (!workerReady || busy || video.readyState < 2 || video.currentTime === lastMediaTime) return;
    busy = true;
    lastMediaTime = video.currentTime;
    // Per un video vale il suo tempo: il conteggio non dipende dalla velocità del telefono.
    frameTime = file ? video.currentTime * 1000 : now;
    createImageBitmap(video).then(
      (bitmap) => (alive ? post({ type: 'frame', bitmap }, [bitmap]) : bitmap.close()),
      () => (busy = false),
    );
  }

  function onMessage({ data }: MessageEvent<FromWorker>): void {
    if (!alive) return;
    if (data.type === 'error') {
      fail(`Il rilevamento non parte. ${data.message}`);
      return;
    }
    if (data.delegate !== delegate) {
      delegate = data.delegate;
      notice.textContent = 'La GPU non funziona: uso la CPU.';
      voice.speak(notice.textContent);
    }
    if (data.type === 'ready') {
      workerReady = true;
      state.textContent = 'Non ti vedo';
      // Un video parte subito a contare: l'attesa e il conto alla rovescia ne salterebbero un pezzo.
      if (file) {
        begin(performance.now());
        video.onended = () => finish();
        void video.play().catch(() => fail('Non riesco a leggere questo video.'));
      }
      raf = requestAnimationFrame(loop);
    } else {
      busy = false;
      const serie = phase === 'serie';
      const before = count();
      onPose(data.points);
      recording.push(frameTime, data.points, serie, serie && count() > before);
    }
  }

  function startWorker(): void {
    worker = new PoseWorker();
    worker.onmessage = onMessage;
    worker.onerror = () => fail('Il rilevamento non parte.');
    post({
      type: 'init',
      wasm: new URL('wasm', document.baseURI).href,
      model: new URL(`models/pose_landmarker_${config.model}.task`, document.baseURI).href,
      delegate: config.delegate,
    });
  }

  if (file) {
    url = URL.createObjectURL(file);
    video.onerror = () => fail('Non riesco a leggere questo video.');
    video.src = url;
    startWorker();
  } else {
    void (async () => {
      try {
        if (!navigator.mediaDevices) throw new DOMException('', 'NotFoundError');
        const camera = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        // Uscito mentre il telefono chiedeva il permesso.
        if (!alive) return camera.getTracks().forEach((track) => track.stop());
        stream = camera;
        cameraAt = performance.now();
        video.srcObject = camera;
        await video.play();
        startWorker();
      } catch (error) {
        if (alive) fail(cameraError(error));
      }
    })();
  }

  return stop;
}
