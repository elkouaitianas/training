/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';

/* T-921, T-923: serie vera, con orologio vero; si osservano la voce e l'audio. */

test.beforeEach(({ browserName }, info) => {
  expect(browserName).toBe('chromium');
  test.skip(info.project.name !== 'Pixel 7', 'basta un progetto');
});

interface Log {
  /** Parole chieste alla voce. */
  words: { word: string; at: number }[];
  /** Cambi del numero grande. */
  numbers: { count: string; at: number }[];
  /** Quante volte la voce è stata zittita. */
  cancels: number;
  /** Oscillatori creati. */
  oscillators: number;
  /** Fase e frequenza di ogni nota fissa. */
  tones: { phase: string; hz: number }[];
}
type Observed = Window & { conto: Log };

/**
 * Registra ciò che arriva a Web Audio e alla voce, senza cambiare i suoni. La sintesi è simulata,
 * senza elenco di voci: `starts` la fa partire, altrimenti fallisce.
 */
function observe(page: Page, starts = false) {
  return page.addInitScript((starts) => {
    const log: Log = { words: [], numbers: [], cancels: 0, oscillators: 0, tones: [] };
    (window as unknown as Observed).conto = log;
    const create = BaseAudioContext.prototype.createOscillator;
    BaseAudioContext.prototype.createOscillator = function () {
      const oscillator = create.call(this);
      log.oscillators++;
      const set = oscillator.frequency.setValueAtTime.bind(oscillator.frequency);
      oscillator.frequency.setValueAtTime = (hz, at) => {
        log.tones.push({ phase: document.querySelector('main.run')?.className ?? '', hz });
        return set(hz, at);
      };
      return oscillator;
    };
    SpeechSynthesis.prototype.getVoices = () => [];
    SpeechSynthesis.prototype.cancel = () => void log.cancels++;
    SpeechSynthesis.prototype.speak = function (utterance) {
      log.words.push({ word: utterance.text, at: performance.now() });
      setTimeout(() => {
        if (starts) utterance.onstart?.(new Event('start') as SpeechSynthesisEvent);
        else utterance.onerror?.({ error: 'synthesis-failed' } as SpeechSynthesisErrorEvent);
      });
    };
    new MutationObserver(() => {
      const count = document.querySelector('.l-empty button.run-count')?.textContent;
      if (count && count !== log.numbers.at(-1)?.count) {
        log.numbers.push({ count, at: performance.now() });
      }
    }).observe(document, { subtree: true, childList: true, characterData: true });
  }, starts);
}

const read = (page: Page) => page.evaluate(() => (window as unknown as Observed).conto);

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** Parole del conto, senza le frasi degli altri segnali. */
const counted = (words: Log['words']) => words.filter((w) => /^(\d+|tre|due|ultima)$/.test(w.word));

async function openSettings(page: Page) {
  await page.goto('./');
  await button(page, 'Impostazioni').click();
}

/** Righe delle impostazioni salvate. */
const stored = (page: Page, put?: string) =>
  page.evaluate(
    (put) =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open('home-workout');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('settings', 'readwrite');
          const table = tx.objectStore('settings');
          if (put) table.put({ key: 'rhythm', value: put });
          const rows = table.getAll();
          tx.oncomplete = () => {
            open.result.close();
            resolve(JSON.stringify(rows.result));
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    put,
  );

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

for (const [choice, value, words] of [
  ['Ultime tre', 'last', ['tre', 'due', 'ultima']],
  ['Conta', 'count', ['4', 'tre', 'due', 'ultima']],
] as const) {
  test(`REQ-AUD-06 REQ-RUN-10: ${choice}, voce insieme al numero; in pausa si ferma`, async ({
    page,
  }) => {
    test.slow();
    await observe(page, true);
    await openSettings(page);
    await button(page, choice).click();
    // "Ultime tre" è il valore iniziale: non si salva nulla finché non si cambia.
    if (value !== 'last') await expect.poll(() => stored(page)).toContain(value);
    await startSet(page, 4);
    await expect.poll(async () => counted((await read(page)).words).length).toBe(words.length - 2);

    const before = await read(page);
    await button(page, 'Pausa').click();
    const paused = await read(page);
    expect(paused.cancels).toBeGreaterThan(before.cancels);
    await page.waitForTimeout(3000);
    expect((await read(page)).words).toHaveLength(paused.words.length);
    await button(page, 'Riprendi').click();

    await expect(page.locator('main.run-transition')).toBeVisible({ timeout: 15_000 });
    const end = await read(page);
    const spoken = counted(end.words);
    expect(spoken.map((w) => w.word)).toEqual(words);
    expect(end.numbers.map((n) => n.count)).toEqual(['4', '3', '2', '1']);
    // Ogni parola arriva al cambio del numero.
    for (const [i, number] of end.numbers.slice(-3).entries()) {
      expect(Math.abs(spoken.at(i - 3)!.at - number.at), number.count).toBeLessThan(100);
    }
  });
}

test('REQ-AUD-06 REQ-SET-01 REQ-DATA-02: un suono del ritmo già salvato diventa Ultime tre', async ({
  page,
}) => {
  test.slow();
  await observe(page, true);
  await openSettings(page);
  await stored(page, 'wave');
  await openSettings(page);
  await expect(button(page, 'Ultime tre')).toHaveAttribute('aria-pressed', 'true');

  await startSet(page, 3);
  await expect(page.locator('main.run-transition')).toBeVisible({ timeout: 15_000 });
  expect(counted((await read(page)).words).map((w) => w.word)).toEqual(['tre', 'due', 'ultima']);
});

for (const [starts, expected, title] of [
  [false, 3, 'senza voci restano i tre colpi finali'],
  [true, 0, 'con la voce che parte i colpi finali sono sostituiti'],
] as const) {
  test(`REQ-AUD-06 REQ-AUD-01: ${title}`, async ({ page }) => {
    test.slow();
    await observe(page, starts);
    await startSet(page, 3);
    await expect(page.locator('main.run-transition')).toBeVisible({ timeout: 15_000 });
    const { oscillators, tones, words } = await read(page);
    // Solo note fisse dei segnali di sempre: inizio (1320), colpi (880), fine (988 e 740).
    expect(tones).toHaveLength(oscillators);
    const inSet = tones.filter((t) => t.phase.includes('run-exercise')).map((t) => t.hz);
    expect(inSet.filter((hz) => hz === 880)).toHaveLength(expected);
    expect(inSet.filter((hz) => ![1320, 880, 988, 740].includes(hz))).toEqual([]);
    // La voce prova comunque a parlare.
    expect(counted(words).map((w) => w.word)).toEqual(['tre', 'due', 'ultima']);
  });
}
