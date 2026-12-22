# Home Workout · Verifica delle 47 animazioni

**Correggere prima Burpee, Bruco e Gatto e mucca.** Nel primo il gomito scatta durante il salto. Nel secondo le due mani si muovono insieme anziché alternarsi. Nel terzo manca il cambiamento di curvatura della schiena, che è il gesto centrale dell’esercizio. Questi tre problemi si vedono anche isolando la figura dal resto dell’interfaccia.

La tavola **anim-prove.png** accosta quattro sequenze misurate. I cerchi arancioni sono annotazioni esterne. Nel burpee il dettaglio è ingrandito.

## P1 · Gesto da correggere

| Clip e fase del ciclo | Evidenza riproducibile | Intervento e prova di riuscita |
|---|---|---|
| Burpee · 76,00–76,17% e 91,00–91,17% | Il gomito vicino percorre rispettivamente 38,1 e 39,9 unità in 1/600 di ciclo, circa 6,7 ms al ritmo nominale di 4 s. Il segmento spalla–gomito ne misura 30. Nel rientro la distanza polso–spalla si riduce a 2,001, il minimo ammesso dalla cinematica. Il gomito passa da sopra la testa a dietro il busto. | Inserire pose di accompagnamento delle braccia sia prima sia dopo il salto. Far passare i polsi davanti alle spalle con un arco, evitando la chiusura completa. Verificare le traiettorie dei due gomiti in entrambi i versi e rivedere il salto anche a 30 e 60 fps. |
| Bruco · 16,67–50% e ritorno | Al 16,67%, 25% e 33,33% entrambi i polsi hanno quota 4 → 13 → 4. In quel tratto le ascisse cambiano da 46 a 108 e da 42 a 84. Al 41,67% entrambi i polsi tornano a quota 13. La figura avanza con due mani sospese insieme. | Dividere ogni passo in due. Bloccare un polso nelle due coordinate mentre l’altro avanza, poi invertire. Ripetere a ritroso. In `lerpLimb` l’arco è il massimo dei due estremi, quindi azzerarlo su una sola posa non basta. Verificare che un polso resti fermo a quota 4 per ciascun passo. |
| Gatto e mucca · 0% e 50% | Il busto è una sola capsula diritta fra bacino e spalle. La sua inclinazione passa da 15° a 14°, mentre l’orientamento della testa passa da −60° a +55°. Il profilo della schiena non si arrotonda e non si inarca. La scheda stessa segnala come errore il movimento concentrato sul collo. | Aggiungere un controllo intermedio alla sagoma del tronco, con curvatura opposta nelle due pose e valore neutro per le altre clip. Controllare che il centro del dorso cambi lato rispetto alla retta spalle–bacino e che le pose si distinguano anche nascondendo la testa. |

## P2 · Leggibilità e coerenza con le istruzioni

- **Appoggi e suolo.** Nel burpee al 9% la parte colorata del ginocchio entra di 0,38 unità nella linea. Nello scalatore a passi al 14,83% resta un margine di appena 0,23. Nello scalatore veloce e nel burpee a passi i minimi sono rispettivamente 1,40 e 2,06. Confrontare le quattro transizioni alla dimensione effettiva del lettore. Regolare quota del bacino e traiettoria della caviglia con una posa intermedia, preservando gli appoggi. L’arrotondamento a schermo può nascondere le differenze più piccole.
- **Linea di terra.** Nello squat restano 5,6 unità fra la caviglia disegnata e la linea. Nelle flessioni restano 0,8 fra polso e linea. Il divario si ripete tra clip in piedi e a terra. Definire per ciascun appoggio il contatto visivo atteso e ricontrollare le figure su fondo chiaro e scuro prima di spostare la linea globalmente.
- **Bicicletta.** Il busto resta a 156° e la spalla rimane nello stesso punto mentre le gambe si alternano. Per mostrare la torsione descritta nel testo, differenziare visivamente le spalle o avvicinare il gomito opposto al ginocchio con un segnale di profondità. Verificare che i due lati siano distinguibili anche senza colore.
- **Skip alto e Calciata ai glutei.** Il bacino resta rispettivamente a quota 90 e 89. Al 25% entrambe le caviglie sono a quota 5 e i due piedi sono piatti. L’effetto è quello di un passo. Differenziare il cambio d’appoggio dalla marcia con una breve fase di alleggerimento e rendere visibile il passaggio sull’avampiede nello skip.
- **Posizioni distese.** Nelle flessioni a piramide il gomito vicino resta a 150° in alto. Nel plank inverso il ginocchio vicino varia fra 155° e 161°. Le istruzioni chiedono rispettivamente braccia e gambe distese. Rivedere la distanza fra i punti di appoggio e le articolazioni di partenza. Gli angoli indicano la geometria della figura, senza prescrivere valori per chi si allena.

