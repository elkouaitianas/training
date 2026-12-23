# TECHNICAL ARCHITECTURE

Versione: **1.0 (APPROVATA, D-040/D-041)** · Data: 2026-12-21 · Autore: Opus (PM/Architect)
Base: `PRODUCT_REQUIREMENTS.md` v1.0, decisioni tecnologiche T1–T10 (D-010).

## 1. Principi

1. **Il dominio non dipende dall'interfaccia.** Modello, compilatore e motore del workout sono TypeScript puro: niente React, niente DOM, niente tempo reale. Si testano con un orologio finto.
2. **Il tempo non si accumula.** Lo stato del workout si ricava sempre da timestamp assoluti (REQ-RUN-10).
3. **Un solo modo di fare ogni cosa.** Un solo motore, un solo renderer della figura, un solo punto che traduce gli eventi in suoni.
4. **Dipendenze minime.** Runtime: `react`, `react-dom`, `dexie`. Tutto il resto è di sviluppo o di build.
5. **Ogni modulo ha un proprietario** (vedi `AGENT_WORKFLOW.md`) e un'interfaccia scritta qui.

## 2. Vista d'insieme

```mermaid
flowchart TB
  subgraph UI["ui/ (React)"]
    Screens["screens/<br/>Home · PreWorkout · Run · Pause · Summary<br/>Settings · History · Suggest"]
    Comp["components/ + theme/"]
  end
  Runner["runner/useWorkoutRunner<br/>(ciclo rAF, collega tutto)"]
  subgraph Domain["domain/ (TS puro)"]
    Model["model/ tipi + validatore"]
    Compiler["compiler/ workout → timeline"]
    Engine["engine/ macchina a stati"]
    Suggest["suggest/ Ho X minuti"]
  end
  Anim["animation/<br/>rig · IK · pose · Figure.tsx"]
  Feedback["feedback/<br/>suoni · voce · vibrazione · cues"]
  Platform["platform/<br/>wake lock · fullscreen · visibilità · clock"]
  Storage["storage/ Dexie<br/>impostazioni · storico · export/import"]
  Content["content/<br/>esercizi + workout (dati TS)"]

  Screens --> Runner
  Screens --> Comp
  Screens --> Anim
  Screens --> Storage
  Screens --> Suggest
  Runner --> Engine
  Runner --> Feedback
  Runner --> Platform
  Engine --> Compiler
  Compiler --> Model
  Suggest --> Compiler
  Content --> Model
  Anim --> Content
```

Regola delle dipendenze: le frecce vanno solo verso il basso. `domain/` non importa nulla dagli altri moduli. Una regola ESLint (`no-restricted-imports`) lo fa rispettare.

## 3. Struttura delle cartelle

```
/                         radice del repository
├─ docs/                  documentazione di progetto
├─ prototypes/            prototipi usa e getta (non toccare)
├─ tools/pose-editor/     editor di pose (solo sviluppo, REQ-ANI-05)
├─ public/                icone PWA, font
├─ src/
│  ├─ main.tsx            avvio
│  ├─ app/                App.tsx, navigazione tra schermate
│  ├─ domain/
│  │  ├─ model/           types.ts, validate.ts
│  │  ├─ compiler/        compile.ts, duration.ts
│  │  ├─ engine/          engine.ts, events.ts, selectors.ts
│  │  └─ suggest/         suggest.ts
│  ├─ content/
│  │  ├─ exercises/       un file per esercizio (dati + pose)
│  │  └─ workouts/        un file per workout
│  ├─ animation/          rig.ts, ik.ts, pose.ts, Figure.tsx, BreathCircle.tsx
│  ├─ feedback/           sounds.ts, voice.ts, haptics.ts, cues.ts
│  ├─ platform/           clock.ts, wakeLock.ts, fullscreen.ts, visibility.ts
│  ├─ runner/             useWorkoutRunner.ts
│  ├─ storage/            db.ts, settingsRepo.ts, historyRepo.ts, backup.ts
│  └─ ui/
│     ├─ theme/           tokens.css (scuro/chiaro), fonts.css
│     ├─ components/      IconButton, Button, Chip, Sheet…
│     └─ screens/         una cartella per schermata
├─ tests/e2e/             Playwright
└─ .github/workflows/     CI e deploy
```

