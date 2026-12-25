# Strada B: conteggio che si adatta alla persona
Esito: funziona fino a bacino 0,33 H in tutti i casi con un momento in piedi prima del via. Prova solo al simulatore: nessun video reale di affondi.

## Che cosa ho capito dal segnale
- Il difetto del commit non è solo la soglia. Il segnale (gambe/busto) è letto fotogramma per fotogramma: il busto è corto e rumoroso, l'inclinazione del telefono lo allunga in basso, e una caviglia coperta alza il pavimento.
- L'altezza grezza del bacino separa benissimo chi resta fermo, ma sbaglia chi fa il passo verso il telefono. Bacino in busti, con busto mediano su 0,8 s: regge in entrambi i casi.
- Adattarsi alla sola ampiezza della serie non basta: chi fa solo mezzi affondi è regolare quanto chi li fa interi. Serve il minimo assoluto.
- Utile invece giudicare la profondità sulla media degli ultimi 5 minimi, non su ciascuno. A parità di soglie (screening ridotto): buone entro ±1 da 97,9 a 99,1%; mezzi affondi d 0,4 a zero da 61 a 79%.

## Metodo (createLunge in auto.ts, lo squat torna da solo in createRise)
1. h = altezza del bacino in busti / la stessa in piedi, corretta per l'inclinazione (dalla riga del pavimento).
2. Ripetizione = discesa e risalita di almeno 0,11. Nessun confronto con la cima.
3. Minimo ≤ 0,60: conta subito. Altrimenti serve la media ≤ 0,68 su almeno 3: i primi due si recuperano al terzo (la voce dice "3"). Il numero non torna indietro.
4. Scarti: seduto, mani a terra, oltre 5 s in basso. Tolto "piedi spostati" per gli affondi: scartava gli alternati buoni.

## Numeri (216 serie per caso, modello mio derivato da quello del revisore: proporzioni ±7%, rumore 2,5 e 3,5 px)
Percentuale entro ±1, media, peggiore. Tra parentesi il commit 0eb1a17.
| Caso | 0,29 | 0,31 | 0,33 | 0,35 |
|---|---|---|---|---|
| Posto, passo dopo il via, 0,38 | 100, 10, 10 (94) | 100, 10, 10 (70) | 100, 10, 10 (15) | 100, 10, 7 (1) |
| 0,50 | 100, 10, 10 (96) | 100, 10, 10 (68) | 100, 10, 10 (20) | 100, 10, 9 (2) |
| 0,60 | 100, 10, 10 (99) | 100, 10, 10 (84) | 100, 10, 9 (27) | **81**, 9,3, 4 (4) |
| Mai visto a piedi uniti, 0,38 / 0,50 / 0,60 | 100 | 100 | **93 / 90 / 93**, peggiore 0 | **73 / 73 / 59**, peggiore 0 |
| Alternati avanti, 0,38 / 0,50 / 0,60 | 100 | - | 100 | 100 |
| Alternati indietro, 0,38 / 0,50 / 0,60 | 100 | - | 100 | **84 / 86 / 85**, peggiore 0 |
- 1,5 s: 100; 3,5 s: 100 (0,29) e 97 (0,35). 25 con stanchezza: 100, peggiore 24. Cambio gamba: 100, peggiore 9. Pausa 2 s in fondo: 100.
- Casi buoni ≥ 95%: 46 su 56 (commit 3 su 56).
- A zero, 100%: camminare, allontanarsi, avvicinarsi, chinarsi, bere, passo senza scendere, sedersi 6 s, sdraiarsi. Ginocchio a terra 6-12 s: 99-100%.
- Mezzi affondi, serie senza falsi con discesa 0,3 / 0,4 / 0,45: passo 0,38 100 / 100 / 100; 0,50 100 / 97 / **75**; 0,60 **85 / 22 / 2**. Alternati 0,4: 95 avanti, 88 indietro. Qui è PEGGIO del commit (91-100), che però non conta nemmeno quelli buoni.
- Parametri mai usati per le soglie (altri angoli, stature, passi 0,35-0,62, focale 850, telefono a 5 e 16 cm): 48 casi su 65 ≥ 95%. Cedono: bacino a 0,355 con passo ≥ 0,55, passo 0,62 da 0,34, partenza mai a piedi uniti, indietro a 0,355.
- Voce: 0,5 s PRIMA della cima (0,1-0,9). A 0,35 H il primo annuncio arriva alla terza ripetizione: 4,3 s dopo la prima.

## Limiti
- Passo 0,60: mezzo affondo (bacino 0,37 H) e buono (0,35 H) distano 2 cm di statura su 100. Nessuna soglia li separa: o si perdono gli uni o si contano gli altri.
- Più punti insieme: le spalle non aggiungono nulla di fermo e ingannano con il passo avanti; il ginocchio dietro aiuta poco e, di fronte, quando è coperto fa contare doppio. Tolti.
- Ginocchio a terra meno di 5 s e squat contano, come prima.
- Focale fissata a 0,74 della larghezza: tra 0,59 e 0,82 vere il risultato cambia poco.
- Prove: 152 su 152 in tools/coach-lab (6 nuove, LAB-131/133), typecheck ed eslint verdi. Non provati: pagina vera, E2E, mutazioni.
