/// <reference lib="dom" />
// Come `tools/coach-lab/worker.ts`, ma i tre file arrivano come Blob: niente rete.
import { PoseLandmarker } from '@mediapipe/tasks-vision';
import type { CoachData } from '../../../src/platform/coach';

self.onmessage = async ({ data }: MessageEvent<CoachData>) => {
  try {
    const wasmLoaderPath = URL.createObjectURL(data.loader);
    const wasmBinaryPath = URL.createObjectURL(data.wasm);
    // Il pacchetto usa `ModuleFactory` se c'è già: il caricatore è un modulo.
    const loader = (await import(/* @vite-ignore */ wasmLoaderPath)) as { default: unknown };
    (self as unknown as { ModuleFactory: unknown }).ModuleFactory = loader.default;
    const landmarker = await PoseLandmarker.createFromOptions(
      { wasmLoaderPath, wasmBinaryPath },
      {
        baseOptions: {
          modelAssetBuffer: new Uint8Array(await data.model.arrayBuffer()),
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
      },
    );
    const frame = new OffscreenCanvas(256, 256);
    frame.getContext('2d')!.fillRect(0, 0, 256, 256);
    self.postMessage({
      poses: landmarker.detectForVideo(frame, performance.now()).landmarks.length,
    });
    landmarker.close();
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
