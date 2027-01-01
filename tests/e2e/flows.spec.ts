/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';
import { workoutsAt } from '../../src/content';

/* Parti dei criteri di accettazione scoperte dagli altri file (matrice in docs/reports/T-802.md). */

// Il comportamento non dipende dalle dimensioni: basta il progetto del telefono.
test.beforeEach(({ browserName }, info) => {
  expect(browserName).toBe('chromium');
  test.skip(info.project.name !== 'Pixel 7', 'basta un progetto');
});

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true });
const ui = (page: Page, selector: string) => page.locator(`.l-empty ${selector}`);
const duration = (page: Page) => page.getByTestId('duration');
const rows = (page: Page) => page.locator('.pre-head');
const stepper = (page: Page, label: string) =>
  page.getByRole('group', { name: label, exact: true }).locator('output');

/** Orologio fermo e app vera sulla Home. */
async function home(page: Page) {
  await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
  await page.goto('./');
  await ui(page, '.home-start').waitFor();
  await page.clock.pauseAt(new Date('2026-03-01T09:00:10Z'));
}

/** Passa la protezione dai doppi tocchi (500 ms). */
const settle = (page: Page) => page.clock.runFor(600);

async function tap(page: Page, name: string | RegExp) {
  await button(page, name).click();
  await settle(page);
}

async function open(page: Page, workout: string) {
  await tap(page, 'Tutti gli allenamenti');
  await page.locator('.all-row', { hasText: workout }).click();
  await settle(page);
  // Le righe di giri e riposo stanno nel pannello (D-101).
  await page.locator('.pre-rounds').click();
  await expect(duration(page)).toBeVisible();
}

async function end(page: Page) {
  await tap(page, 'Pausa');
  await tap(page, 'Termina allenamento');
  await tap(page, 'Sì, termina');
  await tap(page, 'Fine');
}

test('REQ-PRE-03: ripetizioni, secondi, giri e riposi valgono in questa sessione; l’originale resta', async ({
  page,
}) => {
  await home(page);
  await open(page, 'Corpo intero rapido');
  await expect(duration(page)).toHaveText('10:40');
  const labels = ['Giri', 'Riposo tra giri, secondi', 'Riposo tra esercizi, secondi'];
  const original = await Promise.all(labels.map((label) => stepper(page, label).textContent()));
  expect(original).toEqual(['4', '30', '0']);

  let last = '10:40';
  const change = async (name: string) => {
    await button(page, name).click();
    await expect(duration(page), name).not.toHaveText(last);
    last = (await duration(page).textContent())!;
  };
  await change('Giri: meno');
  await change('Riposo tra giri, secondi: meno');
  // Un riposo di 5 s è la sola transizione (D-035): la durata cambia al secondo passo.
  await button(page, 'Riposo tra esercizi, secondi: più').click();
  await change('Riposo tra esercizi, secondi: più');
  await rows(page).first().click();
  await expect(stepper(page, 'Volte')).toHaveText('10');
  await change('Volte: più');
  await expect(rows(page).first()).toContainText('11 volte');
  await rows(page).nth(3).click();
  await expect(stepper(page, 'Secondi')).toHaveText('25');
  await change('Secondi: più');
  await expect(rows(page).nth(3)).toContainText('30 s');

  // La sessione usa i valori cambiati.
  await tap(page, 'Inizia');
  await page.clock.runFor(10_000);
  await expect(ui(page, '.run-count')).toHaveText('11');
  await expect(ui(page, '.run-meta')).toContainText('Giro 1 di 3');
  await end(page);

  await open(page, 'Corpo intero rapido');
  await expect(duration(page)).toHaveText('10:40');
  await expect(rows(page).first()).toContainText('10 volte');
  await expect(rows(page).nth(3)).toContainText('25 s');
  for (const [i, label] of labels.entries()) {
    await expect(stepper(page, label)).toHaveText(original[i]!);
  }
});

for (const [rest, expected] of [
  [0, ['transition']],
  [5, ['transition']],
  [10, ['rest', 'transition']],
] as const) {
  test(`REQ-RUN-07: riposo tra giri di ${rest} s, fasi prima del secondo giro`, async ({
    page,
  }) => {
    await home(page);
    await open(page, 'Corpo intero rapido');
    for (let i = 30; i > rest; i -= 5) await button(page, 'Riposo tra giri, secondi: meno').click();
    await expect(stepper(page, 'Riposo tra giri, secondi')).toHaveText(String(rest));
    await tap(page, 'Inizia');
    // Primo giro: si salta fino all'ultimo dei 5 esercizi.
    const run = page.locator('main.run');
    await tap(page, 'Salta preparazione');
    for (let i = 0; i < 4; i++) {
      await tap(page, 'Salta esercizio');
      await expect(run).toHaveClass('run run-transition');
      await tap(page, 'Salta esercizio');
    }
    await expect(ui(page, '.run-meta')).toContainText('Giro 1 di 4');
    await tap(page, 'Salta esercizio');
    // Da qui il tempo scorre: si annotano le fasi fino all'esercizio.
    const phases: string[] = [];
    for (let i = 0; i < 40; i++) {
      const phase = (await run.getAttribute('class'))!.replace('run run-', '');
      if (phase === 'exercise') break;
      if (phases.at(-1) !== phase) phases.push(phase);
      await page.clock.runFor(500);
    }
    expect(phases).toEqual([...expected]);
    await expect(ui(page, '.run-meta')).toContainText('Giro 2 di 4');
  });
}

