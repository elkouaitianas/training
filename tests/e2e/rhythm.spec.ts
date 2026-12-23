/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';

/* T-921: serie vera, con orologio vero e un AudioContext osservato. */

test.beforeEach(({ browserName }, info) => {
  expect(browserName).toBe('chromium');
  test.skip(info.project.name !== 'Pixel 7', 'basta un progetto');
});

interface Log {
  /** Note programmate: inizio e durata della curva, fine prevista, sull'orologio audio. */
  notes: { at: number; duration: number; stop: number }[];
  words: { word: string; at: number }[];
  /** Cambi del numero grande. */
  numbers: { count: string; at: number }[];
  now: () => number;
  /** Fase in cui suona ogni colpo 3-2-1 (880 Hz). */
  ticks: string[];
}
type Observed = Window & { ritmo: Log };

/**
 * Registra ciò che arriva a Web Audio e alla voce, senza cambiare i suoni. La sintesi è simulata,
 * senza elenco di voci: `starts` la fa partire, altrimenti fallisce.
 */
function observe(page: Page, starts = false) {
  return page.addInitScript((starts) => {
    let context: BaseAudioContext | null = null;
    const now = () => context?.currentTime ?? 0;
    const log: Log = { notes: [], words: [], numbers: [], ticks: [], now };
    (window as unknown as Observed).ritmo = log;
    const create = BaseAudioContext.prototype.createOscillator;
    BaseAudioContext.prototype.createOscillator = function () {
      const oscillator = create.call(this);
      context = oscillator.context;
      const note = { at: 0, duration: 0, stop: Infinity };
      const curve = oscillator.frequency.setValueCurveAtTime.bind(oscillator.frequency);
      // Solo Onda programma curve: nota e armonica. I segnali di oggi non ne usano.
      oscillator.frequency.setValueCurveAtTime = (values, at, duration) => {
        Object.assign(note, { at, duration });
        log.notes.push(note);
        return curve(values, at, duration);
      };
      const set = oscillator.frequency.setValueAtTime.bind(oscillator.frequency);
      oscillator.frequency.setValueAtTime = (value, at) => {
        if (value === 880) log.ticks.push(document.querySelector('main.run')?.className ?? '');
        return set(value, at);
      };
      const stop = oscillator.stop.bind(oscillator);
      oscillator.stop = (at = 0) => {
        note.stop = Math.min(note.stop, at);
        stop(at);
      };
      return oscillator;
    };
    SpeechSynthesis.prototype.getVoices = () => [];
    SpeechSynthesis.prototype.speak = function (utterance) {
      log.words.push({ word: utterance.text, at: log.now() });
      setTimeout(() => {
        if (starts) utterance.onstart?.(new Event('start') as SpeechSynthesisEvent);
        else utterance.onerror?.({ error: 'synthesis-failed' } as SpeechSynthesisErrorEvent);
      });
    };
    new MutationObserver(() => {
      const count = document.querySelector('.l-empty button.run-count')?.textContent;
      if (count && count !== log.numbers.at(-1)?.count) log.numbers.push({ count, at: log.now() });
    }).observe(document, { subtree: true, childList: true, characterData: true });
  }, starts);
}

const read = (page: Page) =>
  page.evaluate(() => {
    const { notes, words, numbers, ticks, now } = (window as unknown as Observed).ritmo;
    return { notes, words, numbers, ticks, now: now() };
  });

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** La prima serie di "Corpo intero rapido", a ripetizioni. */
async function startSet(page: Page, reps: number) {
  await page.goto('./');
  await button(page, 'Tutti gli allenamenti').click();
  await page.locator('.all-row', { hasText: 'Corpo intero rapido' }).click();
  await page.locator('.pre-head').first().click();
  const amount = page.getByRole('group', { name: 'Volte', exact: true }).locator('output');
  for (let n = 10; n > reps; n--) await button(page, 'Volte: meno').click();
  await expect(amount).toHaveText(String(reps));
  await button(page, 'Inizia').click();
  await page.waitForTimeout(600);
  await button(page, 'Salta preparazione').click();
}

