# TECHNOLOGY OPTIONS – Fase 1

Data: 2026-12-20 · Autore: Agente Opus (PM/Architect) · Stato: **APPROVATO (D-010)** · T7 in attesa dell'esito dello spike (D-013)

Vincoli già approvati: uso personale (D-001), Android (D-002), dati locali (D-003), UI italiana (D-004),
animazioni stilizzate (D-005), livello misto (D-006), repo pubblico (D-007).

Legenda complessità: Bassa / Media / Alta. Costi: in denaro e/o in tempo di sviluppo.

---

## T1 – Tipo di applicazione e piattaforma

| Opzione | Vantaggi | Svantaggi | Complessità | Costi |
|---|---|---|---|---|
| **A. PWA (web app installabile)** | Un solo codice per Android, tablet, PC e monitor; installabile da Chrome con icona e fullscreen; offline; aggiornamenti immediati; nessuno store | Audio/timer limitati quando lo schermo è spento (mitigato con Wake Lock, vedi T6); nessun accesso a servizi nativi in background | Bassa | 0 € |
| **B. PWA + wrapper Capacitor (APK)** | Stesso codice di A; aggiunge plugin nativi (keep-awake, TTS nativo, notifiche, servizio in background); APK installabile senza store | Toolchain Android (Gradle, SDK) da gestire; build più lente | Media | 0 € (sideload) |
| **C. React Native / Expo** | Esperienza nativa, background affidabile | Uso su PC/monitor meno naturale; animazioni SVG da ripensare; più tempo | Media-Alta | 0 € |
| **D. Flutter** | Ottime animazioni e performance | Nuovo linguaggio (Dart); web meno maturo | Media-Alta | 0 € |
| **E. Kotlin nativo (Jetpack Compose)** | Massima integrazione Android | Solo Android: niente PC/monitor | Alta | 0 € |

**Impatto futuro**: A consente il passaggio a B senza riscrivere nulla (Capacitor incapsula la stessa web app).

**Raccomandazione: A (PWA)**, con B come piano di riserva se emergono limiti concreti su Android.

---

## T2 – Frontend (framework e linguaggio)

| Opzione | Vantaggi | Svantaggi |
|---|---|---|
| **React + TypeScript + Vite** | Ecosistema più ampio; molto noto agli agenti sviluppatori (meno errori); ottimi strumenti di test | Runtime ~45 KB gz; più boilerplate |
| Svelte 5 + TypeScript + Vite | Bundle molto piccolo; codice conciso; animazioni integrate | Ecosistema più piccolo; meno esempi |
| Vue 3 + TypeScript + Vite | Equilibrato, buona documentazione | Nessun vantaggio decisivo qui |
| TypeScript senza framework | Zero dipendenze | Gestione UI e stato manuale, più codice e più bug |

Gestione dello stato: `useReducer` + Context per l'app; il **motore del workout è TypeScript puro**,
indipendente dal framework (testabile e riutilizzabile anche con B/C/D). Nessuna libreria esterna di stato (es. XState, Redux).

**Raccomandazione: React + TypeScript (strict) + Vite.**

---

## T3 – Backend

| Opzione | Note |
|---|---|
| **Nessun backend** | Coerente con D-003. Zero costi e manutenzione |
| Supabase / Firebase | Utile solo per sync/account: oggi fuori scope |
| API propria (Node) | Non giustificata |

**Raccomandazione: nessun backend.** L'architettura isola la persistenza dietro un'interfaccia (`Repository`) per poter aggiungere un backend in futuro.

---

## T4 – Persistenza dei dati locali

| Opzione | Vantaggi | Svantaggi |
|---|---|---|
| localStorage | Semplicissimo | Max ~5 MB, sincrono, solo stringhe: inadatto allo storico |
| **IndexedDB tramite Dexie** (~25 KB gz) | Strutturato, query, migrazioni di schema, adatto a storico e workout personalizzati | Una dipendenza |
| IndexedDB tramite `idb` (~1 KB) | Minimale | Migrazioni e query da scrivere a mano |
| SQLite WASM (OPFS) | SQL completo | Pesante (~1 MB), complesso, eccessivo |

Rischi comuni: il browser può cancellare i dati se lo spazio scarseggia. Mitigazioni:
`navigator.storage.persist()` all'installazione + **esportazione/importazione JSON** come backup manuale.

**Raccomandazione: Dexie + richiesta di storage persistente + export/import JSON.**
Le impostazioni semplici (volume, voce on/off) possono stare nello stesso database.

---

## T5 – Modello dati dei workout

Proposta di architettura (indipendente dalla tecnologia):

