// @vitest-environment node
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { COACH_FILES } from './files';
import { coachStore, COACH_FILES as exported } from './index';

describe('file del Coach (REQ-DATA-01)', () => {
  it.each([COACH_FILES.loader, COACH_FILES.wasm])(
    '$path è quello del pacchetto installato',
    (file) => {
      const data = readFileSync(`node_modules/@mediapipe/tasks-vision/wasm/${file.path}`);
      expect(data.length).toBe(file.bytes);
      expect(createHash('sha256').update(data).digest('hex')).toBe(file.sha256);
    },
  );

  it('il modello è lo stesso della pagina di prova', () => {
    const lab = readFileSync('tools/coach-lab/vite.config.ts', 'utf8');
    expect(lab).toContain(`full: '${COACH_FILES.model.sha256}'`);
  });

  it('il modulo esporta un solo magazzino, con il totale dei tre file', () => {
    expect(exported).toBe(COACH_FILES);
    expect(coachStore.total).toBe(20873921);
  });
});