## Registro completo

**P1** indica un problema del movimento principale. **P2** indica una revisione mirata. **Nota** segnala una limitazione di lettura o una rifinitura. **OK** indica che nei campioni esaminati il gesto principale risulta leggibile. Le percentuali ripartono da zero a ogni ciclo.

| N. | Esercizio | Esito | Riscontro |
|---:|---|---|---|
| 1 | Flessioni | OK | Spalle da quota 57,5 a 22,1 fra 0 e 50%. Polsi fermi. |
| 2 | Flessioni sulle ginocchia | OK | Il ginocchio vicino resta a circa (−45, 6) agli estremi. Piedi sollevati. |
| 3 | Flessioni a piramide | P2 | La testa avanza oltre le mani al 50%. In alto il gomito resta visibilmente piegato. |
| 4 | Superman | OK | Braccia e gambe salgono insieme fino al 50%. |
| 5 | Squat | Nota | Al 50% il ginocchio è 7,3 unità sotto il bacino. Coscia quasi orizzontale. Visibile lo spazio sotto i piedi. |
| 6 | Affondi | OK | Passo indietro alternato al 25 e 75%, ritorno in piedi al 50%. |
| 7 | Ponte glutei | OK | Al 50% il bacino sale fra spalle ferme e ginocchia piegate. |
| 8 | Ponte su una gamba | OK | La gamba estesa cambia fra 25 e 75%. Entrambi i piedi tornano giù al 50%. |
| 9 | Sollevamenti sui polpacci | OK | Caviglia da quota 5 a 13,1. Punta pressoché fissa a quota 5. |
| 10 | Squat con salto | OK | Squat, estensione, volo al 50% e atterraggio distinguibili. |
| 11 | Flessioni lente in discesa | OK | Fondo a 3/7 del ciclo, cioè 3 s nominali. Appoggio sulle ginocchia nella risalita. |
| 12 | Flessioni in avanti | OK | Spalla davanti al polso di 18,7 unità in alto e 24,5 in basso. |
| 13 | Nuoto da proni | OK | Alternanza diagonale leggibile fra 0 e 50%. |
| 14 | Plank inverso | P2 | Ginocchio più piegato al 50%. Rivedere l’allineamento della gamba. |
| 15 | Affondi sul posto | OK | Tra 16,67 e 33,33% piedi fermi durante discesa e risalita. Cambio lato dopo la riunione dei piedi. |
| 16 | Affondi saltati | OK | Volo al 25 e 75%, affondi su lati opposti a 0 e 50%. |
| 17 | Squat del gambero | OK | Gamba libera ripiegata dietro, alternanza al 25 e 75%. |
| 18 | Stacco su una gamba | OK | Busto e gamba libera allineati nelle due estensioni. |
| 19 | Camminata dei talloni | OK | Il tallone vicino avanza da x 50 a 87 nella prima metà. Bacino sollevato. |
| 20 | Polpacci su una gamba | OK | Tallone in salita al 25 e 75%. Piede libero raccolto dietro. |
| 21 | Plank | Nota | Gomito a 90° e avambraccio orizzontale. Il distacco dalla linea sotto il gomito è maggiore di quello sotto la punta. |
| 22 | Crunch | Nota | La spalla sale da quota 10 a 36. La capsula rigida non mostra il mantenimento della zona lombare a terra. |
| 23 | Sollevamento gambe | OK | Gambe verticali all’inizio e caviglia ancora a quota 22 nella posa bassa. |
| 24 | Dead bug | OK | Al 25 e 75% si estendono braccio e gamba opposti. Rientro centrale al 50%. |
| 25 | Barchetta | OK | Spalle e gambe restano sollevate nella tenuta. |
| 26 | Bicicletta | P2 | Pedalata leggibile. La torsione del tronco non si distingue. |
| 27 | Skip alto | P2 | Ginocchio all’altezza del bacino a 0 e 50%. Cambio d’appoggio simile alla marcia. |
| 28 | Calciata ai glutei | P2 | Tallone dietro ben visibile. Bacino statico durante il cambio. |
| 29 | Scalatore | Nota | Al 31,5% il ginocchio lontano passa a 1,4 unità dalla linea. |
| 30 | Burpee | P1 | Scatto dei gomiti nel salto e lieve sovrapposizione del ginocchio alla linea al 9%. |
| 31 | Bruco | P1 | Entrambe le mani si staccano durante l’avanzamento e il ritorno. |
| 32 | Gatto e mucca | P1 | Mancano le due curvature opposte del dorso. |
| 33 | Posizione del bambino | OK | Tenuta raccolta e braccia avanti riconoscibili fra 0 e 50%. |
| 34 | Cane a testa in giù | OK | Profilo a V rovesciata stabile nelle due fasi del respiro. |
| 35 | Cobra | OK | Torace sollevato, bacino basso e variazione lieve durante il respiro. |
| 36 | Affondo basso | OK | Passaggio su entrambe le ginocchia al 40 e 90% prima del cambio. |
| 37 | Cerchi con le braccia | OK | Il braccio vicino percorre da −90° a 270° e inverte il verso al 50%. |
| 38 | Bird dog | Nota | Diagonali corrette. Il gomito in appoggio resta a circa 129° nella base. Valutare se rendere il braccio più verticale. |
| 39 | Plank con tocco spalle | Nota | Al 25% il polso arriva a 4,5 unità dalla spalla. La vista laterale sovrappone le due spalle e rende ambiguo il lato. |
| 40 | Barchetta raccolta | OK | Tibie orizzontali e ginocchia piegate distinguono la variante dalla barchetta. |
| 41 | V-up raccolto | OK | Al 50% il busto sale e le ginocchia si raccolgono. |
| 42 | V-up | OK | Gambe estese e mani verso i piedi al 50%. |
| 43 | Marcia a ginocchia alte | OK | Ritorno su entrambi i piedi al 50%, senza salto. |
| 44 | Scalatore a passi | P2 | Rientro in plank fra i lati corretto. Ginocchio quasi sulla linea al 14,83%. |
| 45 | Burpee a passi | Nota | Un piede alla volta e nessun salto. Margine minimo del ginocchio di 2,06 unità al 43,67%. |
| 46 | Mezza spaccata | OK | Al 10 e 60% tallone basso, punta alta e ginocchio anteriore ancora lievemente flesso. |
| 47 | Guerriero III | Nota | Tenute sui due lati leggibili. La clip inizia già in equilibrio. Se serve mostrare la preparazione, anticipare la posa in piedi oggi al 37,5%. |

