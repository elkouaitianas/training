import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { CATALOG, personalWorkouts, withTiming, workoutsAt } from '../content';
import type { Catalog } from '../domain/model';
import { createFeedback, DEFAULT_FEEDBACK_SETTINGS, type Feedback } from '../feedback';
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
import { useNavigation } from './navigation';

export interface AppProps {
  /** Gli allenamenti di un livello. */
  levelWorkouts?: typeof workoutsAt;
  catalog?: Catalog;
  history?: HistoryRepo;
  feedback?: Feedback;
}

export function App({
  levelWorkouts = workoutsAt,
  catalog = CATALOG.exercises,
  history,
  feedback,
}: AppProps) {
  const sessionBack = useRef<BackHandler | null>(null);
  const { route, go, back, openSheet, closeSheet } = useNavigation(sessionBack);
  const [db] = useState(() => openDatabase());
  const [historyRepo] = useState(() => history ?? createHistoryRepo(db));
  const [settingsRepo] = useState(() => createSettingsRepo(db));
  // `null` finché le impostazioni salvate non sono lette.
  const [settings, setSettings] = useState<Settings | null>(null);
  // I segnali leggono le scelte a ogni evento: copia fuori dallo stato di React.
  const [live] = useState(() => {
    let current = DEFAULT_FEEDBACK_SETTINGS;
    return { get: () => current, set: (next: typeof current) => void (current = next) };
  });
  const [signals] = useState(() => feedback ?? createFeedback({ catalog, getSettings: live.get }));
  useEffect(() => {
    void settingsRepo.get().then(setSettings, () => setSettings(DEFAULT_SETTINGS));
  }, [settingsRepo]);
  useEffect(() => {
    if (!settings) return;
    live.set(settings);
    applyTheme(settings.theme);
  }, [live, settings]);
  const changeSettings = (patch: Partial<Settings>) => {
    setSettings({ ...settings!, ...patch });
    // Se il salvataggio fallisce, la scelta vale fino alla chiusura.
    void settingsRepo.update(patch).catch(() => {});
  };
  const importData = async (json: string) => {
    const result = await importBackup(db, json);
    if (result.ok) setSettings(await settingsRepo.get());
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

  // Finché il livello salvato non è letto non si propone nulla: solo lo sfondo.
  if (!settings) return <main className="level-home l-empty" aria-busy="true" />;

  switch (route.screen) {
    case 'home':
      return (
        <HomeScreen
          workouts={workouts}
          catalog={catalog}
          choices={choices}
          onChoose={(change) => setChoices((now) => ({ ...now, ...change }))}
          level={settings.level}
          onLevel={(level) => changeSettings({ level })}
          sheetOpen={route.sheet === true}
          onOpenSheet={openSheet}
          onCloseSheet={closeSheet}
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
          history={historyRepo}
          feedback={signals}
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
