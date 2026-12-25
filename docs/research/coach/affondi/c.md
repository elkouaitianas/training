# Strada c: che cosa vede il modello (MediaPipe Pose full 0.10.35, CPU, VIDEO/IMAGE)
## Materiale
- SINTETICO con verita' esatta: 3 personaggi glTF di three.js (Michelle, readyplayer.me, Xbot; Soldier non caricato) posati ad affondo, 1280x720, telefono a 14 cm, 2,5-3,1 m, ombre; 6 rotazioni x 333 fotogrammi = 5994.
- FOTO vere: 10 affondi/split di yuhonas/free-exercise-db (solo locale), punti segnati da me prima di vedere il modello (incertezza mia, non misurata). Nessun video vero di affondi; nessun telefono.
- File: scratchpad/xc/work (page.js, seq.js, errs.py, feat.py, count*.mjs, rsim/), scratchpad/xc/out.
## Errore dei punti
- Foto, gamba avanti, % del busto, mediana (max): ginocchio 2,5 (3,7), caviglia 3,5 (5,6), anca 9 (14,5). Gamba dietro: ginocchio fino a 32 e caviglia coperta di fronte.
- Sintetico in fondo, |errore verticale| mediano/p95 in px (busto 127 px):
  fronte spalle 5/9, anca 13/27, ginocchio 28/46, caviglia 5/29 | diagonale 5/8, 4/13, 7/27, 10/31 | lato 13/26, 7/13, 9/24, 4/13 | spalle 4/6, 5/14, 15/50, 14/29.
- L'anca in alto sta 6-14% di busto piu' in basso del vero, in fondo 0 (fronte -8%): la discesa misurata si accorcia.
- Di fronte sintetico il ginocchio avanti va spesso a meta' tibia (gamba "tesa"). Sulle foto quasi frontali non succede: il sintetico puo' esagerare.
## Segnali in fondo (errore mediano; AUC mezzo/buono su tutte le viste, verita' = 1,00)
- spalle scese s=spalle/in piedi: 0,01 (p90 0,03-0,06), AUC 0,99. Il migliore, da ogni lato.
- bacino h: 0,02-0,05 (p90 0,04-0,10), AUC 0,99. Gambe/busto: 0,05-0,13 (p90 0,26 di fronte), AUC 0,91.
- ginocchio 2D (min): 10 gradi di lato, 38 di fronte, 63 di spalle; AUC 0,74.
- worldLandmarks: ginocchio 3D 12-30 gradi mediani (di fronte +29 di bias), AUC 0,88-0,91; coscia 3D 0,75. Di fronte il 3D batte il 2D (AUC 1,00 contro 0,89) ma NON batte spalle e bacino. Non conviene usarlo.
## Il rumore dei simulatori e' realistico?
- Il tremolio si': 1-4 px tra fotogrammi vicini, autocorrelazione 0,85-0,95 (0,5-0,7 a 5 fotogrammi).
- Manca l'errore che dipende da posa e vista: 10-30 px che restano per tutta la ripetizione. Scambi destra/sinistra: da 0 a 67% secondo la scena (non 4%).
## Patch c.patch (solo affondi, auto.ts): secondo indizio "spalle scese"
- Basso se h<=0,8 e (regola di prima, OPPURE s<=0,8 e s<=0,87*busto/busto in piedi); solo con altezza in piedi misurata (non stimata dal busto). Guardia del riferimento 0,8 -> 0,95.
- Modello vero su sintetico (serie con passo dopo i piedi uniti), buoni contati: 17/72 -> 56/72 (lato 4->12 su 12, diagonale 7->28 su 36, fronte 3->8 su 12, spalle 3->8 su 12); mezzi 0/36 -> 0/36.
- Simulatore del revisore, 216 serie, % entro ±1, prima -> dopo, bacino 0,29/0,31/0,33/0,35:
  passo 0,38: 97/76/27/2 -> 100/100/92/49 | 0,50: 98/88/34/5 -> 100/100/95/53 | 0,60: 97/90/42/6 -> 100/100/96/48.
  alternati avanti/dietro 81/86 -> 94/93; gia' divaricato 61/7 -> 72/7; mezzi 100/100 -> 100/99 (peggiore 2).
- Altri parametri: passo 0,45 bacino 0,32: 56 -> 100%; 25 di fila: 53 -> 99%; mezza corsa con rumore 4 px: 99 -> 88%.
- Falsi: scarpa in ginocchio 3 s 29/54 -> 54/54 (6 s: 0); allontanarsi 0 -> 1/54; sedia fino a 4 s conta come prima (54/54); camminare, bere, chinarsi 0.
- 147 prove coach-lab (1 nuova, fallisce senza patch), tsc, eslint, prettier: ok. E2E non eseguite. Squat, flessioni, ponte invariati.
## Limiti
- Obiettivo 95% NON raggiunto: bacino 0,35, partenza gia' divaricata, fronte/spalle col modello (8/12).
- Soglia con poco margine: s 0,78 -> 0,33 H scende a 78-81%; s 0,81 -> passano mezzi (2/6 di fronte e di lato nel sintetico).
- sim.ts del commit: di fronte a 20 analisi/s affondi poco profondi restano a 0.
