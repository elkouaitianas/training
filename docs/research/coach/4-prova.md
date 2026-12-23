# Prova pratica: MediaPipe Pose Landmarker sui nostri esercizi (23-12-2026)

## Le 5 conclusioni che contano
1. **A terra funziona, se l'immagine è buona.** Su 19 foto reali (una per posa, di lato o 3/4, ben illuminate, persona grande): full e heavy corrette 19/19, lite 16/19 (ponte, dead bug, mountain climber parziali). Nessuna mancata.
2. **Di fronte è il punto debole** (indizio, 3 casi). Cobra e cane a testa in giù visti di fronte (sintetiche): parziali con tutti i modelli. Squat filmato di fronte: rilevato bene, ma l'angolo 2D del ginocchio scende solo a 110-127 gradi e il contatore lo perde. Scegliere la vista laterale.
3. **Contare è fattibile di lato:** squat 10/10 e flessioni 10/10 con tutti e tre i modelli, su video casalinghi in controluce. Le soglie contano: per le flessioni con 90/160 gradi il conteggio crolla a 2-4.
4. **In video l'inseguimento può restare "incastrato".** Dopo uno stacco (plank, poi ponte) lite e heavy hanno disegnato scheletri assurdi sul ponte; riavviando dallo stesso punto, 34/34 fotogrammi hanno testa e piedi al posto giusto. La `visibility` non lo segnala (0,89 contro 0,89 con lite). Serve un controllo di plausibilità con riavvio.
5. **Distanza e buio pesano più del modello.** Persona alta circa 28% del fotogramma: 25/25. Circa 16%: 2-3 pose perse. Immagine molto scura: 8-9 pose su 25 perse. La rotazione di 90 gradi non serve.

**Prossimo prototipo (mia deduzione):** pagina con camera dal vivo, modello full (lite come ripiego), scheletro e contatore per squat e flessioni di lato, guida all'inquadratura, riavvio dell'inseguimento. Da misurare sul telefono: fotogrammi al secondo, buio, distanza reale.

## Metodo
`@mediapipe/tasks-vision` 1.5.0 (npm), modelli float16 `latest` da https://storage.googleapis.com/mediapipe-models/pose_landmarker/ . Chromium headless (Playwright), WASM su CPU, `numPoses` 1. Foto in modo IMAGE, video in modo VIDEO a 10 fps. **Giudizio a occhio mio, senza punti di riferimento annotati**: C = articolazioni principali del lato visibile al posto giusto; P = una o più sbagliate o non verificabili.

## Risultati per posa (lite / full / heavy)
| Posa | L F H | Nota |
|---|---|---|
| Plank; flessioni alta e bassa | C C C | |
| Crunch; bicicletta; crunch inverso | C C C | il crunch inverso sta per "sollevamento gambe" |
| Ponte | **P** C C | lite: ginocchio e anca bassi |
| Ponte su una gamba; V-up | C C C | |
| Dead bug | **P** C C | lite: gambe sbagliate |
| Superman; gatto-mucca; bambino; bruco | C C C | |
| Mountain climber | **P** C C | lite: piede avanzato in aria |
| Slancio in quadrupedia (simile a bird dog) | C C C | non è un bird dog vero |
| Squat su e giù; split squat | C C C | |
| Cane in giù di lato* / di fronte* | C C C / **P P P** | di fronte le gambe sono coperte |
| Cobra di lato* / di fronte* | C C C / **P P P** | di fronte: anche disegnate nel petto |
| Guerriero III* (2 immagini) | C C C; **P** C C | |

\* immagine sintetica (render 3D): vale meno di una foto.
**Nessun materiale (quindi non provati):** hollow hold, barchetta, affondi (anche saltati, basso), burpee (file mancanti), calciata, camminata talloni, cerchi braccia, marcia e skip, mezza spaccata, nuoto da proni, polpacci, stacco su una gamba, sollevamento gambe vero, bird dog vero; varianti pike, pseudo planche, sulle ginocchia, plank inverso o con tocco, squat con salto o del gambero. Nessuna posa dinamica veloce (salti) è stata provata.

**Rotazione ±90 gradi** (20 pose a terra): con full e heavy non c'era nulla da correggere; con lite ha sistemato solo il dead bug, e in un solo verso.

