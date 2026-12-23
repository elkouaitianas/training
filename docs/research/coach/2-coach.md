# Coach: dalla posa al conteggio (ricerca del 23/12/2026)

## Le 5 conclusioni che contano
1. **Il prototipo conta, non giudica**: un angolo principale per esercizio, due soglie con isteresi, controllo di visibilità. Niente rete aggiuntiva. Sugli stessi punti registrati si può poi provare un k-NN. (deduzione)
2. **La preparazione pesa quanto l'algoritmo**: in uno studio con telefono per terra lo squat passa da 0% (lato, 90 cm) a 95,5% di video contati esattamente (45°, 200 cm) [1].
3. **Lato contro 45° va provato**: gli angoli sono più fedeli di lato [2][3], ma [1] conta meglio a 45° e di fronte (con MoveNet e un classificatore suo, non trasferibile con certezza).
4. **Forma, più avanti**: di lato si distinguono differenze grossolane (circa 20°); ginocchio in dentro in valore assoluto e schiena curva non sono affidabili [3][5][6].
5. **Cinque esercizi**: squat, flessioni, ponte glutei, plank, affondi alternati. Se il conteggio regge sui primi quattro, la risposta è "sì"; gli affondi sono la prova difficile.

## (a) Metodi di conteggio
| Metodo | Precisione pubblicata (non confrontabile tra righe) | Giudizio (deduzione) |
|---|---|---|
| Angoli, picchi/soglie | errore medio circa 7,5% su esercizi di fisioterapia, meglio di RepNet nel loro test [7] | **Scegliere**: spiegabile, leggero, sa scartare le ripetizioni parziali |
| Classificatore di stato + macchina a stati | media: errore 1,1 ripetizioni su serie di circa 5; configurazione migliore 0,05 [1] | conferma la macchina a stati |
| k-NN sulle pose (ML Kit/MediaPipe) | non trovata. Due soglie di entrata/uscita, circa 100 campioni per classe [8] | seconda scelta: servono esempi etichettati per ogni esercizio |
| Autocorrelazione / segnale periodico | non trovata per esercizi su pose | utile come controllo a posteriori; ritardo di almeno un ciclo |
| PoseRAC (rete su pose) | RepCount-pose: entro ±1 nel 56% dei video (TransRAC 29%) [9] | troppo per 47 esercizi e un solo utente |
| RepNet (video) | Countix: MAE 0,364, entro ±1 circa 70% [10] | no |

**Pose chiave dell'app: riusarle per configurare, non come modello da confrontare.** Calcolate oggi con `skeleton()` (test temporaneo, poi rimosso):

| Esercizio | Angolo | Valori nelle pose |
|---|---|---|
| Squat | ginocchio | 174° → 77° |
| Flessioni | gomito | 165° → 47° |
| Ponte glutei | anca (spalla-anca-ginocchio) | 128° → 174° |
| Affondi | ginocchio | 174° → 81-83° (entrambe le gambe) |
| Plank | linea spalla-anca-caviglia | 180° (respiro: 175°) |

Dicono quale articolazione si muove, in che verso e di quanto. Sono però disegni stilizzati, di un solo corpo, solo di lato. Soglie iniziali proposte (deduzione): entrata al 65% e uscita al 30% dell'escursione, poi tarate sulla prima serie. Filtro leggero, durata minima di una ripetizione, nessun conteggio se i punti necessari non sono visibili.

## (b) Forma (dopo il conteggio)
| Misura contro motion capture | Errore | Fonte |
|---|---|---|
| Ginocchio nello squat, MediaPipe 3D, camera laterale | RMSE mediano 10,7° lato vicino, 25,1° lato coperto; camera frontale molto peggio | [3] |
| Ginocchio, MediaPipe di lato, bersagli statici (goniometro, non mocap) | RMSE 15,5°; 15,7% delle misure dinamiche scartate per bassa confidenza | [2] |
| Modello 3D addestrato con Vicon sugli stessi esercizi (ottimistico) | RMSE entro 10°, spalla entro 15° | [4] |
| Ginocchio frontale, squat su una gamba, OpenPose 2D | r = 0,20 (di lato r = 0,68-0,94) | [5] |
| Valgo in atterraggio, MediaPipe | sovrastima di circa 19°; la *variazione* dal contatto a terra è invece correlata | [6] |

- **Affidabile (deduzione)**: profondità di squat e affondo e piegamento dei gomiti di lato, a fasce larghe; bacino molto basso o alto nel plank (soglia di almeno 15°; validazione specifica: non trovata).
- **Non affidabile**: curva lombare (BlazePose non ha punti sulla colonna; validazione: non trovata), valgo lieve, rotazione del bacino, tallone sollevato di pochi centimetri.

## (c) Dove mettere il Galaxy S25
Frontale 12 MP, 26 mm equivalenti [11], cioè circa 80° in diagonale (calcolo mio). A 2,5 m, teorico 16:9: verticale 3,3 m alto × 1,9 m largo; orizzontale l'inverso. Chrome può ritagliare di più: il prototipo deve mostrare l'inquadratura.
- **Per terra, appoggiato, inclinato indietro di 15-20°**: va bene per cominciare con tutti e cinque (deduzione; anche [1] usava il pavimento).
- **A terra (flessioni, ponte, plank)**: telefono orizzontale, 2-2,5 m, di lato.
- **In piedi (squat, affondi)**: verticale, 2,5 m, provando 90° e 45°.
- **Sollevarlo serve solo se** (deduzione): tappetino o mobili coprono piedi o mani: 40-50 cm (sedia); oppure, più avanti, per giudicare le ginocchia di fronte: circa 90 cm (altezza anche).
- Da verificare: il rilevatore di BlazePose usa anche l'inclinazione anche-spalle e presume la testa visibile [12]; con persona sdraiata potrebbe faticare all'aggancio (deduzione).

