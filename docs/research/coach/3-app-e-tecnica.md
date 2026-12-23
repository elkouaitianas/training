# Coach a fotocamera: app esistenti e tecnica Android (23/12/2026)

Legenda: **[M]** misurato, **[P]** dichiarazione di produttore/autore, **[D]** deduzione mia, **NT** non trovato. Fonti senza data: consultate il 23/12/2026. Molte sono lette solo tramite estratti di ricerca (developers.google.com, developer.chrome.com, mhealth.jmir.org e altri non sono raggiungibili da questa sessione): ricontrollarle prima di decisioni costose.

## Le 5 conclusioni che contano
1. **Il prototipo si può fare come pagina web (PWA), senza app nativa.** Il dubbio è la qualità del riconoscimento e la velocità sul S25, che nessuna fonte misura. [D]
2. **S25: telefono in verticale, video 4:3, a 2-2,5 m** (2,5-3 m se Chrome ritaglia il campo). Il 16:9 orizzontale è la scelta peggiore per stare in piedi. [D, calcolo]
3. **Attenzione a MediaPipe web ≥1.0: invia metriche a Google** (`odml.pa.googleapis.com/v1/log`). Viola REQ-DATA-01. Usare 0.10.35 (non contiene quell'indirizzo) o bloccare la rete con CSP. [M, ispezione dei pacchetti npm]
4. **Contare con alta affidabilità non è scontato:** in uno studio 2026 squat e flessioni rilevati in media al 61%, meglio in diagonale/fronte a 180-200 cm, male a 360 cm. [M, altro sistema]
5. **Le app partono da pochi esercizi, calibrano l'inquadratura prima di contare e perdono fiducia quando smettono di contare senza dire perché.** [D, da recensioni sparse]

## S25: fotocamera e distanze
- Frontale unica 12 MP f/2.2, FOV 80° [P, [Samsung Mobile Press](https://www.samsungmobilepress.com/media-assets/galaxy-s25?tab=specs), 2025]; 26 mm equivalenti, fuoco fisso [[GSMArena](https://www.gsmarena.com/samsung_galaxy_s25-review-2794p5.php), 2025]. Le due cifre coincidono (80° è la diagonale). Non c'è un obiettivo frontale ultragrandangolare.
- Cosa espone Chrome sul S25 (`zoom`, risoluzioni, ritaglio): **NT**. Chrome Android ha il vincolo `zoom` ([web.dev](https://web.dev/articles/camera-pan-tilt-zoom)); il minimo va letto con `getCapabilities()`. L'"inquadratura automatica" Samsung può zoomare da sola nelle videochiamate ([forum, S25 Ultra](https://eu.community.samsung.com/t5/galaxy-s25-series/on-video-call-in-messenger-my-samsung-s25-ultra-front-camera/td-p/11908886), aneddoto): provarla spenta.

Calcolo [D]: campo pieno 4:3 = 67°×53°, 16:9 = 67°×41°. Persona 1,80 m; "margine" = 2,0 m inquadrati, "braccia/salto" = 2,4 m. Sdraiata = vista di lato. Valori in metri margine / braccia:

| Telefono, video | In piedi, a terra inclinato | In piedi, sollevato ~0,9 m | Sdraiata di lato |
|---|---|---|---|
| **Verticale 4:3** | 1,0 / 1,2 | 1,5 / 1,8 | 2,0 / 2,4 |
| Orizzontale 4:3 | 1,6 / 1,9 | 2,0 / 2,4 | 1,5 / 1,8 |
| Verticale 16:9 | 1,0 / 1,2 | 1,5 / 1,8 | 2,7 / 3,2 |
| Orizzontale 16:9 | 2,4 / 2,8 | 2,7 / 3,2 | 1,5 / 1,8 |

Se il browser ritaglia di 1,25x (ipotesi prudente, non verificata), verticale 4:3 diventa 1,5/1,7, 1,9/2,3, 2,5/3,0. L'effetto della prospettiva dal basso sull'accuratezza va provato contro il telefono sollevato. [D]

## 1. App esistenti
| App | Posizionamento e verifica | Feedback ed esercizi | Limiti, lamentele, stato |
|---|---|---|---|
| Kemtai (web) | ~2,4 m dal portatile; non parte finché non vede tutto il corpo | scheletro, correzioni, punteggio, conteggio; intensità regolabile | serve spazio, schermo troppo lontano, riposizionamenti, conteggio che si ferma (recensioni ~2021-22, es. [Tom's Guide](https://www.tomsguide.com/reviews/kemtai-app)) |
| Peloton IQ (10/2025) | camera grandangolare integrata; basta stare tutti nell'inquadratura [P] | conteggio, correzioni, pesi suggeriti; solo classi di forza compatibili ([annuncio](https://www.businesswire.com/news/home/20251001824619/en), 1/10/2025) | rip perse ogni tanto, peggio con buio, abiti larghi, spazi stretti (recensioni singole) |
| Peloton Guide | camera a 0,9-1,8 m, area 1,4×1,8 m | all'inizio senza conteggio | **vendite chiuse il 30/7/2025** "per concentrarsi su altro" ([Peloton Buddy](https://www.pelobuddy.com/guide-sale-ending/)) |
| Onyx | NT | conteggio a voce, correzioni | "non dice di riposizionarti, smette di contare", batteria; acquisita da Cure.fit nel 2021 ([YourStory](https://yourstory.com/2021/01/curefit-acquires-us-digital-fitness-company-onyx-computer-vision-tech)); stato odierno NT |
| Zing / Zenia | camera del telefono | conteggio e indicazioni base | peggiora con poca luce e telefono vicino (fonte debole); Zenia acquisita da Zing nel 2024 ([Tracxn](https://tracxn.com/d/companies/zenia/__gaMbnBmraARMw-kgEBCIXelysAuyE9xNohCC8Nx2iTA)) |
| Kaia | camera del telefono (riabilitazione) | Motion Coach | comprata da Sword (28/1/2026), in USA sostituita dalla piattaforma Sword ([ECO](https://econews.pt/2026/01/28/portuguese-sword-acquires-german-rival-kaia-for-285-million/)); ritiro della funzione NT |
| Tempo Move | sensore 3D iPhone | conta solo dentro le sue classi ([supporto](https://support.tempo.fit/support/solutions/articles/151000154714-3d-tempo-vision-form-feedback)) | niente Android per mancanza di sensore di profondità [P] |
| QuickPose (SDK) | riquadro da riempire, "Stand in view", per V-up "sulla schiena, di lato"; pollice alzato per confermare da lontano ([docs](https://docs.quickpose.ai/docs/MobileSDK/Features/Exercises/V-Ups)) | flessioni, jumping jack, squat, affondi, burpee, mountain climber, V-up... [P] | soprattutto iOS; prezzi NT |
| Sency (SDK) | prima calibra inclinazione del telefono, poi corpo nel riquadro; posizione `Floor`/`Elevated`; non conta se il telefono si muove ([npm](https://www.npmjs.com/package/@sency/react-native-smkit), 1.2.4, 11/2026) [P] | squat, flessioni, plank, skip e altri; feedback escludibili | nativo/React Native, con chiave e licenza: non usabile in PWA |

Demo open source da leggere (licenza da controllare): [repstate](https://github.com/montasim/repstate) (macchina a stati, benchmark), [pose-rep-counter](https://github.com/leonardo-carnevalli/pose-rep-counter) (angoli e voce), [mediapipe-samples-web](https://github.com/google-ai-edge/mediapipe-samples-web/blob/main/src/workers/pose-landmarker.worker.ts) (Worker). Freeletics: nessun conteggio a fotocamera né rimozione trovati. Recensioni degli store su larga scala: NT. Esercizi a terra: nessuna lamentela né misura specifica trovata; il silenzio non prova che funzionino.

**5 idee da copiare** [D]: (1) schermata di posizionamento in due passi, telefono poi corpo, con riquadro e conferma vocale, avvio solo a corpo intero; (2) numero detto a voce e cifra enorme: a 2-3 m il testo piccolo non si legge; verde/ambra per "ti vedo / non ti vedo"; (3) frase immediata "non ti vedo: fai un passo indietro / gira di lato" invece di smettere di contare; (4) istruzione di vista per esercizio (di lato, di fronte, diagonale); (5) comando a distanza (gesto o pausa automatica) e sospensione del conteggio se il telefono si muove.

**5 errori da evitare** [D]: (1) promettere tutti i 47 esercizi: partire da 3-4 e dichiarare gli altri "non contati"; (2) correzioni continue o sicure su pose incerte; (3) contare in silenzio senza mostrare lo stato del tracciamento; (4) richiedere più spazio di 2,5 m o di toccare il telefono durante la serie; (5) legare la funzione a un server, a un SDK a canone o a hardware che possono sparire.

## 2. Tecnica Android
- **Permesso.** Chrome offre "Consenti questa volta"; su desktop scade dopo 5 minuti senza uso della camera ([Chrome](https://developer.chrome.com/blog/one-time-permissions)); comportamento nella PWA installata Android: NT. Chiedere la camera su un tocco, gestire rifiuto e riassegnazione. [D]
- **Verticale/orizzontale.** Android può consegnare larghezza e altezza scambiate ([Chromium 40519078](https://issues.chromium.org/issues/40519078)): leggere `video.videoWidth/Height`, chiedere 1280×960 (4:3), provare `resizeMode:'none'`, non forzare l'orientamento (manifest già `any`). [D]
- **Luce.** Curva accuratezza/lux per BlazePose o MoveNet: **NT**. Con fuoco fisso e f/2.2 la sera conta il mosso nei salti: provare con una lampada sola. [D]
- **Schermo acceso.** Wake Lock da Chrome 84 [M, MDN compat data]; si perde a pagina nascosta e va richiesto di nuovo ([MDN](https://developer.mozilla.org/docs/Web/API/Screen_Wake_Lock_API)). `src/platform/wakeLock.ts` lo fa già.
- **Secondo piano.** Comportamento documentato per PWA Android: NT. Su `visibilitychange` fermare le tracce, mettere in pausa, riaprire al ritorno e gestire `mute`/`ended`. [D]
- **Calore e batteria, 20-30 min di posa:** **NT**. Da misurare: % batteria, ms di inferenza al minuto 1 e 30. Ridurre a 15-20 inferenze/s e spegnere la camera in riposo. [D]
- **Fluidità.** `detectForVideo` è sincrono: metterlo in un Web Worker (module worker, build `vision_wasm_module_internal`, presente in 0.10.35), passando `VideoFrame`/`ImageBitmap` e scartando i fotogrammi in eccesso. `requestVideoFrameCallback` (83), `OffscreenCanvas` (69), WebGPU (121); `MediaStreamTrackProcessor` solo sul thread principale in Chrome [M, compat data 8.1.14].
- **Peso.** Modello lite 5,8 MB, full 9,4, heavy 30,7; wasm 0.10.35 11,2 MB (3,3 compresso) [M]. L'app passa da 0,8 a ~18 MB su disco. Caricarlo su richiesta in una cache separata; il precache Workbox scarta di default i file >2 MiB [D, da conoscenza pregressa].
- **Privacy.** Nessuna immagine salvata: non usare `MediaRecorder` né `toDataURL`, fermare le tracce all'uscita, CSP `connect-src 'self'` (assente oggi), test che verifichi zero richieste di rete. La [nota MediaPipe](https://www.npmjs.com/package/@mediapipe/tasks-vision) (5/6/2026) dice che le immagini restano sul telefono, le metriche no. [P]

## Se la PWA non bastasse
| Strada | Guadagno | Costo |
|---|---|---|
| TWA | nessuno per l'inferenza: è Chrome [D] | pubblicazione/APK |
| Capacitor con sola WebView | nessuno, forse peggio ([discussione 2020](https://github.com/ionic-team/capacitor/discussions/3899), aneddoto) | basso |
| Capacitor + plugin nativo, o Kotlin con MediaPipe/ML Kit | Pixel 5: ~22-32 fps nativo contro ~11-12 web (BlazePose) ([PoseTracker](https://www.posetracker.com/compare/mediapipe-vs-movenet), sito di un concorrente, fonte debole; MoveNet TF.js ~34) | seconda base di codice o riscrittura, firma e aggiornamenti |

Sul S25 (molto più veloce di un Pixel 5) 15-20 inferenze/s nel browser sono plausibili [D]. Accuratezza nativa contro web a parità di modello: NT; il nativo aiuta la velocità, non garantisce il riconoscimento.

## Prototipo consigliato [D]
Pagina isolata in `prototypes/`, pose lite e full a confronto, solo **conteggio** (come chiesto): squat (diagonale), flessione o ponte glutei (di lato, a terra), affondo, skip. Mostra scheletro, contatore a voce, "non ti vedo", e un pannello con `getCapabilities()`, risoluzione, ms e fps. Prova: 3×10 per esercizio contate a mano; telefono a terra e sollevato; 2 e 2,5 m; giorno e sera; poi 20 minuti continui per batteria e calore. Soglia proposta: errore ≤1 ripetizione su 10 e ≥15 fps.

Riferimento studio: Oliosi et al., [JMIR mHealth 2026;14:e82412](https://mhealth.jmir.org/2026/1/e82412) (22 persone; 90-360 cm; MAE ~1,1 ripetizioni).
