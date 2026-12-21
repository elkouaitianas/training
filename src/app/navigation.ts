import { useCallback, useEffect, useState } from 'react';
import type { Workout } from '../domain/model';

/** Schermate dell'app. `prestart` e `session` hanno il workout scelto. */
export type Route =
  | { screen: 'home' | 'settings' | 'history' }
  | { screen: 'prestart' | 'session'; workout: Workout };

export const HOME: Route = { screen: 'home' };

/** La voce di cronologia senza schermata (quella di apertura) è la home. */
export function routeOf(state: unknown): Route {
  return (state as Partial<Route> | null)?.screen ? (state as Route) : HOME;
}

/**
 * Navigazione senza dipendenze. Ogni schermata è una voce di cronologia: il tasto Indietro di
 * Android torna alla schermata precedente. All'apertura c'è sempre la home (REQ-HOME-01).
 */
export function useNavigation() {
  const [route, setRoute] = useState<Route>(HOME);

  useEffect(() => {
    // Dopo un ricaricamento la voce corrente ha ancora la vecchia schermata: diventa la home.
    window.history.replaceState(HOME, '');
    const onPop = (event: PopStateEvent) => setRoute(routeOf(event.state));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const go = useCallback((next: Route) => {
    window.history.pushState(next, '');
    setRoute(next);
  }, []);
  const back = useCallback(() => window.history.back(), []);

  return { route, go, back };
}