## (d) I 47 esercizi (per il conteggio; per i tenuti, il tempo)
L = lato, F = fronte, 45 = diagonale. **[F]** giudizio con fonte sull'esercizio; tutti gli altri sono **deduzioni**.

**Facile (11)**

| Esercizi | Vista | Motivo |
|---|---|---|
| Squat [F 1,3], squat con salto | L/45 | grande escursione di ginocchio e anca |
| Flessioni [F 1], sulle ginocchia, lente | L/45 | gomito e spalle ben variabili |
| Ponte glutei | L | un angolo, corpo fermo |
| Sollevamento gambe, V-up, V-up raccolto | L | ampiezza molto grande |
| Marcia a ginocchia alte | F/45 | alternanza chiara |
| Plank (tempo) | L | linea spalla-anca-caviglia |

**Possibile (29)**

| Esercizi | Vista | Motivo |
|---|---|---|
| Affondi, split squat, affondi saltati | 45 | gamba lontana coperta, destra/sinistra |
| Flessioni pike, pseudo planche | L | testa in giù, escursione ridotta |
| Ponte su una gamba | L/45 | gambe sovrapposte |
| Crunch | L | escursione di soli 30° circa |
| Dead bug, bicicletta, bird dog | 45/L | arti opposti che si coprono |
| Mountain climber e a passi | L | ginocchia sovrapposte, versione veloce |
| Skip alto, calciata ai glutei | L/45 | veloci, sfocatura |
| Burpee, burpee a passi, bruco | L | più fasi, serve spazio; orientamento che cambia |
| Squat del gambero, stacco su una gamba, Guerriero III | L | gamba dietro coperta |
| Superman, cobra | L | ampiezza piccola, braccia a terra |
| Plank tocco spalle | F/45 | di lato il braccio si nasconde |
| Plank inverso, hollow hold, barchetta raccolta, cane a testa in giù | L | tenute: solo tempo; posizioni insolite |
| Affondo basso, mezza spaccata | L | tenute a terra, arti raccolti |

**Difficile o sconsigliato (7)**

| Esercizi | Motivo |
|---|---|
| Polpacci, polpacci su una gamba | il tallone si alza di pochi centimetri |
| Nuoto da proni | piccolo, rapido, coperto |
| Gatto e mucca | è la colonna a muoversi |
| Camminata dei talloni | passi piccoli a terra |
| Posizione del bambino | corpo ripiegato e coperto |
| Cerchi con le braccia | cerchi piccoli, ambigui in 2D |

## (e) Prototipo
| Esercizio | Perché |
|---|---|
| Squat | in piedi, caso base |
| Flessioni | prono, orizzontale |
| Ponte glutei | supino, escursione media (46°) |
| Plank | statico |
| Affondi alternati | prova di stress: lati e coperture |

## (f) Prova da soli
1. La pagina prototipo registra brevi video e salva i punti; **tutto resta e si analizza sul telefono**. Così ogni modifica alle soglie si riprova sugli stessi video.
2. Per esercizio: 1 serie di taratura da 10 (esclusa dal punteggio), poi **5 serie da 10**: normali ×2, lenta, veloce, con pause. Squat e flessioni anche a 45°. Plank: 3 tenute da 30 s con un'interruzione.
3. In coda, 5 ripetizioni a metà (non vanno contate) e 60 s di movimenti qualsiasi (alzarsi, camminare, bere).
4. Verità: contare a voce alta e ricontrollare nel video; annotare distanza, vista, luce.

**Successo, per esercizio e sulla vista migliore** (soglie proposte da me):
- ogni serie entro ±1 (criterio "off-by-one" della letteratura) e **errori totali ≤ 2 su 50 (≥ 96%)**: meglio del 7,5% di [7]; con 50 ripetizioni resta un campione piccolo, quindi indicativo;
- non più di 1 conteggio falso nei 60 s; almeno 4 parziali su 5 scartate;
- punti necessari visibili in ≥ 90% dei fotogrammi (in [2] se ne perdeva il 16%); almeno 15 analisi al secondo;
- plank: tempo entro ±2 s, interruzione rilevata entro 2 s.

Se fallisce: prima cambiare vista, distanza e altezza; poi soglie; solo dopo k-NN. Se falliscono solo gli esercizi a terra, provare a ruotare l'immagine prima del modello.

## Limiti e fonti
Lettura: **T** testo intero, **A** riassunto, **R** solo estratto di ricerca (da verificare). arxiv.org, developers.google.com, mhealth.jmir.org, preprints.jmir.org, frontiersin.org e chuoling.github.io sono bloccati dalla rete della sessione. Articoli [1]-[7] da PubMed (salvo diversa indicazione).
1. T, 05/03/2026, https://doi.org/10.2196/82412
2. A, 03/11/2026, https://doi.org/10.2196/102399
3. T, 12/2024, https://doi.org/10.3390/s24237772
4. T, 2024, https://doi.org/10.1016/j.heliyon.2024.e27596
5. A, 11/2022, https://doi.org/10.1016/j.jbiomech.2022.111333
6. A, 15/09/2024, https://doi.org/10.1016/j.heliyon.2024.e36338
7. T (estratti), 2025, https://doi.org/10.1038/s41598-025-29062-7
8. R, data non trovata, https://developers.google.com/ml-kit/vision/pose-detection/classifying-poses
9. R, 2023, https://arxiv.org/pdf/2303.08450
10. R, 11/2024, https://arxiv.org/abs/2411.08878
11. R, data non trovata, https://www.techradar.com/phones/samsung-galaxy-phones/samsung-galaxy-s25-cameras
12. R, 2020, https://arxiv.org/pdf/2006.10204