/** Inizio di ogni ripetizione secondo il suono: la curva finisce 10 ms prima della successiva. */
const repStarts = (notes: Log['notes'], seconds: number) =>
  notes.map((note) => ({ at: note.at, start: note.at + note.duration + 0.01 - seconds }));

test('REQ-AUD-06 REQ-ANI-04 REQ-RUN-10: suono, numero e voce insieme; silenzio in pausa e alla fine', async ({
  page,
}) => {
  test.slow();
  await observe(page);
  await startSet(page, 4);
  await expect.poll(async () => (await read(page)).notes.length).toBeGreaterThan(0);
  const seconds = (await read(page)).notes[0]!.duration + 0.01;
  expect(seconds).toBeGreaterThan(1.5);

  // Molte pause, in punti diversi della ripetizione.
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(730);
    await button(page, 'Pausa').click();
    const paused = await read(page);
    for (const note of paused.notes) expect(note.stop - paused.now).toBeLessThanOrEqual(0.1);
    await page.waitForTimeout(500);
    expect((await read(page)).notes).toHaveLength(paused.notes.length);
    await button(page, 'Riprendi').click();
  }

  // La serie finisce da sola: transizione.
  await expect(page.locator('main.run-transition')).toBeVisible({ timeout: 15_000 });
  const end = await read(page);
  expect(end.numbers.map((n) => n.count)).toEqual(['4', '3', '2', '1']);
  expect(end.words.map((w) => w.word).filter((w) => ['tre', 'due', 'ultima'].includes(w))).toEqual([
    'tre',
    'due',
    'ultima',
  ]);

  // Scarto tra suono e figura (stesso tempo del numero) sotto 100 ms, a ogni cambio.
  const starts = repStarts(end.notes, seconds);
  const spoken = end.words.filter((w) => ['tre', 'due', 'ultima'].includes(w.word));
  for (const [index, number] of end.numbers.entries()) {
    if (index === 0) continue;
    const nearest = Math.min(...starts.map((note) => Math.abs(note.start - number.at)));
    expect(nearest, `suono al numero ${number.count}`).toBeLessThan(0.1);
    expect(Math.abs(spoken[index - 1]!.at - number.at), 'voce e numero').toBeLessThan(0.1);
  }

  await page.waitForTimeout(700);
  const after = await read(page);
  expect(after.notes).toHaveLength(end.notes.length);
  for (const note of after.notes) expect(note.stop).toBeLessThanOrEqual(after.now);
});

test('REQ-AUD-06: toccare per chiudere la serie e terminare spengono il suono entro 100 ms', async ({
  page,
}) => {
  await observe(page);
  await startSet(page, 10);
  await expect.poll(async () => (await read(page)).notes.length).toBeGreaterThan(0);
  await page.waitForTimeout(400);
  await page.locator('main.run').click({ position: { x: 20, y: 200 } });
  await expect(page.locator('main.run-transition')).toBeVisible();
  const closed = await read(page);
  for (const note of closed.notes) expect(note.stop - closed.now).toBeLessThanOrEqual(0.1);
});

for (const [starts, expected, title] of [
  [false, 3, 'senza voci Onda conserva i tre colpi finali'],
  [true, 0, 'con la voce che parte i colpi finali sono sostituiti'],
] as const) {
  test(`REQ-AUD-06 REQ-AUD-01: ${title}`, async ({ page }) => {
    test.slow();
    await observe(page, starts);
    await startSet(page, 3);
    await expect(page.locator('main.run-transition')).toBeVisible({ timeout: 15_000 });
    const { ticks, words } = await read(page);
    expect(ticks.filter((phase) => phase.includes('run-exercise'))).toHaveLength(expected);
    // La voce prova comunque a parlare.
    expect(words.map((w) => w.word)).toEqual(expect.arrayContaining(['tre', 'due', 'ultima']));
  });
}