## Metodo e limiti

Verifica sulla copia con PR #42 e #43 combinate. Per ciascuna delle 47 schede ho confrontato le istruzioni con dieci fotogrammi SVG di `BodyFigure` in Chromium, da 0% a 90% a intervalli del 10%. Ho poi isolato le fasi critiche. Le misure usano 600 campioni per ciclo, 28.200 in totale, tramite `poseAt` e `skeleton` in `src/animation/pose.ts`. I tempi derivano da `secondsPerRep × repsPerCycle`. Le fasi indicate sono arrotondate e gli estremi sono quelli del campionamento.

Le coordinate sono in unità del modello, con quota positiva verso l’alto. In `src/animation/BodyFigure.tsx` la linea SVG ha centro a 6 e spessore 2. Il margine visibile del ginocchio è quindi la quota del centro più 5 meno il raggio 6,6. Il calcolo esclude il contorno del colore di sfondo. Una distanza negativa indica sovrapposizione grafica. I colori sono stati sostituiti per facilitare il confronto.

L’analisi riguarda la geometria e la leggibilità dei gesti, senza valutazione clinica. La vista laterale limita la lettura delle rotazioni, delle dita e della separazione destra/sinistra. I campioni non misurano la fluidità su un telefono reale, la sincronizzazione con la voce o i fotogrammi effettivamente presentati dal dispositivo. I rilievi si riferiscono alla versione combinata e non attribuiscono regressioni a una singola PR.

Le prove visive sono nel ramo `codex/audit-m9-prototipo` (commit `07a9780`).