Ogni cartella sotto `src/` ha un file `index.ts` che espone solo l'interfaccia pubblica.

## 4. Modello dati (`domain/model`)

```ts
type Level = "principiante" | "intermedio" | "avanzato";
type Category = "full-body" | "parte-alta" | "parte-bassa" | "core" | "cardio" | "mobilita";

interface Exercise {
  id: string;                 // "flessioni"
  name: string;               // "Flessioni"            (REQ-EX-05)
  spokenName: string;         // "Flessioni" | "Scuòt"  (REQ-AUD-02)
  description: string;
  muscles: string[];
  instructions: string[];
  commonErrors: string[];
  level: Level;
  secondsPerRep: number;      // ritmo stimato           (REQ-WK-05)
  easierId?: string; harderId?: string;
  measure?: "reps" | "time"; // l'unica misura sensata; se manca, entrambe
  animation: AnimationClip;   // pose chiave             (REQ-ANI-01)
}

type Step =
  | { kind: "reps"; exerciseId: string; reps: number }
  | { kind: "time"; exerciseId: string; seconds: number };

interface Block { rounds: number; steps: Step[]; restBetweenStepsSec: number; restBetweenRoundsSec: number; }

interface Workout {
  id: string; name: string; description: string;
  categories: Category[]; level: Level; equipment: "nessuna" | "tappetino";
  countdownSec: number;       // default 10  (REQ-WK-04)
  transitionSec: number;      // default 5
  blocks: Block[];
}
```

`validate(workout, catalog)` restituisce una lista di errori leggibili. Un workout non valido non entra mai nel motore.

Precisazioni della Fase 4 (task T-101): la forma esatta dei tipi è in `docs/tasks/T-101.md`. Rispetto a questo schema:
- `Exercise` ha anche `equipment` (serve per l'attrezzatura del workout, REQ-HOME-04).
- `AnimationClip` è un tipo di soli dati in `domain/model` (pose, ciclo, `repsPerCycle`, `mat`, `focus`), così il dominio non dipende da `animation/` (TD-04).
- Default e limiti min/max dei parametri (REQ-WK-04) sono in `domain/model/limits.ts`.
- Lo spazio tra due esercizi dura max(R, T): se R > T, riposo (R − T) + transizione T; altrimenti solo transizione T (T = `transitionSec`, 5 s di default).

## 5. Compilatore (`domain/compiler`)

Trasforma un `Workout` in una **timeline**: un array piatto di segmenti con durata fissa. Tutta la logica "cosa viene dopo" vive qui, non nel motore e non nell'interfaccia.

```ts
type SegmentKind = "countdown" | "exercise" | "transition" | "rest";
interface Segment {
  kind: SegmentKind;
  durationMs: number;         // per esercizi a reps: reps × Math.round(secondsPerRep × 1000)
  exerciseId?: string;        // esercizio corrente (exercise) o successivo (countdown, transition, rest)
  target?: { reps: number } | { seconds: number };
  round: number; roundsTotal: number; blockIndex: number; stepIndex: number;
}
function compile(workout: Workout, catalog: Catalog): Segment[];
function plannedDurationMs(timeline: Segment[]): number;   // REQ-WK-05
```

Regole di compilazione:

| Situazione | Segmenti prodotti |
|---|---|
| Inizio | `countdown` (countdownSec), mostra il primo esercizio |
| Tra due esercizi dello stesso giro, riposo 0 | `transition` (transitionSec) |
| Tra due esercizi, riposo R > 0 | `rest` (R − 5 s) + `transition` (5 s); se R ≤ 5: solo `transition` (REQ-RUN-07) |
| Tra due giri, riposo R | come sopra |
| Fine | nessun segmento: il motore emette `FINISHED` |

Esempio: Full Body, 2 giri di [Flessioni 10, Squat 10], riposo tra giri 30 s:

```
countdown 10s → Flessioni → transition 5s → Squat → rest 25s → transition 5s → Flessioni → transition 5s → Squat → fine
```

### 5.1 Livelli e varianti (`domain/levels`, T-908)

Funzioni pure, usate prima di `compile` e `suggest`. Una **scala** è la catena `easierId` / `harderId`; il validatore del catalogo chiede legami reciproci, senza cicli e con livello che non scende. `adaptWorkout(workout, { level, chosen }, catalog)` restituisce una copia del workout: per ogni passo usa la variante scelta dall'utente, altrimenti quella del suo livello (poi il livello più alto sotto, poi la più facile; a parità di livello la più vicina all'originale). Nello stesso blocco l'adattamento non crea doppioni. `Exercise.measure` indica l'unica misura sensata: se la variante non ammette quella del passo, la quantità si converte conservando la durata. Anche le ripetizioni che restano ripetizioni si ricalcolano dalla durata, a cicli interi della variante (D-077). Interfaccia: `scaleOf`, `easier`, `harder`, `choose`, `resolveExercise`, `adaptWorkout`.

