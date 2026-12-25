# Strada a: discesa del bacino. Funziona, con una correzione

**Idea che regge.** Soglia unica sulla sola discesa: NO. In busti un affondo buono vale 0,25-0,69 e un mezzo (45%) 0,21-0,31: si sovrappongono. Regge la discesa letta insieme alla cima da cui si parte.

Segnale `u` = altezza del bacino sul pavimento / lunghezza del busto, 1 = in piedi. Nuovo `createLunge` in `auto.ts`:
- **Raddrizza l'immagine.** Il telefono inclinato schiaccia le parti alte: il busto sembra un sesto più corto e tutte le altezze in busti sono falsate. Il pavimento è all'altezza del telefono e dà l'inclinazione. Focale supposta: 0,74 lati lunghi.
- **Meno rumore.** Pavimento quasi fisso in serie, busto smorzato in 0,5 s, mediana di 0,3 s, media dei due lati anche se uno è coperto.
- **Conta** se `u` <= 0,66 + 0,3 x (cima - 0,8), con cima al massimo 0,9, e se scende e poi risale di almeno 0,12. La cima riparte a ogni risalita.
- Niente controllo sui piedi: allontanarsi non cambia `u`. In basso 5 s o più: scartata.

**Numeri** (modello del revisore esteso da me, 216 serie per caso, alternati 72). Prima = 0eb1a17.

| Caso | entro ±1, prima | entro ±1, ora | media ora | peggiore |
|---|---|---|---|---|
| Sul posto, 0,29 e 0,31 H, ogni passo e partenza | 28-94% | 100% | 10,0 | 10 |
| 0,33 H, passo 0,38 / 0,50 / 0,60 | 5-38% | 100% | 10,0 | 10 |
| 0,35 H, passo 0,38 | 0-2% | 99-100% | 9,95 | 8 |
| 0,35 H, passo 0,50 | 0-3% | 97-100% | 9,8 | 7 |
| **0,35 H, passo 0,60** | 0-4% | **50-59%** | 7,6 | 1 |
| 1,5 e 3,5 s a ripetizione, 0,33 H | 1-10% | 100% | 10,0 | 9 |
| 25 con stanchezza | 3-5% | 100% | 24,9 | 24 |
| Cambio gamba | 16-20% | 100% | 10,0 | 10 |
| Alternati avanti e indietro, 0,29-0,35 H | 0-96% | 100% | 10,0 | 10 |

**Da non contare** (serie a zero): camminare, allontanarsi, avvicinarsi, chinarsi, bere, passo senza scendere, mezzi alternati 100%. Scarpe in ginocchio 6 e 10 s: 95%, al massimo 1, solo di spalle.
Mezzi affondi sul posto, corsa al 40 / 45 / 50% di quella fino a 0,29 H: passo 0,38 100 / 100 / 86%; passo 0,50 100 / 86 / 44%; **passo 0,60 78 / 34 / 6%** (medie 0,3 / 1,5 / 4,8 su 10).

**Limite geometrico.** Con passo 0,60 il mezzo affondo al 45% finisce a 0,363 H e quello buono a 0,35 H: circa 2 cm. Nessuna soglia sul bacino li separa. Soglia 0,655: meno falsi, ma 0,35 H con passo 0,50 scende a 87-94%.

**Controprova.** Altre 6 stature/distanze e altri semi, soglie finali: 0,33 H almeno 97%, 25 ripetizioni almeno 96%, 0,35 H 82% in media. Prove originali del revisore (b2): 0 sbagliate su 216 in tutti i 12 casi buoni; mezzi 4 su 216.
Punti deboli, su 4 rotazioni:
- Busto corto (0,265 H) e gambe già divaricate da subito: 25 di fila 65%. Senza averla vista a piedi uniti la proporzione è supposta (1,7).
- Busto lungo (0,31 H): i mezzi affondi contano molto di più (45% a zero).
- Busto inclinato di 15° in più, di spalle: non conta. Con 10°: 0,33 H 99,9%, 25 di fila 90%.
- Telefono inclinato 6° in più: spesso non parte, piedi fuori campo; la pagina lo dice.
- Restano contati, come prima: sedersi fino a 4 s, ginocchio a terra per meno di 5 s.

**Verifiche.** 155 prove di coach-lab verdi (nuove LAB-131, 132, 133; nessuna indebolita), tsc, eslint, prettier. Squat: conteggi identici a 0eb1a17 sulla batteria del revisore. NON fatte: pagina vera, video, telefono.
