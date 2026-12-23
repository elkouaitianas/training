# Modelli di posa nel browser, Android (Galaxy S25). Ricerca del 23/12/2026
Legenda: [M] misurato da qualcuno, [P] dichiarato dal produttore, [S] segnalazione di terzi (issue), [D] mia deduzione. URL consultati il 23/12/2026; blog TF, paper arXiv, Hugging Face, Ultralytics, YOLO26 e Sensors letti solo da estratti di ricerca (host non raggiungibili da qui).

## 5 conclusioni
1. **Primo da provare: MediaPipe Pose Landmarker full** (lite di riserva interna). È l'unica opzione pronta con talloni, punte, mani e 3D, pacchetto unico, Apache-2.0.
2. **Sull'S25 non fidarsi del delegate GPU**: errori aperti su Adreno 830 (S25) da marzo 2025, ultimo commento 21/12/2026 [S]. Partire con `delegate: "CPU"` e provare la GPU a parte.
3. **`tasks-vision` 1.x (anche 1.5.0) invia metriche d'uso a Google** e non c'è un modo ufficiale di spegnerle. Per "tutto sul telefono" fissare **0.10.35** (verificato nel pacchetto: nessun endpoint di log).
4. **Nessuna misura pubblica di fps di posa nel browser su S25 o Snapdragon 8 Elite**: non trovata. Va misurata nel prototipo.
5. **Posizioni sdraiate, prone, a testa in giù: nessun dato specifico per nessun modello.** È il rischio vero, ed è ciò che il prototipo deve verificare. Riserva: **MoveNet (Thunder, poi Lightning)**.

## Confronto
| Modello | Punti / 3D | Mani, talloni/punte | Download per offline (gzip) | Licenza codice / pesi | Stato |
|---|---|---|---|---|---|
| MediaPipe lite/full/heavy | 33; x,y + z non metrica e world | sì / sì | runtime 0.10.35 circa 3,4 MB (1.5.0 circa 4,0) + modello 5,0 / 8,4 / 28,5 MB [M: misurato sui file] | Apache-2.0 / Apache-2.0 (model card) | attivo (1.5.0 del 18/12/2026); pesi del 2023 |
| MoveNet Lightning/Thunder (TF.js) | 17; solo 2D | no / no | TF.js+WebGL circa 0,3 MB [M] + 4,8 / 12,6 MB FP16 [P, 2021] | Apache-2.0 / Apache-2.0 (model card) | fermo: pose-detection 2.1.3 (08/2023), tfjs 4.22.0 (10/2024) |
| RTMPose t/s/m (ONNX Runtime Web 1.31.1) | 17 o 26 (Halpe26); 2D | no / sì con Halpe26 | runtime 3,8 (WASM) / circa 7 MB (WebGPU) [M] + pesi circa 4 byte/parametro (t 13, s 22 MB FP32) [D] + rilevatore persona | Apache-2.0 / pesi nel repo mmpose, licenza dei dati di addestramento non verificata | runtime attivo; nessuna pipeline web matura |
| RTMO s | 17; 2D, stadio unico | no / no | peso non trovato; ingresso 640 | come sopra | come sopra |
| YOLO26n-pose | 17; 2D | no / no | circa 7 MB fp16 (export di terzi) | **AGPL-3.0 codice e pesi** (o licenza a pagamento) | attivo |
| ViTPose (transformers.js 4.3.2) | 17 (varianti di più) | no nella base | base circa 344 MB; small: peso non trovato | Apache-2.0 la libreria; pesi non verificati | troppo pesante [D] |

