import { useRef, useState } from 'react';
import { CATALOG } from '../content';
import type { Catalog, Workout } from '../domain/model';
import { createFeedback, DEFAULT_FEEDBACK_SETTINGS, type Feedback } from '../feedback';
import { createHistoryRepo, openDatabase, type HistoryRepo } from '../storage';
import { HistoryScreen } from '../ui/screens/History';
import { BackButton, HOME_CHOICES, HomeScreen, type HomeChoices } from '../ui/screens/Home';
import { PreStartFlow } from '../ui/screens/PreStart';
import type { BackHandler } from '../ui/screens/Workout';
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
  const [historyRepo] = useState(() => history ?? createHistoryRepo(openDatabase()));
  // Le impostazioni salvate si collegano con la loro schermata (T-504).
  const [signals] = useState(
    () => feedback ?? createFeedback({ catalog, getSettings: () => DEFAULT_FEEDBACK_SETTINGS }),
  );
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
      return <Placeholder title="Impostazioni" onBack={back} />;
    case 'history':
      return (
        <HistoryScreen history={historyRepo} workouts={workouts} catalog={catalog} onBack={back} />
      );
  }
}
