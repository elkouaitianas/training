// Rilevamento della posa fuori dal thread principale. Il worker nasce da un blob: eredita così
// la CSP della pagina (`connect-src 'self'`).
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import type { FromWorker, ToWorker } from './protocol';

type Delegate = 'CPU' | 'GPU';

let landmarker: PoseLandmarker;
let fileset: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;
let model: Uint8Array;
let delegate: Delegate;
let last = 0;

const send = (message: FromWorker) => self.postMessage(message);

async function create(wanted: Delegate): Promise<void> {
  // Il pacchetto azzera `ModuleFactory` dopo ogni uso: per il ripiego va rimessa.
  const loader = (await import(/* @vite-ignore */ fileset.wasmLoaderPath)) as { default: unknown };
  (self as unknown as { ModuleFactory: unknown }).ModuleFactory = loader.default;
  landmarker = await PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetBuffer: model.slice(), delegate: wanted },
    ...(wanted === 'GPU' && { canvas: new OffscreenCanvas(1, 1) }),
    runningMode: 'VIDEO',
    numPoses: 1,
  });
  delegate = wanted;
}

async function init(message: Extract<ToWorker, { type: 'init' }>): Promise<void> {
  fileset = await FilesetResolver.forVisionTasks(message.wasm, true);
  const response = await fetch(message.model);
  if (!response.ok) throw new Error(`Modello non scaricato (${response.status})`);
  model = new Uint8Array(await response.arrayBuffer());
  try {
    await create(message.delegate);
  } catch (error) {
    if (message.delegate !== 'GPU') throw error;
    await create('CPU');
  }
}

async function detect(bitmap: ImageBitmap): Promise<void> {
  // La modalità VIDEO vuole istanti sempre crescenti.
  last = Math.max(last + 1, performance.now());
  try {
    const result = landmarker.detectForVideo(bitmap, last);
    const points = result.landmarks[0];
    send({
      type: 'pose',
      delegate,
      points: points ? points.map((p) => ({ x: p.x, y: p.y, v: p.visibility ?? 0 })) : null,
    });
  } catch (error) {
    if (delegate !== 'GPU') throw error;
    await create('CPU');
    send({ type: 'pose', delegate, points: null });
  } finally {
    bitmap.close();
  }
}

/** Cambiare modalità ricostruisce il grafo: l'inseguimento riparte da zero. */
async function restart(): Promise<void> {
  await landmarker.setOptions({ runningMode: 'IMAGE' });
  await landmarker.setOptions({ runningMode: 'VIDEO' });
}

// Un messaggio alla volta, nell'ordine di arrivo.
let queue = Promise.resolve();
self.onmessage = ({ data }: MessageEvent<ToWorker>) => {
  queue = queue
    .then(async () => {
      if (data.type === 'frame') return detect(data.bitmap);
      if (data.type === 'restart') return restart();
      await init(data);
      send({ type: 'ready', delegate });
    })
    .catch((error: unknown) => send({ type: 'error', message: String(error) }));
};
