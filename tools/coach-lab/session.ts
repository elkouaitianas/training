// Una serie: fotocamera o video, rilevamento, inquadratura, conteggio. Qui c'è il DOM.
import { createVoice } from '../../src/feedback/voice';
import { onVisibilityChange } from '../../src/platform/visibility';
import { createWakeLock } from '../../src/platform/wakeLock';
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
import {
  framing,
  FRAMING_OK,
  isPlausible,
  measure,
  mismatch,
  position,
  type Exercise,
  type Frame,
  type Thresholds,
  type View,
} from './pose';
import type { FromWorker, ToWorker } from './protocol';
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
}

export interface Outcome extends Stats {
  counted: number;
  delegate: 'CPU' | 'GPU';
  restarts: number;
  reasons: Reasons;
  /** Taratura riuscita: le soglie da salvare. */
  thresholds: Thresholds | null;
}

/** `null`: annullata prima di iniziare a contare. */
type Done = (outcome: Outcome | null) => void;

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

  const video = h('video', { muted: true, playsInline: true });
  const canvas = h('canvas', {});
  const view = h('div', { className: file ? 'view' : 'view mirror' }, video, canvas);
  const state = h('p', { className: 'state', role: 'status' }, 'Preparo il rilevamento…');
  const big = h('p', { className: 'big' });
  const message = h('p', { className: 'message advice' });
  const warning = h('p', { className: 'warning', role: 'alert' });
  const notice = h('p', { className: 'notice' });
  const end = h('button', { className: 'primary', onclick: () => finish() }, 'Annulla');
  root.replaceChildren(
    h('section', { className: 'stage' }, view, state, big, warning, message, notice, end),
  );

  let alive = true;
  let stream: MediaStream | null = null;
  let worker: Worker | null = null;
  let url = '';
  let raf = 0;
  let ready = false;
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
  const calibration = config.calibration ? createCalibration(exercise.rest) : null;
  const watchdog = createWatchdog();
  let countdownEnd = 0;
  let shown = 0;
  let restarts = 0;
  let start = 0;
  let visible = 0;
  const times: number[] = [];
  const counter = createCounter(exercise.rest, config.thresholds);
  const hold = createHold(config.thresholds.hi);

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

  function finish(): void {
    if (!alive) return;
    stop();
    if (phase !== 'serie') return done(null);
    done({
      counted: plank ? hold.seconds : counter.count,
      delegate,
      restarts,
      reasons: tally.result(config.thresholds),
      thresholds: calibration?.thresholds ?? null,
      ...stats(start, performance.now(), times, visible),
    });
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
    end.textContent = 'Termina';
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

  function onPose(points: Frame): void {
    const size = { w: video.videoWidth, h: video.videoHeight };
    const now = performance.now();
    draw(points);
    const reading = measure(points, exercise, size);

    if (watchdog(now, !!points && !isPlausible(points, exercise, size))) {
      restarts++;
      post({ type: 'restart' });
      notice.textContent = `Rilevamento riavviato (${restarts}).`;
    }
    const advice = framing(points, exercise, size);
    const text = phase === 'inquadra' ? steady(now, advice) : '';
    // Prima di partire "Non ti vedo" vale solo se non c'è nessuno: lo stato segue il messaggio.
    const seen =
      phase === 'serie' ? reading.visible : phase === 'conto' ? !!points : text !== 'Non ti vedo';
    state.textContent = seen ? 'Ti vedo' : 'Non ti vedo';
    state.classList.toggle('lost', !seen);
    if (phase !== 'serie' && exercise.id === 'flessioni') {
      // Il primo valore vuoto resta: così un avviso deve durare prima di comparire.
      const wrong = steadyWarning(now, mismatch(config.view, position(points, size)) || ' ');
      const next = wrong.trim();
      if (next && next !== warning.textContent && phase === 'conto') voice.speak(next);
      warning.textContent = next;
    }
    if (phase === 'inquadra') {
      message.textContent = text;
      // L'avviso si dice al posto del consiglio; non blocca la partenza.
      const spoken = announce(now, warning.textContent || text);
      if (spoken) voice.speak(spoken);
      if (gate(now, advice === FRAMING_OK)) {
        phase = 'conto';
        countdownEnd = now + 5000;
        message.classList.remove('advice');
        message.textContent = 'Mettiti in posizione.';
      }
    } else if (phase === 'serie') {
      times.push(now);
      if (reading.visible) visible++;
      // Nel plank conta solo il corpo appoggiato.
      const skip = reading.skip ?? (plank && !reading.supported ? 'postura' : undefined);
      tally.push(frameTime, { ...reading, ...(skip && { skip }) });
      if (calibration) {
        if (reading.angle === null) return;
        const before = calibration.reps;
        const over = calibration.push(frameTime, reading.angle, reading.hip, reading.hands);
        big.textContent = String(calibration.reps);
        if (calibration.reps > before) voice.speak(String(calibration.reps));
        if (over) finish();
        return;
      }
      const counted = plank
        ? hold.push(frameTime, reading.angle, reading.supported)
        : counter.push(frameTime, reading.angle, reading.hip, reading.hands);
      if (!counted) return;
      const value = plank ? hold.seconds : counter.count;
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
    if (phase === 'conto') {
      const left = Math.ceil((countdownEnd - now) / 1000);
      if (left <= 0) {
        begin(now);
        voice.speak('Via');
      } else if (left !== shown) {
        shown = left;
        big.textContent = String(left);
        // Con l'avviso, il 5 e il 4 lasciano il posto alla frase.
        const wrong = warning.textContent;
        if (!wrong || left <= 3) voice.speak(String(left));
        else if (left === 5) voice.speak(wrong);
      }
    }
    if (!ready || busy || video.readyState < 2 || video.currentTime === lastMediaTime) return;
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
      ready = true;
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
      onPose(data.points);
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
