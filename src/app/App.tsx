import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { CATALOG, personalWorkouts, tipFor, withTiming, workoutsAt } from '../content';
import { choose } from '../domain/levels';
import type { Catalog } from '../domain/model';
import { lastDoneOf, withDone } from '../domain/suggest';
import { createFeedback, DEFAULT_FEEDBACK_SETTINGS, type Feedback } from '../feedback';
import { onVisibilityChange, type AppUpdate, type UpdateState } from '../platform';
import {
  createHistoryRepo,
  createSettingsRepo,
  DEFAULT_SETTINGS,
  exportBackup,
  importBackup,
  openDatabase,
  type HistoryRepo,
  type Settings,
} from '../storage';
import { HistoryScreen } from '../ui/screens/History';
import { HOME_CHOICES, HomeScreen } from '../ui/screens/Home';
import { LIST_FILTERS, ListScreen } from '../ui/screens/List';
import { PreStartFlow } from '../ui/screens/PreStart';
import { SettingsScreen } from '../ui/screens/Settings';
import type { BackHandler } from '../ui/screens/Workout';
import { applyTheme } from '../ui/theme';
import { readCoachFlag } from './coachFlag';
import { useNavigation } from './navigation';

/** Oltre questa attesa della lettura, la Home parte con i valori iniziali. */
const READ_TIMEOUT_MS = 2000;
const NO_HISTORY: ReadonlyMap<string, number> = new Map();

/** Senza service worker (sviluppo e prove) non c'è mai una versione nuova. */
const noUpdates = () => () => {};
const noVersion = (): UpdateState => 'none';

export interface AppProps {
  /** Gli allenamenti di un livello. */
  levelWorkouts?: typeof workoutsAt;
  catalog?: Catalog;
  history?: HistoryRepo;
  feedback?: Feedback;
  /** La versione nuova dell'app (T-933). */
  update?: AppUpdate;
}