1. **Catalogo esercizi**: id, nome IT, descrizione, muscoli, istruzioni, errori comuni, difficoltà, varianti più facili/difficili, riferimento all'animazione, eventuale tempo stimato per ripetizione.
2. **Definizione workout**: metadati (nome, durata, livello, categorie, attrezzatura) + **blocchi** (es. circuito) con numero di round, elenco di **step** (`reps` oppure `time`), pause tra esercizi, pausa tra round, transizioni.
3. **Compilatore**: trasforma la definizione in una **timeline piatta di segmenti** (`PREPARE`, `EXERCISE`, `TRANSITION`, `REST`, `FINISH`). La durata prevista si calcola dalla timeline.
4. **Motore**: esegue la timeline (vedi T6).

| Opzione formato | Vantaggi | Svantaggi |
|---|---|---|
| **File TypeScript tipizzati nel repo** (workout predefiniti) + IndexedDB (personalizzati) | Errori rilevati in compilazione; nessuna dipendenza | Validazione a runtime solo per import JSON |
| JSON + schema Zod | Validazione forte ovunque | +13 KB, duplicazione tipi/schema |

**Raccomandazione: dati predefiniti in TypeScript; validatore leggero scritto a mano per l'import JSON** (Zod solo se la validazione diventa complessa).

---

## T6 – Timer e motore del workout (parte critica)

| Opzione | Vantaggi | Svantaggi |
|---|---|---|
| `setInterval` che decrementa un contatore | Semplice | **Accumula deriva**; si blocca/rallenta in background: errato |
| **Timestamp assoluti** (`performance.now()`/`Date.now()`) + stato derivato | Nessuna deriva: lo stato è funzione di (timeline, eventi, istante attuale); in background si riallinea al ritorno; testabile con orologio finto | Richiede progettazione accurata |
| Timer in Web Worker | Meno rallentato in background | Non risolve la deriva da solo; complessità aggiuntiva |

Progetto proposto:
- Motore come **macchina a stati pura**: `state = reduce(state, event)` con eventi `START, TICK(now), PAUSE, RESUME, SKIP, RESTART_EXERCISE, SKIP_REST, COMPLETE_REPS, END`.
- Il tempo trascorso si calcola come somma di intervalli attivi (le pause non contano). Nessun decremento incrementale.
- La UI aggiorna lo schermo con `requestAnimationFrame`/250 ms; su `visibilitychange` riallinea subito.
- **Screen Wake Lock API** (supportata da Chrome Android) per tenere lo schermo acceso durante il workout: evita quasi del tutto il problema del background.
- Test unitari con orologio simulato su tutte le sequenze (pausa durante transizione, skip durante rest, ecc.).

**Raccomandazione: timestamp assoluti + macchina a stati pura + Wake Lock.** Nessuna dipendenza.

> Nota per la Fase 2: negli esercizi **a ripetizioni** l'app non può sapere da sola quando hai finito.
> Opzioni: (a) tocco su un pulsante grande/su tutto lo schermo, (b) avanzamento automatico con tempo stimato per ripetizione, (c) entrambi configurabili. Sarà una delle domande dei requisiti.

---

## T7 – Animazioni degli esercizi (parte critica)

Criteri: qualità, fluidità, integrazione, peso, performance, riuso, licenza, facilità di aggiungere esercizi.

| Opzione | Qualità | Fluidità/Perf. | Peso per esercizio | Riuso / scalabilità | Licenza | Aggiungere esercizi |
|---|---|---|---|---|---|---|
| **1. Figura SVG "a scheletro" parametrica** (rig unico; ogni esercizio = 2–6 pose chiave di angoli articolari, interpolate) | Stilizzata, coerente | Ottima (SVG + rAF) | ~1–3 KB (JSON) | **Massimo**: un solo renderer, colori/tema/velocità controllabili, sincronizzabile col ritmo | Nostra | Definire pose; con un editor di pose interno: minuti per esercizio |
| 2. Lottie (lottie-web / dotLottie) | Alta | Buona | 20–100 KB + player ~150–250 KB | Basso: ogni file è a sé | Asset LottieFiles: licenze varie, **stili incoerenti tra autori**, copertura esercizi incompleta | Serve After Effects o acquisto |
| 3. Rive (rig con state machine) | Alta | Ottima | Un file con tutte le animazioni; runtime WASM ~100–200 KB | Alto (un rig, molte animazioni) | Editor proprietario (piano gratuito limitato) | Animazione manuale nell'editor |
| 4. GIF / immagini da dataset (es. *free-exercise-db*, *wger*, ExerciseDB) | Realistica | GIF a scatti; JPG statici | 100 KB–2 MB | Nullo | Variabile: da pubblico dominio a copyright; **da verificare caso per caso**; spesso solo 2 foto statiche, orientate alla palestra | Dipende dal dataset |
| 5. Video brevi in loop (MP4/WebM) | Massima | Buona | 200 KB–1 MB | Nullo | Da produrre o licenziare | Registrare e montare ogni video |
| 6. 3D (three.js + animazioni tipo Mixamo) | Alta | Pesante su telefono | Modello MB + libreria ~600 KB | Medio | Termini Adobe/Mixamo; poche animazioni fitness | Alta competenza 3D |
| 7. Solo animazioni CSS su SVG disegnati | Media | Ottima | Piccolo | Basso: ogni esercizio è codice a sé | Nostra | Lento, manuale |