/* Pagina di prova `session`: avvio 3 s, flessioni (10 rip.) e squat (20 s) per 2 giri. */
const PHASES = [
  // fase, come ci si arriva, numero iniziale, riga in pausa, dopo "Salta" dalla pausa
  ['conto iniziale', 0, '3', 'Prossimo: Flessioni, giro 1 di 2', 'Flessioni, giro 1 di 2'],
  ['transizione', 2, '5', 'Prossimo: Squat, giro 1 di 2', 'Squat, giro 1 di 2'],
  ['riposo', 4, '15', 'Prossimo: Flessioni, giro 2 di 2', 'Prossimo: Flessioni, giro 2 di 2'],
] as const;

for (const [phase, skips, first, meta, skipped] of PHASES) {
  test(`REQ-RUN-09 / REQ-RUN-14: ${phase}: residuo, Ricomincia, Salta e Termina dalla pausa`, async ({
    page,
  }) => {
    await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
    await page.goto('./?fixture=session');
    await page.clock.pauseAt(new Date('2026-03-01T09:00:10Z'));
    await page.getByRole('button', { name: 'Inizia' }).click();
    const count = ui(page, '.run-count');
    await expect(count).toHaveText('3');
    for (let i = 0; i < skips; i++) {
      await settle(page);
      await page.getByRole('button', { name: /^Salta/ }).click();
    }
    await expect(count).toHaveText(first);
    await page.clock.runFor(1200);
    const left = String(Number(first) - 1);
    await expect(count).toHaveText(left);
    const setVisibility = (state: string) =>
      page.evaluate((value) => {
        Object.defineProperty(document, 'visibilityState', {
          configurable: true,
          get: () => value,
        });
        document.dispatchEvent(new Event('visibilitychange'));
      }, state);
    // In background: pausa da sola, e al ritorno il residuo è lo stesso (REQ-RUN-14).
    await setVisibility('hidden');
    await page.clock.runFor(60_000);
    await setVisibility('visible');
    const pause = page.locator('.pause-meta');
    await expect(pause).toContainText(meta);
    await tap(page, 'Riprendi');
    await page.clock.runFor(0);
    await expect(count).toHaveText(left);
    // 1200 + 600 ms passati: restano 200 ms al secondo successivo, con tolleranza di 100 ms.
    await page.clock.runFor(100);
    await expect(count).toHaveText(left);
    await page.clock.runFor(200);
    await expect(count).toHaveText(String(Number(first) - 2));

    await tap(page, 'Pausa');
    await tap(page, 'Ricomincia esercizio');
    await expect(pause).toContainText(meta);
    await button(page, 'Riprendi').click();
    await expect(count).toHaveText(first);
    await settle(page);

    await tap(page, 'Pausa');
    await tap(page, 'Salta esercizio');
    await expect(pause).toContainText(skipped);

    await tap(page, 'Termina allenamento');
    await tap(page, 'Sì, termina');
    await expect(page.locator('.summary-state')).toHaveText('Interrotto');
  });
}

test('REQ-HOME-05: trascinare il colore e usare − / + dà la stessa proposta, da 10 a 30', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const minutes = ui(page, '.home-minutes');
  const proposal = () => ui(page, '.home-proposal :is(h2, p)').allTextContents();
  await expect(minutes).toHaveText('20');
  const { width, height } = page.viewportSize()!;
  /** Un passo di 5 minuti in altezza del colore: (0,89 - 0,42) / 4. */
  const step = 0.1175 * height;
  const dragTo = async (from: number, to: number) => {
    const y = height / 2;
    await page.mouse.move(width / 2, y);
    await page.mouse.down();
    await page.mouse.move(width / 2, y - ((to - from) / 5) * step, { steps: 5 });
    await page.mouse.up();
  };
  const byDrag: string[][] = [];
  let now = 20;
  for (const want of [10, 15, 20, 25, 30]) {
    await dragTo(now, want);
    now = want;
    await expect(minutes).toHaveText(String(want));
    byDrag.push(await proposal());
  }
  await page.reload();
  await expect(minutes).toHaveText('20');
  await button(page, '5 minuti in meno').click();
  await button(page, '5 minuti in meno').click();
  for (const [i, want] of [10, 15, 20, 25, 30].entries()) {
    if (i) await button(page, '5 minuti in più').click();
    await expect(minutes).toHaveText(String(want));
    expect(await proposal(), `${want} minuti`).toEqual(byDrag[i]);
    // Il lettore di schermo riceve minuti e proposta.
    await expect(page.getByRole('status')).toHaveText(`${want} minuti. ${byDrag[i]![0]}`);
  }
});

