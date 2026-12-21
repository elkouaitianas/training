import { useRef, useState } from 'react';
import type { Catalog, Workout } from '../domain/model';
import { BackButton, HOME_CHOICES, HomeScreen, type HomeChoices } from '../ui/screens/Home';
import { useNavigation } from './navigation';

// Il catalogo è vuoto fino a T-702 (esercizi) e T-703 (workout): qui si collegano i dati.
const NO_WORKOUTS: readonly Workout[] = [];
const NO_CATALOG: Catalog = {};

export interface AppProps {
  workouts?: readonly Workout[];
  catalog?: Catalog;
}

interface PreStartSlotProps {
  /** Workout scelto: una scheda, oppure la proposta di "Ho X minuti" (D-062). */
  workout: Workout;
  catalog: Catalog;
  /** Ritorno alla home. */
  onExit: () => void;
}

/** Punto di aggancio di T-503: il PM sostituisce il contenuto con `PreStartFlow`. */
function PreStartSlot({ workout, onExit }: PreStartSlotProps) {
  return <Placeholder title={workout.name} onBack={onExit} />;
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

export function App({ workouts = NO_WORKOUTS, catalog = NO_CATALOG }: AppProps) {
  const { route, go, back } = useNavigation();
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
    // `PreStartFlow` monta da sé la sessione: le due schermate usano lo stesso aggancio.
    case 'prestart':
    case 'session':
      return <PreStartSlot workout={route.workout} catalog={catalog} onExit={back} />;
    case 'settings':
      return <Placeholder title="Impostazioni" onBack={back} />;
    case 'history':
      return <Placeholder title="Storico" onBack={back} />;
  }
}