**Acceleratore opzionale per l'opzione 1**: generare le pose chiave da un video di te che esegui l'esercizio,
usando una libreria di *pose estimation* (es. MediaPipe Pose) **solo come strumento di sviluppo**, non nell'app.
Da valutare dopo il prototipo.

Limiti dell'opzione 1: vista 2D (quasi sempre laterale; alcuni esercizi richiedono vista frontale, es. jumping jack, affondi laterali);
movimenti complessi (burpee) richiedono più pose; aspetto volutamente semplice.

**Raccomandazione: opzione 1 (figura SVG parametrica)**, validata da un **prototipo (spike) su 3 esercizi**
(push-up, squat, un esercizio core in sostituzione dell'ab wheel) prima di approvarla definitivamente.
Se la qualità non ti convince, il ripiego è l'opzione 3 (Rive).

---

## T8 – Audio e feedback

| Opzione | Vantaggi | Svantaggi |
|---|---|---|
| **Web Audio API (beep generati)** | Zero file, latenza minima, offline | Solo suoni semplici |
| File audio (mp3/ogg) | Suoni curati | Asset da scegliere (licenze), peso |
| **Web Speech API – sintesi vocale it-IT** | Voce italiana gratuita, offline se la voce è installata su Android; testi dinamici ("Prossimo: Squat") | Qualità della voce dipende dal dispositivo |
| Voce preregistrata | Qualità costante | Molti file, lavoro manuale |
| **Vibration API** | Feedback tattile su Android | Inutile se il telefono è appoggiato lontano |

Nota Android: l'audio si sblocca solo dopo un gesto dell'utente; il tocco su START è sufficiente.

**Raccomandazione: beep Web Audio (ultimi 3 secondi, cambio fase) + sintesi vocale italiana opzionale + vibrazione opzionale**, tutti disattivabili nelle impostazioni.

---

## T9 – Responsive design e stile

| Opzione | Vantaggi | Svantaggi |
|---|---|---|
| **CSS moderno + CSS Modules** (variabili CSS, Grid, `clamp()`, container queries) | Zero dipendenze, supportato nativamente da Vite | Più CSS da scrivere |
| Tailwind CSS | Veloce da scrivere, coerente | Dipendenza di build; markup verboso |
| Libreria UI (MUI, Chakra) | Componenti pronti | Pesante, look generico, poco "sportivo" |

Layout del workout: verticale (telefono in mano/appoggiato) e **orizzontale** (telefono appoggiato, tablet, monitor via cavo o trasmissione schermo).
Testo e timer dimensionati sulla finestra (`clamp`, unità `vmin`) per la leggibilità a distanza; tema scuro ad alto contrasto; **Fullscreen API**.

**Raccomandazione: CSS moderno + CSS Modules, tema scuro, due layout (portrait/landscape).**

---

## T10 – Distribuzione, qualità e test

| Area | Opzioni | Raccomandazione |
|---|---|---|
| Hosting | **GitHub Pages** (gratis, HTTPS, repo pubblico), Netlify/Vercel/Cloudflare Pages, solo locale | GitHub Pages con deploy automatico da GitHub Actions |
| PWA | `vite-plugin-pwa` (Workbox) vs service worker scritto a mano | `vite-plugin-pwa` (dipendenza di sola build) |
| Test unitari | **Vitest** vs Jest | Vitest (integrato con Vite) |
| Test componenti | React Testing Library | Sì |
| Test end-to-end | **Playwright** vs Cypress | Playwright (emulazione Android, già disponibile nell'ambiente) |
| Qualità codice | ESLint + Prettier + TypeScript strict | Sì |
| CI | GitHub Actions: lint, typecheck, test, build su ogni PR | Sì |

Costo totale stimato: **0 €**.

---

## Riepilogo raccomandazioni

| ID | Area | Raccomandazione |
|---|---|---|
| T1 | Piattaforma | PWA (Capacitor come riserva) |
| T2 | Frontend | React + TypeScript strict + Vite; motore in TS puro |
| T3 | Backend | Nessuno |
| T4 | Persistenza | IndexedDB con Dexie + storage persistente + export/import JSON |
| T5 | Modello dati | Catalogo + workout a blocchi → timeline compilata; dati predefiniti in TS |
| T6 | Timer | Timestamp assoluti + macchina a stati pura + Wake Lock |
| T7 | Animazioni | Figura SVG parametrica, previo prototipo su 3 esercizi (ripiego: Rive) |
| T8 | Audio | Beep Web Audio + voce italiana opzionale + vibrazione opzionale |
| T9 | Stile | CSS Modules, tema scuro, layout portrait/landscape, fullscreen |
| T10 | Distribuzione/test | GitHub Pages + Actions; Vitest, Testing Library, Playwright; ESLint/Prettier |

Dipendenze runtime previste: `react`, `react-dom`, `dexie`. Tutto il resto è solo di sviluppo/build.