## 6. Motore (`domain/engine`)

Macchina a stati **pura**: ogni funzione riceve lo stato e l'istante `now` (ms, monotono) e restituisce il nuovo stato più gli eventi da segnalare.

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> running: start(now)
  running --> paused: pause(now) / app in background
  paused --> running: resume(now)
  running --> running: tick(now) / skip / completeReps / restartSegment
  paused --> paused: skip / restartSegment
  running --> finished: ultimo segmento concluso
  running --> finished: end(now)
  paused --> finished: end(now)
  finished --> [*]
```

```ts
interface EngineState {
  status: "idle" | "running" | "paused" | "finished";
  timeline: Segment[];
  index: number;                 // segmento corrente
  segmentStartAt: number;        // istante (ms) in cui il segmento è (ri)partito
  pausedAt: number | null;
  activeMsBeforeSegment: number; // tempo attivo accumulato nei segmenti chiusi
  endedEarly: boolean;
}
type EngineEvent =
  | { type: "SEGMENT_STARTED"; index: number; segment: Segment }
  | { type: "COUNTDOWN_SECOND"; secondsLeft: 3 | 2 | 1 }
  | { type: "PAUSED" } | { type: "RESUMED" }
  | { type: "FINISHED"; completed: boolean };

function start(s, now): Result;   function tick(s, now): Result;
function pause(s, now): Result;   function resume(s, now): Result;
function skip(s, now): Result;    function restartSegment(s, now): Result;
function completeReps(s, now): Result;   function end(s, now): Result;
type Result = { state: EngineState; events: EngineEvent[] };

// Selettori (puri) per l'interfaccia
remainingMs(s, now); segmentProgress(s, now); workoutElapsedMs(s, now); currentRound(s);
```

Garanzie verificate dai test (REQ-RUN-10):
- il tempo residuo è `durationMs − (now − segmentStartAt)`: nessun contatore che si accumula;
- in pausa `now` non conta; alla ripresa `segmentStartAt` si sposta della durata della pausa;
- `tick` dopo un salto di tempo lungo attraversa più segmenti ed emette tutti gli eventi nell'ordine giusto;
- `COUNTDOWN_SECOND` si emette una sola volta per secondo, anche con tick irregolari.

## 7. Runner (`runner/useWorkoutRunner`)

L'unico pezzo che conosce il tempo reale. Ciclo:

```mermaid
sequenceDiagram
  participant RAF as requestAnimationFrame
  participant R as Runner
  participant E as Engine
  participant F as Feedback
  participant UI as Schermata
  RAF->>R: frame(t)
  R->>E: tick(state, clock.now())
  E-->>R: {state, events}
  R->>F: per ogni evento → suono / voce / vibrazione
  R->>UI: stato + selettori (rimanente, avanzamento, giro, tempo)
  Note over R: visibilitychange "hidden" → pause(now)  (REQ-RUN-14)
  Note over R: start → wakeLock + fullscreen; fine → rilascio
