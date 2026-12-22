import { useEffect, useRef, useState } from 'react';
import { CATALOG } from '../content';
import type { Catalog, Workout } from '../domain/model';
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
import { BackButton, HOME_CHOICES, HomeScreen, type HomeChoices } from '../ui/screens/Home';
import { PreStartFlow } from '../ui/screens/PreStart';
import { SettingsScreen } from '../ui/screens/Settings';
import type { BackHandler } from '../ui/screens/Workout';
import { applyTheme } from '../ui/theme';
import { useNavigation } from './navigation';

export interface AppProps {
  workouts?: readonly Workout[];
  catalog?: Catalog;
  history?: HistoryRepo;
  feedback?: Feedback;
}

/** Schermata non ancora pronta: titolo e Indietro. */
function Placeholder({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <main className="home">
      <div className="ask-bar">
        <BackButton onClick={onBack} />
        <h1 className="ask-title">{title}</h1>
      </div>
    </main>
  );
}

export function App({
  workouts = CATALOG.workouts,
  catalog = CATALOG.exercises,
  history,
  feedback,
}: AppProps) {
  const sessionBack = useRef<BackHandler | null>(null);
  const { route, go, back } = useNavigation(sessionBack);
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
  // Le scelte della home restano quando si torna indietro.
  const [choices, setChoices] = useState(HOME_CHOICES);
  const scrollRef = useRef({ page: 0, list: 0 });

  switch (route.screen) {
    case 'home':
      return (
        <HomeScreen
          workouts={workouts}
          catalog={catalog}
          choices={choices}
          scrollRef={scrollRef}
          onChoose={(change: Partial<HomeChoices>) => setChoices({ ...choices, ...change })}
          onOpen={(workout) => go({ screen: 'prestart', workout })}
          onHistory={() => go({ screen: 'history' })}
          onSettings={() => go({ screen: 'settings' })}
        />
      );
    // `PreStartFlow` monta da sé la sessione: le due schermate usano lo stesso elemento.
    case 'prestart':
    case 'session':
      return (
        <PreStartFlow
          workout={route.workout}
          exerciseOf={(id) => catalog[id]!}
          history={historyRepo}
          feedback={signals}
          onStart={() => go({ screen: 'session', workout: route.workout })}
          onExit={back}
          backRef={sessionBack}
        />
      );
    case 'settings':
      return (
        <SettingsScreen
          settings={settings}
          onChange={changeSettings}
          onExport={() => exportBackup(db, Date.now())}
          onImport={importData}
          onBack={back}
        />
      );
    case 'history':
      return <Placeholder title="Storico" onBack={back} />;
  }
}