test('REQ-UI-01: Scuro resta con il telefono in chiaro; Automatico segue il telefono', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./');
  const root = page.locator('html');
  const background = () => root.evaluate((el) => getComputedStyle(el).backgroundColor);
  const light = 'rgb(223, 231, 251)';
  const dark = 'rgb(10, 18, 48)';
  await button(page, 'Impostazioni').click();
  await button(page, 'Scuro').click();
  await expect.poll(background).toBe(dark);
  await page.reload();
  await expect.poll(background).toBe(dark);
  await button(page, 'Impostazioni').click();
  await expect(button(page, 'Scuro')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Automatico').click();
  await expect.poll(background).toBe(light);
  // La scrittura è finita prima del ricaricamento.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<unknown>((resolve) => {
            const request = indexedDB.open('home-workout');
            request.onsuccess = () => {
              const row = request.result
                .transaction('settings')
                .objectStore('settings')
                .get('theme');
              row.onsuccess = () => {
                request.result.close();
                resolve((row.result as { value: unknown } | undefined)?.value);
              };
            };
          }),
      ),
    )
    .toBe('auto');
  await page.reload();
  await expect.poll(background).toBe(light);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(background).toBe(dark);
});

/** Conta i segnali che arrivano alle API del browser, senza cambiarne il comportamento. */
function countSignals(page: Page) {
  return page.addInitScript(() => {
    const counts = { sound: 0, voice: 0, vibration: 0 };
    Object.assign(window, { segnali: counts });
    const create = BaseAudioContext.prototype.createOscillator;
    BaseAudioContext.prototype.createOscillator = function () {
      counts.sound++;
      return create.call(this);
    };
    SpeechSynthesis.prototype.speak = () => void counts.voice++;
    Navigator.prototype.vibrate = () => {
      counts.vibration++;
      return true;
    };
  });
}

const signals = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { segnali: Record<string, number> }).segnali,
  ) as Promise<{ sound: number; voice: number; vibration: number }>;

const SWITCHES = [
  ['sound', 'Suoni'],
  ['voice', 'Voce'],
  ['vibration', 'Vibrazione'],
] as const;

for (const [off, label] of [[null, 'niente'] as const, ...SWITCHES]) {
  test(`REQ-SET-01 / REQ-AUD-04: ${label} spento vale subito e dopo il riavvio`, async ({
    page,
  }) => {
    await countSignals(page);
    // Senza animazioni: far scorrere l'orologio costa molto meno.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    await button(page, 'Impostazioni').click();
    // Di default sono tutti attivi.
    for (const [, name] of SWITCHES) await expect(page.getByRole('switch', { name })).toBeChecked();
    if (off) await page.getByRole('switch', { name: label }).click();

    const workout = async () => {
      await tap(page, 'Inizia');
      await page.clock.runFor(16_000);
      const got = await signals(page);
      for (const [key] of SWITCHES) {
        if (key === off) expect(got[key], key).toBe(0);
        else expect(got[key], key).toBeGreaterThan(0);
      }
      await end(page);
    };
    // Subito: senza ricaricare.
    await page.getByRole('button', { name: 'Indietro' }).click();
    await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
    await workout();

    await page.reload();
    await ui(page, '.home-start').waitFor();
    await tap(page, 'Impostazioni');
    for (const [key, name] of SWITCHES) {
      const control = page.getByRole('switch', { name });
      await expect(control).toBeChecked({ checked: key !== off });
    }
    await tap(page, 'Indietro');
    await workout();
  });
}

