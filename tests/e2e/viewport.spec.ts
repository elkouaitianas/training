/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';
import { workoutsAt } from '../../src/content';
import { EXERCISES } from '../../src/content/exercises';
import { checkScreen } from './screen';

/* App vera, catalogo vero, ai tre livelli, sulle dimensioni di TEST_STRATEGY §4. Le dimensioni
 * fisse girano su un progetto; i due Pixel 7 usano la propria (verticale e orizzontale). */

const SIZES = [
  [360, 640],
  [640, 360],
  [800, 1280],
  [1920, 1080],
] as const;

const LEVELS = [
  ['principiante', 'Principiante'],
  ['intermedio', 'Intermedio'],
  ['avanzato', 'Avanzato'],
] as const;

type LevelId = (typeof LEVELS)[number][0];

/** L'esercizio con il nome più lungo del livello, l'allenamento che lo contiene e uno di riserva. */
function longestAt(level: LevelId) {
  const workouts = workoutsAt(level);
  const nameOf = (id: string) => EXERCISES.find((e) => e.id === id)!.name;
  const steps = workouts.flatMap((workout) =>
    workout.blocks.flatMap((block) =>
      block.steps.map((step) => ({ workout, step, name: nameOf(step.exerciseId) })),
    ),
  );
  const longest = [...steps].sort((a, b) => b.name.length - a.name.length)[0]!;
  const kinds = new Set(longest.workout.blocks.flatMap((b) => b.steps.map((s) => s.kind)));
  const other = steps.find((s) => !kinds.has(s.step.kind))?.workout;
  return {
    name: longest.name,
    workouts: other ? [longest.workout, other] : [longest.workout],
    longestWorkout: [...workouts].sort((a, b) => b.name.length - a.name.length)[0]!,
  };
}

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true });

/** Passa la protezione dai doppi tocchi (500 ms). */
const settle = (page: Page) => page.clock.runFor(600);

async function tap(page: Page, name: string) {
  await button(page, name).click();
  await settle(page);
}

/** Le fasi da vedere in ogni allenamento percorso. */
const PHASES = ['countdown', 'reps', 'time', 'transition', 'rest'];

/** Percorre l'allenamento con "Salta" finché ha visto `need`; controlla ogni fase la prima volta. */
async function walk(page: Page, size: string, longest: string, seen: Set<string>, need: string[]) {
  const run = page.locator('main.run');
  await expect(run).toBeVisible();
  // Il conto iniziale occupa tutta la schermata (REQ-PRE-04).
  const { width, height } = page.viewportSize()!;
  expect(await run.boundingBox()).toEqual({ x: 0, y: 0, width, height });
  for (let i = 0; i < 80; i++) {
    const phase = await run.evaluate((el) => {
      const kind = el.className.replace('run run-', '');
      if (kind !== 'exercise') return kind;
      return el.querySelector('button.run-count') ? 'reps' : 'time';
    });
    const name = await page.locator('.l-empty .run-name').textContent();
    const key = name === longest ? `${phase} nome lungo` : phase;
    if (!seen.has(key)) {
      seen.add(key);
      seen.add(phase);
      await checkScreen(page, `${key} ${size}`);
    }
    if (need.every((wanted) => [...seen].some((k) => k.endsWith(wanted)))) return;
    await settle(page);
    await page.getByRole('button', { name: /^Salta/ }).click();
  }
  throw new Error(`Fasi non viste: ${need.join(', ')}`);
}

async function screens(page: Page, level: LevelId, levelName: string) {
  const { width, height } = page.viewportSize()!;
  const size = `${levelName} ${width}x${height}`;
  const { name, workouts, longestWorkout } = longestAt(level);
  // Figura ferma: le misure non dipendono dal fotogramma.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
  await page.goto('./');
  await page.clock.pauseAt(new Date('2026-03-01T09:00:10Z'));

  await tap(page, 'Impostazioni');
  await button(page, levelName).click();
  await expect(button(page, levelName)).toHaveAttribute('aria-pressed', 'true');
  await checkScreen(page, `impostazioni ${size}`);
  await tap(page, 'Indietro');

  await checkScreen(page, `home ${size}`);
  await tap(page, 'Storico');
  await expect(page.getByText(/Nessun allenamento nello storico/)).toBeVisible();
  await checkScreen(page, `storico vuoto ${size}`);
  await tap(page, 'Indietro');

  await tap(page, 'Tutti gli allenamenti');
  await expect(page.locator('.all-row')).toHaveCount(13);
  await checkScreen(page, `elenco ${size}`);
  await page.locator('.all-row', { hasText: longestWorkout.name }).click();
  await settle(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(longestWorkout.name);
  await checkScreen(page, `dettagli, titolo lungo ${size}`);
  await tap(page, 'Indietro');

  const seen = new Set<string>();
  for (const [index, workout] of workouts.entries()) {
    await page.locator('.all-row', { hasText: workout.name }).click();
    await settle(page);
    if (index === 0) {
      await page.locator('.pre-head', { hasText: name }).first().click();
      // Con la riga aperta: varianti, quantità, istruzioni.
      await expect(page.locator('.pre-body')).toBeVisible();
      await checkScreen(page, `dettagli aperti ${size}`);
    }
    await tap(page, 'Inizia');
    const kinds = workout.blocks.flatMap((block) => block.steps.map((step) => step.kind));
    await walk(page, size, name, seen, [
      'countdown',
      'transition',
      'rest',
      ...new Set(kinds),
      ...(index === 0 ? ['nome lungo'] : []),
    ]);

    // Oltre il minuto, la voce è nello storico (REQ-HIST-01).
    await page.clock.runFor(61_000);
    await tap(page, 'Pausa');
    await checkScreen(page, `pausa ${size}`);
    await tap(page, 'Termina allenamento');
    await checkScreen(page, `conferma ${size}`);
    await tap(page, 'Sì, termina');
    await expect(page.locator('.summary-state')).toHaveText('Interrotto');
    await expect(page.locator('.summary-week')).toBeVisible();
    await checkScreen(page, `riepilogo ${size}`);
    await tap(page, 'Fine');
    if (index < workouts.length - 1) await tap(page, 'Tutti gli allenamenti');
  }
  expect([...seen]).toEqual(expect.arrayContaining(PHASES));
  expect([...seen].filter((key) => key.endsWith('lungo'))).not.toEqual([]);

  await tap(page, 'Storico');
  await expect(page.getByRole('listitem')).toHaveCount(workouts.length);
  await checkScreen(page, `storico ${size}`);
}

const TITLE = 'REQ-RUN-13 / REQ-NFR-05 / REQ-PRE-04: tutte le schermate';

for (const [level, levelName] of LEVELS) {
  test(`${TITLE}, ${levelName}, Pixel 7`, async ({ page }, info) => {
    test.skip(!info.project.name.startsWith('Pixel 7'), 'dimensione del progetto Pixel 7');
    test.slow();
    await screens(page, level, levelName);
  });

  for (const [width, height] of SIZES) {
    test(`${TITLE}, ${levelName}, ${width}x${height}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'Desktop Chrome', 'dimensioni impostate dal test');
      test.slow();
      await page.setViewportSize({ width, height });
      await screens(page, level, levelName);
    });
  }
}
