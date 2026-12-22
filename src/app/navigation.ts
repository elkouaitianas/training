import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { Workout } from '../domain/model';
import type { BackHandler } from '../ui/screens/Workout';

/**
 * Schermate dell'app. `prestart` e `session` hanno il workout scelto. `sheet` è la home con il
 * pannello della categoria aperto: così Indietro lo chiude.
 */
export type Route =
  | { screen: 'home'; sheet?: boolean }
  | { screen: 'list' | 'settings' | 'history' }
  | { screen: 'prestart' | 'session'; workout: Workout };

export const HOME: Route = { screen: 'home' };
const SHEET: Route = { screen: 'home', sheet: true };

/** La voce di cronologia senza schermata (quella di apertura) è la home. */
export function routeOf(state: unknown): Route {
  return (state as Partial<Route> | null)?.screen ? (state as Route) : HOME;
}

/**
 * Navigazione senza dipendenze. Ogni schermata è una voce di cronologia: il tasto Indietro di
 * Android torna alla schermata precedente. All'apertura c'è sempre la home (REQ-HOME-01).
 *
 * `session` segue la home (Inizia) oppure `prestart`. Finché `sessionBack` risponde vero,
 * Indietro torna subito su quella voce (REQ-RUN-09). Poi l'uscita salta le voci intermedie
 * (dettagli, elenco) e arriva sempre alla home.
 * Non si aggiungono voci senza un tocco: Chrome le salterebbe.
 */
export function useNavigation(sessionBack?: RefObject<BackHandler | null>) {
  const [route, setRoute] = useState<Route>(HOME);
  /** La schermata mostrata, per il gestore di `popstate`. */
  const current = useRef<Route>(HOME);
  const show = useCallback((next: Route) => {
    current.current = next;
    setRoute(next);
  }, []);
  /**
   * Chiusura del pannello in corso: il passo indietro è chiesto e `popstate` non è arrivato.
   * `reopen`: intanto il pannello è stato riaperto.
   */
  const closing = useRef<{ reopen: boolean } | null>(null);

  useEffect(() => {
    // Dopo un ricaricamento la voce corrente ha ancora la vecchia schermata: diventa la home.
    window.history.replaceState(HOME, '');
    const onPop = (event: PopStateEvent) => {
      const reopen = closing.current?.reopen;
      closing.current = null;
      // La voce del pannello si toglie e si rimette: la cronologia resta lunga uguale.
      if (reopen) {
        window.history.pushState(SHEET, '');
        return show(SHEET);
      }
      const next = routeOf(event.state);
      if (current.current.screen === 'session') {
        if (next.screen === 'session') return;
        if (sessionBack?.current?.()) return window.history.forward();
        if (next.screen !== 'home') return window.history.back();
      }
      // Con "Avanti" si torna su una sessione già chiusa: la voce torna "prima della partenza",
      // altrimenti il prossimo "Inizia" avrebbe sotto di sé un'altra voce `session`.
      if (next.screen === 'session') {
        const reopened: Route = { screen: 'prestart', workout: next.workout };
        window.history.replaceState(reopened, '');
        return show(reopened);
      }
      show(next);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [sessionBack, show]);

  const go = useCallback(
    (next: Route) => {
      window.history.pushState(next, '');
      show(next);
    },
    [show],
  );
  const back = useCallback(() => window.history.back(), []);

  // Aprire e chiudere il pannello non aggiunge e non toglie voci in più, anche in rapida successione.
  const openSheet = useCallback(() => {
    if (closing.current) closing.current.reopen = true;
    // Già sulla sua voce (chiuso da Esc, evento `close` non ancora arrivato): niente da fare.
    else if (!('sheet' in current.current)) go(SHEET);
  }, [go]);
  const closeSheet = useCallback(() => {
    if (closing.current) {
      closing.current.reopen = false;
      return;
    }
    closing.current = { reopen: false };
    back();
  }, [back]);

  return { route, go, back, openSheet, closeSheet };
}
