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
});
