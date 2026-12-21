/** Notifica i cambi di visibilità della pagina (REQ-RUN-14). Ritorna "unsubscribe". */
export function onVisibilityChange(
  cb: (hidden: boolean) => void,
  deps: { document?: Document } = {},
): () => void {
  const doc = deps.document ?? document;
  const handler = (): void => cb(doc.visibilityState === 'hidden');
  doc.addEventListener('visibilitychange', handler);
  return () => doc.removeEventListener('visibilitychange', handler);
}
