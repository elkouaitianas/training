// Rilevamento della posa fuori dal thread principale. Il worker nasce da un blob: eredita così
// la CSP della pagina (`connect-src 'self'`).
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { createDetector } from './detector';
import type { FromWorker, ToWorker } from './protocol';

let fileset: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;
let model: Uint8Array;
let last = 0;

const send = (message: FromWorker) => self.postMessage(message);

const detector = createDetector(async (delegate) => {
  // Il pacchetto azzera `ModuleFactory` dopo ogni uso: per il ripiego va rimessa.
  const loader = (await import(/* @vite-ignore */ fileset.wasmLoaderPath)) as { default: unknown };
  (self as unknown as { ModuleFactory: unknown }).ModuleFactory = loader.default;
  const canvas = delegate === 'GPU' ? new OffscreenCanvas(1, 1) : null;
  const landmarker = await PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetBuffer: model.slice(), delegate },
    ...(canvas && { canvas }),
    runningMode: 'VIDEO',
    numPoses: 1,
  });
  // Lo stesso contesto che usa MediaPipe: esiste già, qui lo si ritrova.
  const gl = canvas?.getContext('webgl2') ?? canvas?.getContext('webgl');
  return Object.assign(landmarker, { lost: () => !!gl?.isContextLost() });
});

async function init(message: Extract<ToWorker, { type: 'init' }>): Promise<void> {
  if ('files' in message) {
    const { loader, wasm } = message.files;
    // Restano aperti finché il worker vive: il ripiego sulla CPU li rilegge.
    fileset = {
      wasmLoaderPath: URL.createObjectURL(loader),
      wasmBinaryPath: URL.createObjectURL(wasm),
    };
    model = new Uint8Array(await message.files.model.arrayBuffer());
  } else {
    fileset = await FilesetResolver.forVisionTasks(message.wasm, true);
    const response = await fetch(message.model);
    if (!response.ok) throw new Error(`Modello non scaricato (${response.status})`);
    model = new Uint8Array(await response.arrayBuffer());
  }
  await detector.start(message.delegate);
}

async function detect(bitmap: ImageBitmap): Promise<void> {
  // La modalità VIDEO vuole istanti sempre crescenti.
  last = Math.max(last + 1, performance.now());
  try {
    const result = await detector.run((landmarker) => landmarker.detectForVideo(bitmap, last));
    const points = result?.landmarks[0];
    send({
      type: 'pose',
      delegate: detector.delegate,
      points: points ? points.map((p) => ({ x: p.x, y: p.y, v: p.visibility ?? 0 })) : null,
    });
  } finally {
    bitmap.close();
  }
}

/** Cambiare modalità ricostruisce il grafo: l'inseguimento riparte da zero. */
async function restart(): Promise<void> {
  await detector.run(async (landmarker) => {
    await landmarker.setOptions({ runningMode: 'IMAGE' });
    await landmarker.setOptions({ runningMode: 'VIDEO' });
  });
}

// Un messaggio alla volta, nell'ordine di arrivo.
let queue = Promise.resolve();
self.onmessage = ({ data }: MessageEvent<ToWorker>) => {
  queue = queue
    .then(async () => {
      if (data.type === 'frame') return detect(data.bitmap);
      if (data.type === 'restart') return restart();
      await init(data);
      send({ type: 'ready', delegate: detector.delegate });
    })
    .catch((error: unknown) => send({ type: 'error', message: String(error) }));
};
