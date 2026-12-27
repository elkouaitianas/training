// La fotocamera frontale del Coach (T-935). Nessuna immagine è salvata o inviata (REQ-COA-06).

export type CameraErrorKind = 'denied' | 'missing' | 'busy' | 'other';

export function cameraErrorKind(error: unknown): CameraErrorKind {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'missing';
  return name === 'NotReadableError' || name === 'AbortError' ? 'busy' : 'other';
}

export async function openCamera(
  media: MediaDevices | undefined = navigator.mediaDevices,
): Promise<MediaStream> {
  if (!media) throw new DOMException('', 'NotFoundError');
  return media.getUserMedia({
    audio: false,
    video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
  });
}
