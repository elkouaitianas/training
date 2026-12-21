import { VIBRATION_MS, type VibrationId } from './cues';

export interface Haptics {
  vibrate(id: VibrationId): void;
}

export function createHaptics(deps: { navigator?: Navigator } = {}): Haptics {
  const nav = deps.navigator ?? (typeof navigator !== 'undefined' ? navigator : undefined);
  return {
    vibrate(id) {
      if (!nav || typeof nav.vibrate !== 'function') return;
      try {
        nav.vibrate(VIBRATION_MS[id]);
      } catch {
        // ignorato
      }
    },
  };
}
