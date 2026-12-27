// File del Coach (T-932): serviti dallo stesso sito in `coach/`, fuori dal precache.
// Modulo puro: lo legge anche la build (`scripts/coach-assets.ts`), che controlla gli SHA-256.

export interface CoachFile {
  path: string;
  bytes: number;
  sha256: string;
  type: string;
}

/** Runtime WASM di `@mediapipe/tasks-vision` 0.10.35 (versione a modulo) e modello full v1. */
export const COACH_FILES = {
  loader: {
    path: 'vision_wasm_module_internal.js',
    bytes: 322082,
    sha256: '1f1d6215324a1fe62f6742d49a3db911170987ca18ad8c1b75f1a1c82acf2b44',
    type: 'text/javascript',
  },
  wasm: {
    path: 'vision_wasm_module_internal.wasm',
    bytes: 11153641,
    sha256: '617b8e0248dbd27e9d7ece4218004eae4cefb499196d1bb4fa0e3fef21708756',
    type: 'application/wasm',
  },
  model: {
    path: 'pose_landmarker_full.task',
    bytes: 9398198,
    sha256: '5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1',
    type: 'application/octet-stream',
  },
} satisfies Record<string, CoachFile>;
