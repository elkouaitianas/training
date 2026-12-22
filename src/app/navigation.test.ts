import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Workout } from '../domain/model';
import { HOME, routeOf, useNavigation } from './navigation';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const workout = { id: 'w' } as Workout;
const pop = (state: unknown) =>
  act(() => void window.dispatchEvent(new PopStateEvent('popstate', { state })));

describe('navigation', () => {
  it('REQ-HOME-01: una voce senza schermata è la home', () => {
    expect(routeOf(null)).toBe(HOME);
    expect(routeOf(undefined)).toBe(HOME);
    expect(routeOf({})).toBe(HOME);
    expect(routeOf({ screen: 'history' })).toEqual({ screen: 'history' });
  });

  it("REQ-HOME-01: all'apertura c'è la home, anche con una vecchia voce di cronologia", () => {
    window.history.replaceState({ screen: 'settings' }, '');
    const { result } = renderHook(() => useNavigation());
    expect(result.current.route).toEqual({ screen: 'home' });
  });

  it('REQ-HOME-01 / REQ-HOME-06: dopo un ricaricamento, Indietro torna alla home', async () => {
    // La voce corrente conserva la schermata aperta prima del ricaricamento.
    window.history.pushState({ screen: 'prestart', workout }, '');
    const { result } = renderHook(() => useNavigation());
    expect(window.history.state).toEqual({ screen: 'home' });
    act(() => result.current.go({ screen: 'history' }));
    act(() => result.current.back());
    await waitFor(() => expect(result.current.route).toEqual({ screen: 'home' }));
  });

  it.each([
    { screen: 'prestart', workout },
    { screen: 'session', workout },
    { screen: 'settings' },
    { screen: 'history' },
  ] as const)(
    'REQ-HOME-06: $screen aggiunge una voce e Indietro torna alla home',
    async (route) => {
      const push = vi.spyOn(window.history, 'pushState');
      window.history.replaceState(null, '');
      const { result } = renderHook(() => useNavigation());
      act(() => result.current.go(route));
      expect(push).toHaveBeenCalledExactlyOnceWith(route, '');
      expect(result.current.route).toEqual(route);
      act(() => result.current.back());
      await waitFor(() => expect(result.current.route).toEqual({ screen: 'home' }));
    },
  );

  it('REQ-HOME-06: il tasto Indietro di Android mostra la voce precedente', () => {
    const { result } = renderHook(() => useNavigation());
    pop({ screen: 'history' });
    expect(result.current.route).toEqual({ screen: 'history' });
    pop(null);
    expect(result.current.route).toBe(HOME);
  });

  it('REQ-HOME-06: smontato, non ascolta più la cronologia', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const { unmount } = renderHook(() => useNavigation());
    const listener = add.mock.calls.find(([type]) => type === 'popstate')![1];
    unmount();
    expect(remove).toHaveBeenCalledWith('popstate', listener);
  });

  const session = { screen: 'session', workout } as const;
  const prestart = { screen: 'prestart', workout } as const;

  function inSession(answer: boolean | null) {
    const forward = vi.spyOn(window.history, 'forward').mockImplementation(() => undefined);
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    const handler = answer === null ? null : vi.fn(() => answer);
    const ref = { current: handler };
    const hook = renderHook(() => useNavigation(ref));
    act(() => hook.result.current.go(session));
    return { ...hook, forward, back, handler };
  }

  it.each([prestart, { screen: 'home' }])(
    'REQ-RUN-09: con la sessione in corso Indietro su $screen torna avanti',
    (state) => {
      const { result, forward, back, handler } = inSession(true);
      pop(state);
      expect(handler).toHaveBeenCalledTimes(1);
      expect(forward).toHaveBeenCalledTimes(1);
      expect(back).not.toHaveBeenCalled();
      expect(result.current.route).toEqual(session);
      // Il ritorno sulla voce della sessione non richiama la sessione.
      pop(session);
      expect(handler).toHaveBeenCalledTimes(1);
      expect(result.current.route).toEqual(session);
    },
  );

  it.each([false, null])(
    'REQ-RUN-09: sessione finita (risposta %s), l’uscita salta "prima della partenza"',
    (answer) => {
      const { result, forward, back } = inSession(answer);
      pop(prestart);
      expect(back).toHaveBeenCalledTimes(1);
      expect(forward).not.toHaveBeenCalled();
      expect(result.current.route).toEqual(session);
      pop({ screen: 'home' });
      expect(back).toHaveBeenCalledTimes(1);
      expect(result.current.route).toEqual({ screen: 'home' });
    },
  );

  it.each([{ screen: 'list' }, prestart, { screen: 'settings' }])(
    'REQ-RUN-09: l’uscita da una sessione finita non si ferma su $screen',
    (state) => {
      const { result, back } = inSession(false);
      pop(state);
      expect(back).toHaveBeenCalledTimes(1);
      expect(result.current.route).toEqual(session);
    },
  );

  it('REQ-RUN-09: fuori dalla sessione Indietro non interroga la sessione', () => {
    const handler = vi.fn(() => true);
    const ref = { current: handler };
    const { result } = renderHook(() => useNavigation(ref));
    act(() => result.current.go(prestart));
    pop(null);
    expect(handler).not.toHaveBeenCalled();
    expect(result.current.route).toBe(HOME);
  });

  it('REQ-RUN-09: "Avanti" su una sessione chiusa riapre "prima della partenza"', () => {
    const { result } = renderHook(() => useNavigation());
    pop(session);
    expect(result.current.route).toEqual(prestart);
    expect(window.history.state).toEqual(prestart);
  });

  const sheet = { screen: 'home', sheet: true } as const;

  /** `history.back` non fa nulla: il test manda `popstate` quando vuole. */
  function withSheet() {
    const push = vi.spyOn(window.history, 'pushState');
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    const hook = renderHook(() => useNavigation());
    const { result } = hook;
    const open = () => act(() => result.current.openSheet());
    const close = () => act(() => result.current.closeSheet());
    return { result, push, back, open, close };
  }

  it('REQ-SUG-01: aprire il pannello aggiunge una voce sola, chiuderlo ne toglie una', () => {
    const { result, push, back, open, close } = withSheet();
    open();
    expect(result.current.route).toEqual(sheet);
    // Chiuso da Esc e riaperto prima dell'evento `close`: nessuna voce nuova.
    open();
    expect(push).toHaveBeenCalledExactlyOnceWith(sheet, '');
    close();
    expect(back).toHaveBeenCalledOnce();
    // Seconda richiesta prima di `popstate`: nessun secondo passo indietro.
    close();
    expect(back).toHaveBeenCalledOnce();
    pop(null);
    expect(result.current.route).toBe(HOME);
    expect(push).toHaveBeenCalledOnce();
  });

  it('REQ-SUG-01 / REQ-UI-02: riaperto durante la chiusura, il pannello torna sulla sua voce', () => {
    const { result, push, back, open, close } = withSheet();
    open();
    close();
    open();
    // La voce si rimette solo dopo il passo indietro.
    expect(push).toHaveBeenCalledOnce();
    pop(null);
    expect(push).toHaveBeenCalledTimes(2);
    expect(window.history.state).toEqual(sheet);
    expect(result.current.route).toEqual(sheet);
    // La chiusura successiva è normale.
    close();
    expect(back).toHaveBeenCalledTimes(2);
    pop(null);
    expect(result.current.route).toBe(HOME);
    expect(push).toHaveBeenCalledTimes(2);
  });

  it('REQ-SUG-01 / REQ-HOME-06: un’altra schermata aperta durante la chiusura', () => {
    const { result, push, open, close } = withSheet();
    const replace = vi.spyOn(window.history, 'replaceState');
    open();
    close();
    replace.mockClear();
    act(() => result.current.go({ screen: 'list' }));
    // La schermata c'è subito; la voce si aggiunge dopo il passo indietro.
    expect(result.current.route).toEqual({ screen: 'list' });
    expect(push).toHaveBeenCalledOnce();
    expect(replace).not.toHaveBeenCalled();
    pop(null);
    expect(push).toHaveBeenLastCalledWith({ screen: 'list' }, '');
    expect(push).toHaveBeenCalledTimes(2);
    expect(window.history.state).toEqual({ screen: 'list' });
    expect(result.current.route).toEqual({ screen: 'list' });
  });

  it('REQ-SUG-01 / REQ-HOME-06: prima dell’evento `close`, la nuova voce sostituisce il pannello', () => {
    const { result, push, back, open } = withSheet();
    open();
    act(() => result.current.go({ screen: 'history' }));
    expect(window.history.state).toEqual({ screen: 'history' });
    expect(result.current.route).toEqual({ screen: 'history' });
    expect(push).toHaveBeenCalledOnce();
    expect(back).not.toHaveBeenCalled();
  });

  it('REQ-SUG-01: riaperto e richiuso durante la chiusura, resta chiuso', () => {
    const { result, push, back, open, close } = withSheet();
    open();
    close();
    open();
    close();
    expect(back).toHaveBeenCalledOnce();
    pop(null);
    expect(result.current.route).toBe(HOME);
    expect(push).toHaveBeenCalledOnce();
    // La chiusura è finita: si apre di nuovo subito.
    open();
    expect(push).toHaveBeenCalledTimes(2);
    expect(result.current.route).toEqual(sheet);
  });
});
