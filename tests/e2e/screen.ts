/// <reference lib="dom" />
import { expect, type Page } from '@playwright/test';

/**
 * Controllo di una schermata (REQ-RUN-13, REQ-NFR-05): testi e comandi interi, dentro lo schermo,
 * non coperti e non sovrapposti; comandi di almeno 48x48 px, con un nome accessibile e
 * raggiungibili da tastiera. Vale per la schermata intera, anche dove si deve scorrere.
 */
export async function checkScreen(page: Page, label: string) {
  await page.evaluate(() => document.fonts.ready);
  const { problems, commands } = await page.evaluate(() => {
    const COMMAND = 'button, [role="switch"], a[href], input:not([hidden]), select, textarea';
    const main = document.querySelector('main')!;
    const problems: string[] = [];
    // Lo strato sopra di "Il livello" è la copia della schermata: conta quello sotto.
    const all = [...main.querySelectorAll<HTMLElement>('*')].filter(
      (el) => !el.closest('.level > .l-full, .sr-only, svg') && el.checkVisibility(),
    );
    const ownText = (el: Element) =>
      [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim() !== '');
    const items = all.filter((el) => el.matches(COMMAND) || ownText(el));
    const figures = [...main.querySelectorAll<HTMLElement>('svg')].filter(
      (el) => !el.closest('.level > .l-full, button') && el.getBoundingClientRect().width > 0,
    );
    const nameOf = (el: Element) =>
      `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') ?? el.textContent!).slice(0, 40)}"`;
    /** Fermo rispetto allo scorrimento: non si confronta con ciò che scorre. */
    const pinned = (el: Element) => {
      for (let node: Element | null = el; node && node !== main; node = node.parentElement) {
        const { position } = getComputedStyle(node);
        if (position === 'fixed' || position === 'sticky') return true;
      }
      return false;
    };

    /** L'utente può scorrere solo `auto` e `scroll` (e la pagina): `hidden` e `clip` no. */
    const scrolls = (overflow: string) => overflow === 'auto' || overflow === 'scroll';
    const clips = (overflow: string) => overflow === 'hidden' || overflow === 'clip';
    /** Riporta a zero ciò che un clic o il fuoco hanno scorso e l'utente non può scorrere. */
    const rewind = () => {
      for (const el of [document.documentElement, main, ...main.querySelectorAll('*')]) {
        const { overflowX, overflowY } = getComputedStyle(el);
        if (clips(overflowX)) el.scrollLeft = 0;
        if (clips(overflowY)) el.scrollTop = 0;
      }
    };
    /** Porta `el` al centro scorrendo soltanto ciò che scorrerebbe l'utente. */
    const reveal = (el: Element) => {
      for (let node = el.parentElement; node; node = node.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(node);
        const page = node === document.documentElement;
        const box = page
          ? { left: 0, top: 0, width: innerWidth, height: innerHeight }
          : node.getBoundingClientRect();
        const r = el.getBoundingClientRect();
        if (scrolls(overflowY) || (page && !clips(overflowY)))
          node.scrollTop += r.top + r.height / 2 - (box.top + box.height / 2);
        if (
          (scrolls(overflowX) || (page && !clips(overflowX))) &&
          (r.left < box.left || r.right > box.left + box.width)
        )
          node.scrollLeft += r.left - box.left;
      }
    };
    rewind();

    for (const el of [...items, ...figures]) {
      reveal(el);
      const r = el.getBoundingClientRect();
      const name = nameOf(el);
      if (r.width <= 0 || r.height <= 0) problems.push(`${name}: vuoto`);
      if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5)
        problems.push(`${name}: fuori schermo`);
      if (r.bottom > innerHeight + 0.5) problems.push(`${name}: sotto lo schermo`);
      if (el instanceof HTMLElement && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1)
        problems.push(`${name}: tagliato`);
      // In altezza conta solo se l'elemento ritaglia: le righe strette sporgono di proposito.
      if (clips(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1)
        problems.push(`${name}: tagliato in altezza`);
      for (let node = el.parentElement; node; node = node.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(node);
        const box = node.getBoundingClientRect();
        if (
          (clips(overflowX) && (r.left < box.left - 1 || r.right > box.right + 1)) ||
          (clips(overflowY) && (r.top < box.top - 1 || r.bottom > box.bottom + 1))
        )
          problems.push(`${name}: ritagliato da ${node.tagName.toLowerCase()}.${node.className}`);
      }
      // Il testo disegnato resta dentro lo schermo anche se esce dal suo riquadro.
      if (ownText(el)) {
        const range = document.createRange();
        range.selectNodeContents(el);
        const text = range.getBoundingClientRect();
        if (text.left < -0.5 || text.right > innerWidth + 0.5)
          problems.push(`${name}: testo fuori schermo`);
      }
      // Solo i comandi: il riquadro dei numeri giganti si estende oltre le cifre disegnate.
      if (el.matches(COMMAND)) {
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        if (!el.contains(hit)) problems.push(`${name}: coperto`);
      }
      if (el.matches(COMMAND) && (r.width < 48 || r.height < 48))
        problems.push(`${name}: ${r.width.toFixed(0)}x${r.height.toFixed(0)} sotto 48 px`);
    }

    // Sovrapposizioni, con la pagina all'inizio.
    for (const el of [main, ...all]) el.scrollTop = 0;
    scrollTo(0, 0);
    rewind();
    /** La parte che si vede: ciò che un contenitore che scorre ritaglia non copre nulla. */
    const visible = (el: Element) => {
      let { left, top, right, bottom } = el.getBoundingClientRect();
      for (let node = el.parentElement; node && node !== main; node = node.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(node);
        if (overflowX === 'visible' && overflowY === 'visible') continue;
        const clip = node.getBoundingClientRect();
        [left, top] = [Math.max(left, clip.left), Math.max(top, clip.top)];
        [right, bottom] = [Math.min(right, clip.right), Math.min(bottom, clip.bottom)];
      }
      return { left, top, right, bottom };
    };
    const boxes = [...items, ...figures].map((el) => ({ el, r: visible(el) }));
    for (const [i, a] of boxes.entries()) {
      for (const b of boxes.slice(i + 1)) {
        if (a.el.contains(b.el) || b.el.contains(a.el) || pinned(a.el) !== pinned(b.el)) continue;
        const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (x <= 1 || y <= 1) continue;
        // La riga "Ho" è larga tutta la colonna e la barra in alto le sta accanto: per quella
        // sola coppia conta il testo disegnato.
        const [bar, say] = a.el.closest('.home-bar') ? [a, b] : [b, a];
        if (bar.el.closest('.home-bar') && say.el.matches('p.home-say:first-child')) {
          const range = document.createRange();
          range.selectNodeContents(say.el);
          const text = range.getBoundingClientRect();
          if (
            Math.min(bar.r.right, text.right) - Math.max(bar.r.left, text.left) <= 1 ||
            Math.min(bar.r.bottom, text.bottom) - Math.max(bar.r.top, text.top) <= 1
          )
            continue;
        }
        problems.push(`${nameOf(a.el)} sopra ${nameOf(b.el)}`);
      }
    }
    for (const el of [document.documentElement, main]) {
      if (el.scrollWidth > el.clientWidth) problems.push('scorrimento orizzontale');
    }

    const commands = all.filter((el) => el.matches(`:is(${COMMAND}):not(:disabled)`));
    commands.forEach((el, i) => (el.dataset['t802'] = String(i)));
    return { problems, commands: commands.map(nameOf) };
  });
  expect(problems, label).toEqual([]);

  for (let i = 0; i < commands.length; i++) {
    await expect(
      page.locator(`[data-t802="${i}"]`),
      `${label}: ${commands[i]}`,
    ).toHaveAccessibleName(/\S/);
  }

  // Con il solo Tab si arriva a ogni comando.
  const reached = new Set<string>();
  for (let i = 0; i < commands.length * 2 + 3 && reached.size < commands.length; i++) {
    await page.keyboard.press('Tab');
    const key = await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset['t802']);
    if (key !== undefined) reached.add(key);
  }
  expect(
    commands.filter((_, i) => !reached.has(String(i))),
    `${label}: non raggiunti da tastiera`,
  ).toEqual([]);
  await page.evaluate(() => {
    (document.activeElement as HTMLElement).blur();
    for (const el of document.querySelectorAll<HTMLElement>('[data-t802]')) {
      delete el.dataset['t802'];
    }
    for (const el of document.querySelectorAll('*')) el.scrollLeft = 0;
    // Il Tab scorre anche i contenitori che l'utente non scorre.
    for (const el of document.querySelectorAll('main, main *')) {
      if (/hidden|clip/.test(getComputedStyle(el).overflowY)) el.scrollTop = 0;
    }
  });
}