export function App({
  levelWorkouts = workoutsAt,
  catalog = CATALOG.exercises,
  history,
  feedback,
  update,
}: AppProps) {
  const [coachAllowed] = useState(() => readCoachFlag());
  const sessionBack = useRef<BackHandler | null>(null);
  const { route, go, back, openSheet, closeSheet } = useNavigation(sessionBack);
  const [db] = useState(() => openDatabase());
  const [historyRepo] = useState(() => history ?? createHistoryRepo(db));
  const [settingsRepo] = useState(() => createSettingsRepo(db));
  // Le ultime date per la proposta (REQ-SUG-01). `null` finché lo storico non è letto: la Home
  // non mostra una proposta per poi cambiarla. Illeggibile o troppo lento: vale vuoto.
  const [lastDone, setLastDone] = useState<ReadonlyMap<string, number> | null>(null);
  // Le voci nuove aggiornano le date subito: al ritorno nella Home non si rilegge nulla.
  const [sessionHistory] = useState<HistoryRepo>(() => ({
    list: () => historyRepo.list(),
    finish: (id, result) => historyRepo.finish(id, result),
    add: async (entry) => {
      const id = await historyRepo.add(entry);
      setLastDone((now) => withDone(now ?? NO_HISTORY, entry));
      return id;
    },
  }));
  useEffect(() => {
    // Vale la prima risposta: poi le date cambiano solo con una voce nuova o un'importazione.
    const use = (read: ReadonlyMap<string, number>) => setLastDone((now) => now ?? read);
    const timer = setTimeout(() => use(NO_HISTORY), READ_TIMEOUT_MS);
    void historyRepo.list().then(
      (entries) => use(lastDoneOf(entries)),
      () => use(NO_HISTORY),
    );
    return () => clearTimeout(timer);
  }, [historyRepo]);
  // `null` finché le impostazioni salvate non sono lette, per al massimo `READ_TIMEOUT_MS`.
  const [settings, setSettings] = useState<Settings | null>(null);
  // Vero: le impostazioni mostrate vengono dal salvato. Prima non si mostra la cartolina: chi ha
  // spento i consigli non deve vederla (REQ-TIP-03).
  const [loaded, setLoaded] = useState(false);
  // I segnali leggono le scelte a ogni evento: copia fuori dallo stato di React.
  const [live] = useState(() => {
    let current = DEFAULT_FEEDBACK_SETTINGS;
    return { get: () => current, set: (next: typeof current) => void (current = next) };
  });
  const [signals] = useState(() => feedback ?? createFeedback({ catalog, getSettings: live.get }));
  const saved = useRef({
    /** I valori salvati sono quelli mostrati: le scritture non possono perderne. */
    shown: false,
    /** L'utente ha cambiato qualcosa: una lettura in ritardo non si applica. */
    touched: false,
    inSession: false,
    /** Coda delle scritture delle scelte fatte senza averle lette. */
    merging: Promise.resolve(),
  });
  useEffect(() => {
    saved.current.inSession = route.screen === 'session';
  }, [route]);
  useEffect(() => {
    const fillDefaults = () => setSettings((now) => now ?? DEFAULT_SETTINGS);
    const timer = setTimeout(fillDefaults, READ_TIMEOUT_MS);
    void settingsRepo.get().then(
      (read) => {
        clearTimeout(timer);
        const state = saved.current;
        if (state.touched || state.inSession) return;
        state.shown = true;
        setSettings(read);
        setLoaded(true);
      },
      () => {
        clearTimeout(timer);
        fillDefaults();
      },
    );
    return () => clearTimeout(timer);
  }, [settingsRepo]);
  useEffect(() => {
    if (!settings) return;
    live.set(settings);
    applyTheme(settings.theme);
  }, [live, settings]);
  const changeSettings = (patch: Partial<Settings>) => {
    const before = settings!;
    const state = saved.current;
    state.touched = true;
    setSettings({ ...before, ...patch });
    const { chosen } = patch;
    // Se il salvataggio fallisce, la scelta vale fino alla chiusura.
    if (!chosen || state.shown) return void settingsRepo.update(patch).catch(() => {});
    // Le scelte salvate non sono in memoria: l'elenco intero le cancellerebbe. Si rileggono e
    // si applica solo il cambio. Se la lettura non riesce, non si scrive nulla.
    state.merging = state.merging
      .then(async () => {
        const stored = (await settingsRepo.get()).chosen;
        const removed = before.chosen.filter((id) => !chosen.includes(id));
        const merged = chosen.reduce<readonly string[]>(
          (list, id) => choose(list, id, catalog),
          stored.filter((id) => !removed.includes(id)),
        );
        await settingsRepo.update({ chosen: merged });
      })
      .catch(() => {});
  };
  const version = useSyncExternalStore(
    update?.subscribe ?? noUpdates,
    update?.getState ?? noVersion,
  );
  const atHome = route.screen === 'home';
  // La versione nuova si cerca e si attiva solo dalla Home: altrove il tocco non vale più.
  useEffect(() => {
    if (!update) return;
    if (!atHome) return update.cancel();
    return onVisibilityChange((hidden) => {
      if (!hidden) update.check();
    });
  }, [update, atHome]);
  // Il conto si legge dal salvato: le impostazioni in memoria possono essere quelle iniziali.
  // Non è una scelta dell'utente: non segna `touched`.
  const countTipStart = () => {
    setSettings((now) => now && { ...now, tipStarts: now.tipStarts + 1 });
    // Un errore non ferma l'allenamento.
    void settingsRepo
      .get()
      .then(async ({ tips, tipStarts }) => {
        if (tips) await settingsRepo.update({ tipStarts: tipStarts + 1 });
      })
      .catch(() => {});
  };
  const importData = async (json: string) => {
    const result = await importBackup(db, json);
    if (result.ok) {
      saved.current.touched = saved.current.shown = true;
      setLastDone(await historyRepo.list().then(lastDoneOf, () => NO_HISTORY));
      setSettings(await settingsRepo.get());
      setLoaded(true);
    }
    return result;
  };
  // Il solo calcolo degli allenamenti dell'utente, per tutte le schermate.
  const workouts = useMemo(
    () => (settings ? personalWorkouts(settings, catalog, levelWorkouts) : []),
    [settings, catalog, levelWorkouts],
  );
  // Le scelte di home ed elenco restano quando si torna indietro.
  const [choices, setChoices] = useState(HOME_CHOICES);
  const [filters, setFilters] = useState(LIST_FILTERS);
  const listScroll = useRef(0);

  // Finché il livello salvato e lo storico non sono letti non si propone nulla: solo lo sfondo.
  if (!settings || !lastDone) return <main className="level-home l-empty" aria-busy="true" />;

  switch (route.screen) {
    case 'home':
      return (
        <HomeScreen
          workouts={workouts}
          catalog={catalog}
          lastDone={lastDone}
          choices={choices}
          onChoose={(change) => setChoices((now) => ({ ...now, ...change }))}
          level={settings.level}
          onLevel={(level) => changeSettings({ level })}
          sheetOpen={route.sheet === true}
          onOpenSheet={openSheet}
          onCloseSheet={closeSheet}
          update={version}
          onUpdate={() => update?.apply()}
          // `flushSync`: la sessione nasce e parte dentro il tocco su "Inizia" (REQ-PRE-04).
          onStart={(workout) => flushSync(() => go({ screen: 'session', workout }))}
          onDetails={(workout) => go({ screen: 'prestart', workout })}
          onList={() => go({ screen: 'list' })}
          onHistory={() => go({ screen: 'history' })}
          onSettings={() => go({ screen: 'settings' })}
        />
      );
    case 'list':
      return (
        <ListScreen
          workouts={workouts}
          catalog={catalog}
          filters={filters}
          scrollRef={listScroll}
          onFilter={(change) => setFilters((now) => ({ ...now, ...change }))}
          onOpen={(workout) => go({ screen: 'prestart', workout })}
          onBack={back}
        />
      );
    // `PreStartFlow` monta da sé la sessione: le due schermate usano lo stesso elemento.
    case 'prestart':
    case 'session': {
      const found = workouts.find((w) => w.id === route.workout.id);
      return (
        <PreStartFlow
          // "Inizia" della Home parte con il workout proposto; i dettagli lo ricalcolano.
          workout={
            route.screen === 'prestart' && found ? withTiming(found, route.workout) : route.workout
          }
          exerciseOf={(id) => catalog[id]!}
          personal={{
            catalog,
            level: settings.level,
            chosen: settings.chosen,
            onLevel: (level) => changeSettings({ level }),
            onChosen: (chosen) => changeSettings({ chosen }),
            sheetOpen: route.sheet === true,
            onOpenSheet: openSheet,
            onCloseSheet: closeSheet,
          }}
          history={sessionHistory}
          feedback={signals}
          coach={coachAllowed}
          tip={loaded && settings.tips ? tipFor(settings.tipStarts, settings) : null}
          onStarted={() => settings.tips && countTipStart()}
          onStart={() => go({ screen: 'session', workout: route.workout })}
          onExit={back}
          backRef={sessionBack}
          direct={route.screen === 'session'}
        />
      );
    }
    case 'settings':
      return (
        <SettingsScreen
          settings={settings}
          catalog={catalog}
          onChange={changeSettings}
          onExport={() => exportBackup(db, Date.now())}
          onImport={importData}
          onBack={back}
        />
      );
    case 'history':
      return <HistoryScreen history={historyRepo} onBack={back} />;
  }
}