```

`clock.now()` = `performance.now()` in produzione, orologio finto nei test.

## 8. Animazione (`animation/`)

Porting in TypeScript del prototipo approvato (`prototypes/shared/figure.js`):
- `rig.ts`: proporzioni; `ik.ts`: cinematica inversa a 2 ossa; `pose.ts`: interpolazione, `arc`, `poseAt(clip, u)`, `bounds(clip)`.
- `Figure.tsx`: SVG stile gesso (REQ-ANI-02), colori dalle variabili di tema, ritmo = `secondsPerRep` (REQ-ANI-04).
- `BreathCircle.tsx`: respiro guidato 4 s + 4 s (REQ-RUN-07).
- Con "riduci animazioni" attivo: figura ferma sulla posa iniziale (REQ-NFR-05).

## 9. Feedback (`feedback/`)

- `sounds.ts`: set A · Classico, generato con Web Audio (stessi parametri del prototipo).
- `voice.ts`: Web Speech API, `lang = it-IT`, legge `spokenName`.
- `haptics.ts`: `navigator.vibrate`.
- `cues.ts`: **tabella unica** evento → segnale, filtrata dalle impostazioni:

| Evento motore | Suono | Voce | Vibrazione |
|---|---|---|---|
| `COUNTDOWN_SECOND` (3, 2, 1) | tick | — | breve |
| `SEGMENT_STARTED` exercise | go | — | lunga |
| `SEGMENT_STARTED` countdown | — | nome del primo esercizio (D-051) | — |
| `SEGMENT_STARTED` transition | end | nome dell'esercizio successivo | media |
| `SEGMENT_STARTED` rest | rest | "Riposo" | media |
| `FINISHED` completed | finish | "Allenamento completato" | lunga |

L'audio si attiva al tocco su **Inizia** (vincolo dei browser).

## 10. Persistenza (`storage/`)

Dexie (IndexedDB), schema v1:

| Tabella | Chiave | Contenuto |
|---|---|---|
| `settings` | `key` | tema, suoni, voce, vibrazione, livello, varianti scelte, ritmo |
| `history` | `++id`, indice `startedAt` | workoutId, nome, startedAt, durationMs, completed, giri completati |

All'avvio: `navigator.storage.persist()`. `backup.ts` esporta e importa JSON (REQ-DATA-02).

## 11. Interfaccia (`ui/`)

- Navigazione: stato interno di `App` + `history.pushState`, così il tasto Indietro di Android funziona. Nessuna libreria di routing.
- Temi: variabili CSS in `tokens.css` per `[data-theme="dark"|"light"]`; "Automatico" usa `prefers-color-scheme`.
- Browser minimo: Chrome 123 o successivo, per `light-dark()` (D-058). Senza preferenza del sistema, il tema automatico è scuro (D-059). Giro e tempo usano un colore attenuato opaco con contrasto ≥ 7:1 (D-057).
- Font: Big Shoulders Display, incluso nell'app (OFL), nessuna richiesta di rete.
- Colori e contrasti: quelli del prototipo `layout-lab-3` (D-037).

## 12. Build, CI e distribuzione

- `npm run lint | typecheck | test | test:e2e | build`.
- GitHub Actions su ogni PR: lint, typecheck, unit con copertura, E2E, build.
- Deploy su GitHub Pages da `main` (base `/training/`). **Azione dell'utente**: attivare Pages con sorgente "GitHub Actions" in Settings → Pages (da qui non posso cambiare le impostazioni del repository).
- PWA: `vite-plugin-pwa`, manifest, service worker con precache di tutto (offline completo).

## 13. Decisioni tecniche di questa fase (approvate, D-041)

| ID | Proposta | Motivo |
|---|---|---|
| TD-01 | Nessuna libreria di routing; navigazione interna + History API | Poche schermate; una dipendenza in meno |
| TD-02 | `fast-check` come dipendenza **di sviluppo** per test di proprietà del motore | Trova sequenze di azioni che rompono i timer; non finisce nell'app |
| TD-03 | Test visivi con screenshot Playwright della schermata di allenamento | Verifica automatica della corrispondenza col prototipo |
| TD-04 | Regola ESLint che impedisce a `domain/` di importare altri moduli | Mantiene il motore testabile e indipendente |
| TD-05 | App nella radice del repository; `prototypes/` resta come archivio | Struttura semplice per Vite e GitHub Pages |