## Degradazioni artificiali (stesse 25 immagini)
"Accordo" = articolazioni che restano vicine (entro un quarto di busto) a quelle dello stesso modello sull'originale. Non è accuratezza, e i bordi aggiunti sono artificiali.
| Condizione | Rilevate L / F / H | Accordo (sui soli rilevati) L / F / H |
|---|---|---|
| Fotogramma verticale 9:16 | 24 / 25 / 25 | 95 / 96 / 97% |
| Soggetto al 60% (in piedi circa 28% del fotogramma) | 25 / 25 / 25 | 95 / 98 / 99,6% |
| Soggetto al 35% (circa 16%) | 22 / 22 / 23 | 81 / 82 / 85% |
| Luminosità 20% più rumore | 16 / 16 / 17 | 87 / 93 / 87% |

Al 35% si perdono tra l'altro il plank (tutti) e lo squat in piedi.

## Video e contatore
Angolo (gomito, ginocchio o anca), mediana su 3 fotogrammi, isteresi; per flessioni e squat filtro sull'inclinazione del busto. Verità contata da me a 2-3 fotogrammi al secondo.
| Video | Vere | L / F / H | Soglie e sensibilità |
|---|---|---|---|
| Squat di lato, casa | 10 | 10 / 10 / 10 | 110-155; identico con 5 coppie di soglie |
| Flessioni di lato, casa | 10 | 10 / 10 / 10 | 100-150; 4 coppie su 5 danno 10, la 90-160 dà 2-4 |
| Flessioni, palestra (montato) | circa 2 cicli interi | 2 / 2 / 2 | verità ambigua, non è una prova |
| Squat di fronte (sintetico) | 1 | 0 / 0 / 0 | 110-155; con 120-150: 1 / 1 / 0. Gli angoli 3D del modello variano troppo (minimo 75-102) |
| Ponte (sintetico), inseguimento riavviato | 1 | 1 / 1 / 1 | 140-160 |
| Ponte, video continuo dopo lo stacco | 1 | 1 / 1 / 2 | l'1 di lite è un evento sbagliato |

Rilevamento nei tre video lunghi: persona trovata in sostanza in tutti i fotogrammi in cui c'è (i mancati sono schermate di codice o titoli). Nei due video di casa c'erano pallini verdi disegnati dall'app originale: li ho cancellati con un riempimento; possono restare tracce che aiutano il modello.

## Peso e tempi
| | lite | full | heavy |
|---|---|---|---|
| Modello (MB) | 5,8 | 9,4 | 30,7 |
| Totale con runtime, grezzo / gzip (MB) | 20,1 / 8,9 | 23,7 / 12,3 | 45,0 / 32,5 |
| ms per fotogramma, VIDEO (mediana) | 26 | 38 | 141 |
| ms per fotogramma, IMAGE (mediana) | 40 | 52 | 155 |
| Avvio (s) | 0,5 | 0,5 | 0,85 |

Runtime: 14,3 MB (wasm 13,8), circa 3,95 MB gzip. L'app oggi pesa 0,8 MB: conviene scaricarlo solo all'attivazione di Coach. **I tempi sono di uno Xeon a 4 vCPU senza GPU, non di un telefono**: valgono solo come rapporto tra modelli (deduzione). Avvio misurato con file locali, senza rete.

**Non fatto:** confronto con MoveNet o ONNX (il file tflite su googleapis risponde 403).

## Fonti dei materiali (solo uso locale, non ridistribuire; scaricati il 23-12-2026)
- Foto reali: https://github.com/yuhonas/free-exercise-db (dati Unlicense; il README avverte di **non presumere le immagini di pubblico dominio**).
- Immagini sintetiche yoga: https://storage.googleapis.com/download.tensorflow.org/data/pose_classification/yoga_poses.zip (file LICENSE Apache-2.0).
- Video di casa: https://github.com/simsgood2/pushup-squat-pose-counter (`media/`, licenza non trovata).
- Video palestra: https://github.com/jazwinn/OpenCV-ELISS-PushUpCounter (`Resource/PushUpCut.mp4`, licenza non trovata).
- Video squat, plank, ponte: https://github.com/elifagpnr/pose-tracker (`test.mp4`, licenza non trovata; dal marchio nell'angolo sembra generato da IA, deduzione).

Script e risultati grezzi: `prova/js/`, `prova/out/`. Riepilogo visivo (contiene immagini di terzi): `prova/riassunto.png`.