test('REQ-LEV-01: a ogni livello nessun esercizio compare due volte nello stesso blocco', async ({
  page,
}) => {
  test.slow();
  await home(page);
  for (const level of ['Principiante', 'Intermedio', 'Avanzato']) {
    await tap(page, 'Impostazioni');
    await button(page, level).click();
    await expect(button(page, level)).toHaveAttribute('aria-pressed', 'true');
    await tap(page, 'Indietro');
    await expect(button(page, `Livello: ${level}`)).toBeVisible();
    for (const workout of workoutsAt('principiante')) {
      await open(page, workout.name);
      const names = await page.locator('.pre-text b').allTextContents();
      expect(names).toHaveLength(workout.blocks.reduce((n, b) => n + b.steps.length, 0));
      let from = 0;
      for (const { steps } of workout.blocks) {
        const block = names.slice(from, (from += steps.length));
        expect(new Set(block).size, `${level}, ${workout.name}: ${block}`).toBe(block.length);
      }
      await tap(page, 'Indietro');
      await tap(page, 'Chiudi');
    }
  }
});

test('REQ-LEV-02: la scelta prevale sul livello; senza variante il pulsante manca', async ({
  page,
}) => {
  await home(page);
  await open(page, 'Corpo intero rapido');
  const row = rows(page).first();
  await row.click();
  await expect(row).toContainText('Squat');
  // "Squat" non ha una variante più facile.
  await expect(page.locator('.pre-variants [data-dir="harder"]')).toHaveCount(1);
  await expect(page.locator('.pre-variants [data-dir="easier"]')).toHaveCount(0);

  const level = async (name: string) => {
    await tap(page, /^Livello:/);
    await page.getByRole('dialog').getByRole('button', { name }).click();
    await settle(page);
  };
  await level('Avanzato');
  await expect(row).toContainText('Squat del gambero');
  await page.locator('.pre-head[aria-expanded="false"]').first().waitFor();
  if ((await row.getAttribute('aria-expanded')) !== 'true') await row.click();
  await page.locator('.pre-variants [data-dir="easier"]').click();
  await expect(row).toContainText('Scelta personale');
  for (const name of ['Principiante', 'Intermedio', 'Avanzato']) {
    await level(name);
    await expect(row.locator('b')).toHaveText('Squat');
    await expect(row).toContainText('Scelta personale');
  }
});

test('REQ-HIST-01: chiusa l’app a metà dopo un minuto, l’allenamento è nello storico', async ({
  context,
  page,
}) => {
  await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
  await page.goto('./');
  await button(page, 'Inizia').click();
  await expect(page.locator('main.run')).toBeVisible();
  // La voce è scritta dopo un minuto di tempo attivo (REQ-HIST-01).
  await page.clock.runFor(61_000);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<number>((resolve) => {
            const request = indexedDB.open('home-workout');
            request.onsuccess = () => {
              const count = request.result.transaction('history').objectStore('history').count();
              count.onsuccess = () => {
                request.result.close();
                resolve(count.result);
              };
            };
          }),
      ),
    )
    .toBe(1);
  await page.close();
  const again = await context.newPage();
  await again.goto('./');
  await again.getByRole('button', { name: 'Storico' }).click();
  const entry = again.getByRole('listitem');
  await expect(entry).toHaveCount(1);
  await expect(entry).toContainText('Cardio a intervalli');
  await expect(entry).toContainText('Interrotto');
});

/** Coordinate della figura (e scala del respiro) sullo schermo di allenamento. */
const still = (page: Page) =>
  page
    .locator('.l-empty :is(.run-figure path, .run-orb)')
    .evaluateAll((els) =>
      els.map((el) => el.getAttribute('d') ?? (el as HTMLElement).style.transform).join(';'),
    );

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  const what = reducedMotion === 'reduce' ? 'figura ferma' : 'figura in movimento';
  test(`REQ-NFR-05 / REQ-RUN-07: allenamento e dettagli, "${reducedMotion}": ${what}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await home(page);
    const expectPose = async (label: string, read: () => Promise<string>) => {
      const before = await read();
      expect(before, label).not.toBe('');
      await page.clock.runFor(1300);
      if (reducedMotion === 'reduce') expect(await read(), label).toBe(before);
      else expect(await read(), label).not.toBe(before);
    };
    await open(page, 'Corpo intero rapido');
    await rows(page).first().click();
    const preview = page.locator('.pre-preview path');
    await expectPose('anteprima', () =>
      preview.evaluateAll((els) => els.map((el) => el.getAttribute('d')).join(';')),
    );
    await tap(page, 'Inizia');
    const run = page.locator('main.run');
    for (const phase of ['countdown', 'exercise', 'transition']) {
      await expect(run).toHaveClass(`run run-${phase}`);
      await expectPose(phase, () => still(page));
      await page.getByRole('button', { name: /^Salta/ }).click();
      await settle(page);
    }
    // Fino al riposo tra i giri.
    for (let i = 0; i < 20 && (await run.getAttribute('class')) !== 'run run-rest'; i++) {
      await page.getByRole('button', { name: /^Salta/ }).click();
      await settle(page);
    }
    await expect(run).toHaveClass('run run-rest');
    await expectPose('riposo', () => still(page));
  });
}