Note: [MoveNet nel blog TF](https://blog.tensorflow.org/2021/05/next-generation-pose-detection-with-movenet-and-tensorflowjs.html) (pesi), [ViTPose ONNX](https://huggingface.co/onnx-community/vitpose-base-simple/tree/main/onnx), [YOLO26 licenza](https://docs.ultralytics.com/models/yolo26), [YOLO26 ONNX di terzi](https://huggingface.co/Younicorn/yolo26n-pose-ONNX). YOLO e ViTPose sono scartati.

## Velocità (fps)
- **TF.js WebGL, Pixel 5** (chip molto più lento dell'S25) [M, produttore]: MoveNet Lightning 34, Thunder 12; [BlazePose TF.js](https://github.com/tensorflow/tfjs-models/tree/master/pose-detection/src/blazepose_tfjs) 12 / 11 / 5 (ordine lite/full/heavy, non etichettato). [Tabella MoveNet](https://github.com/tensorflow/tfjs-models/tree/master/pose-detection/src/movenet). Nessun dato WASM su telefono. Il BlazePose TF.js non è il runtime Tasks: non trasferire i numeri.
- **MediaPipe nativo, Pixel 3, non browser** [P]: lite 44/49 (CPU/GPU), full 18/40, heavy 4/19 ([model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf), 04/2021).
- **RTMPose**, Snapdragon 865, ncnn nativo [P]: t 9 ms, s 14 ms, m 26 ms, solo la rete ([README](https://github.com/open-mmlab/mmpose/blob/main/projects/rtmpose/README.md)). RTMO: solo GPU V100.
- **Snapdragon 8 Elite, browser**: per la posa non trovato. WebGPU, MediaPipe Tasks: il percorso GPU del web è WebGL2, non WebGPU [S].
- [D] Sull'S25 mi aspetto che full su CPU basti per contare (servono circa 15 fps per i movimenti rapidi come mountain climber e skip), ma è da misurare. Il WASM di `tasks-vision` non ha una variante multithread nel pacchetto [M].

## Precisione pubblicata (non confrontabile tra modelli)
- MediaPipe, PCK@0.2, foto da fotocamera posteriore [P]: lite 87,0, full 91,8, heavy 94,2. Su yoga/HIIT, mAP: lite 45/54, full 63/68, heavy 68/74 (pagina BlazePose TF.js sopra).
- MoveNet, mAP su set fitness/yoga/danza [P]: Lightning circa 88-90, Thunder circa 92-94; COCO persona singola circa 65-67 / 77-79 ([model card](https://storage.googleapis.com/movenet/MoveNet.SinglePose%20Model%20Card.pdf)).
- RTMPose AP COCO [P]: t 68,5, s 72,2, m 75,8. Halpe26 PCK@0.1: t 91,9, s 93,0.
- Confronto indipendente su Raspberry Pi 4, riabilitazione: BlazePose full errore angolare 8,7-8,9 gradi, MoveNet Lightning INT8 e YOLO26n peggiori in pixel ([Sensors 2026](https://www.mdpi.com/1424-8220/26/24/7836), letto solo dall'estratto di ricerca; niente esercizi a terra).

## Sdraiati, a testa in giù, di lato
- MediaPipe [P, model card]: fuori ambito **testa non visibile**, persona oltre 4 m, più persone; "sensibile a posizione del volto, scala e orientamento". Il rilevatore parte dal volto/busto e ruota il ritaglio secondo l'asse anche-spalle ([paper](https://arxiv.org/pdf/2006.10204)). [D] A rischio: cane a testa in giù, bruco, child's pose, supini visti dai piedi, superman. Con il tracciamento attivo, entrare nella posizione partendo in piedi può aiutare.
- MoveNet [P]: addestrato anche su fitness e yoga; consigliato a **0,9-1,8 m** (l'uso previsto è a 2-3 m), una persona; predice anche i punti occlusi (soglia consigliata 0,3). Su sdraiati/capovolti: non trovato.
- RTMPose, YOLO: non trovato. [D] RTMPose dipende dal rilevatore di persona.
- [D] Di lato e telefono a terra: per contare conviene la vista laterale per gli esercizi a terra; l'inquadratura va testata per esercizio.

## Uso pratico: Worker, offline, privacy, problemi S25
- **Worker**: MediaPipe funziona in un module worker solo con `forVisionTasks(percorso, true)` (altrimenti "ModuleFactory not set") [S]; `detectForVideo` è sincrono, quindi il Worker serve. TF.js (WebGL con OffscreenCanvas) e ONNX Runtime Web funzionano in Worker [D, non verificato qui].
- **Offline**: servire da sé WASM e modello (in 1.5.0 senza `basePath` scarica da gstatic.com) e metterli nella cache del service worker. L'app passa da 0,8 MB a circa 9-13 MB: conviene scaricarli solo all'attivazione del Coach [D].
- **Telemetria**: assente in 0.10.35, presente in 1.0.0, 1.0.1, 1.1.0, 1.2.0, 1.4.0, 1.5.0 [M]; va a `odml.pa.googleapis.com/v1/log`. Il maintainer: nessuna API per disattivarla; compilare da sé o bloccare l'host ([#6291](https://github.com/google-ai-edge/mediapipe/issues/6291), 07/2026; [#6407](https://github.com/google-ai-edge/mediapipe/issues/6407), aperto 16/11/2026). [D] Un CSP in `<meta>` non copre di norma un worker caricato da URL.
- **Novità 1.x** ([release](https://github.com/google-ai-edge/mediapipe/releases)): punteggio "presence" per punto (1.1.0), niente più build senza SIMD (1.2.2), maschere float (1.3.0), Cross-Origin Storage opzionale (1.4.0-1.5.0). Nessun nuovo modello di posa citato. Con 0.10.35 si perde poco per questo uso [D].
- **GPU su S25** ([#5908](https://github.com/google-ai-edge/mediapipe/issues/5908), 03/2025-12/2026): aperto; riguarda Face Landmarker e, in un commento, Pose. Un utente dice che CPU risolve, un altro (S22 Ultra, Pose) che no. Nessuna versione corretta confermata.
- **LiteRT.js 2.6.0** (alternativa per eseguire i .tflite in WebGPU): output errato dopo la prima inferenza su Adreno 830 ([#8065](https://github.com/google-ai-edge/LiteRT/issues/8065)); correzione confermata a dicembre in ml-drift, non verificata in un rilascio npm. Richiederebbe inoltre di riscrivere la pipeline (rilevatore, ritaglio, decodifica) [D]. Secondo la stessa issue ONNX Runtime Web è stabile su quel dispositivo (modello non di posa).
- **Novità 2026**: non ho trovato un nuovo modello di posa per browser, con pesi aperti e licenza permissiva, che superi questi. Ricerca non esaustiva.

## Raccomandazione
1. **Primo**: MediaPipe `tasks-vision@0.10.35`, **full**, CPU, `VIDEO`, 1 persona, in un Worker; selettore lite/full/heavy e CPU/GPU; mostrare fps, visibility/presence.
2. **Riserva**: **MoveNet Thunder** su TF.js (integrazione breve, famiglia diversa: utile dove MediaPipe perde la testa); Lightning se lento. Limiti: niente piedi (polpacci e camminata sui talloni deboli), libreria ferma.
3. Solo se entrambi falliscono a terra: RTMPose Halpe26 (s) con ONNX Runtime Web (più lavoro).

**Test minimo** [D]: sull'S25, 6 casi difficili (squat, flessioni di lato, crunch/dead bug supino, superman, cane a testa in giù, mountain climber), a terra e rialzato, confrontando ripetizioni contate e vere, con fps e telefono caldo dopo 10 minuti. Se si registra un video di prova, resta sul telefono e permette di confrontare i modelli sugli stessi fotogrammi.
