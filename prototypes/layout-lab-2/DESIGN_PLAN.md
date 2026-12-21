# Piano di design – schermata di allenamento (seconda tornata)

Metodo: skill `frontend-design` (Anthropic). Prima il piano, poi la revisione contro il brief, poi il codice.

## Brief

- **Chi**: una persona sul tappetino, in casa, accaldata, con il telefono appoggiato a terra o al muro a 1,5–2 m.
- **Compito principale**: capire con uno sguardo **cosa** fare, **quanto** (reps o secondi) e **quando cambia**. Zero lettura.
- **Vincoli**: italiano, testo minimo (D-014), figura SVG parametrica (D-013), tocco ovunque = esercizio finito (D-016).

## Critica della prima tornata (layout A, B, C)

Tutti e tre cadevano in scelte "di default":
- fondo quasi nero con un solo accento arancio-vermiglio (il cliché più comune dei design generati);
- nomi in MAIUSCOLO spaziato, riga "ROUND 2/5 · 04:32" come cromatura fissa;
- schede arrotondate tutte uguali; troppi pulsanti sempre visibili (X, ricomincia, pausa, salta).

## Decisione comune alle tre direzioni: meno controlli

Durante l'esercizio restano visibili solo **Pausa** e **Salta**. **Ricomincia** e **Termina** vanno nella schermata di pausa.
Motivo: meno elementi a schermo, e i comandi distruttivi (Termina) non si toccano per errore.

---

## Direzione 1 · Pittogramma

Ispirazione: la tradizione dei **pittogrammi sportivi** (figure geometriche, arti separati dal busto). Chiaro, pulito, da poster.

| Token | Valore | Ruolo |
|---|---|---|
| Gesso | `#EDF0F2` | sfondo (grigio freddo, non crema) |
| Inchiostro | `#1B2A41` | testo, figura |
| Cobalto | `#2F5BEA` | fase esercizio |
| Salvia | `#5E9E7E` | fase riposo |
| Zafferano | `#E9A92F` | transizione |
| Grafite | `#7D8796` | testo secondario |

- **Font**: Archivo. Numeri in larghezza *expanded* e peso Black; nome in larghezza normale, semibold, minuscolo con iniziale maiuscola.
- **Figura**: piena, color inchiostro, arti staccati dal busto con un piccolo spazio (stile pittogramma).
- **Elemento memorabile**: la **striscia del workout** in basso: un blocco per ogni esercizio, gruppi = round. Dice dove sei senza scrivere "Round 2/5".
- **Allineamento**: a sinistra.

```
┌───────────────────────┐
│ Flessioni             │
│                       │
│      [ FIGURA ]       │
│                       │
│ 10                    │
│ ripetizioni           │
│ ▮▮▮ ▮▮▯ ▯▯▯ ▯▯▯  04:32│
│               ⏸  ⏭   │
└───────────────────────┘
```

## Direzione 2 · Tappetino

Ispirazione: il **tappetino di gomma** e i segni col gesso in palestra. Scuro ma colorato (melanzana, non nero).

| Token | Valore | Ruolo |
|---|---|---|
| Melanzana | `#2B2140` | sfondo (gomma del tappetino) |
| Gomma | `#382B52` | fascia del tappetino |
| Gesso | `#F3EFF8` | figura e testo |
| Menta | `#7FD8BE` | esercizio |
| Pesca | `#FFB38A` | transizione |
| Lavanda | `#B9A7FF` | riposo |

- **Font**: Big Shoulders Display, condensato e altissimo, da cartellone sportivo: i numeri restano enormi anche in uno spazio stretto.
- **Figura**: tratto bianco "a gesso", con una leggera grana.
- **Elemento memorabile**: il **numero gigante che si svuota** come un liquido mentre il tempo passa.
- **Allineamento**: centrato sul numero, la figura sta sulla fascia del tappetino.

```
┌───────────────────────┐
│        ██  ███        │
│        ██  █ █        │  ← il numero si svuota
│        ██  ███        │
│       Flessioni       │
│ ═════[ FIGURA ]══════ │  ← fascia tappetino
│   ⏸               ⏭  │
└───────────────────────┘
```

## Direzione 3 · Metronomo

Ispirazione: il **ritmo**. L'app non sa quante ripetizioni hai fatto, ma può darti il passo.

| Token | Valore | Ruolo |
|---|---|---|
| Bianco | `#FFFFFF` | sfondo |
| Nero | `#000000` | testo, figura (nero vero, non "quasi nero") |
| Segnale | `#E8341C` | ritmo e fase esercizio |
| Cielo | `#2C7BE5` | riposo |
| Ambra | `#F0A202` | transizione |
| Fumo | `#9AA0A6` | arto lontano, secondario |

- **Font**: Bricolage Grotesque, condensato e pesante.
- **Figura**: piena nera, arti lontani in grigio.
- **Elemento memorabile**: **una tacca per ripetizione** che si riempie al ritmo stimato, sincronizzata con l'animazione. Negli esercizi a tempo: una tacca ogni 5 secondi.
- **Allineamento**: a sinistra, tacche a tutta larghezza.

```
┌───────────────────────┐
│ Flessioni        04:32│
│                       │
│      [ FIGURA ]       │
│                       │
│ ▌▌▌▌▌▍▏▏▏▏  10        │  ← tacche al ritmo
│               ⏸  ⏭   │
└───────────────────────┘
```

---

## Revisione contro il brief (prima del codice)

| Punto del piano | Rischio "default" | Modifica |
|---|---|---|
| D2 fondo scuro + accento brillante | È il cliché n. 2 | Fondo melanzana (colore reale di un tappetino), 3 accenti pastello legati alle fasi, non uno solo |
| D1 grande numero + etichetta piccola | Trattamento di default | Accettato: per la lettura a 2 m il numero **è** il contenuto. Etichetta in minuscolo, senza maiuscolo spaziato |
| D3 rosso su bianco | Può sembrare un avviso | Rosso solo sulle tacche e sul numero, mai su grandi superfici |
| Tutte: riga round/tempo | Cromatura fissa | D1 la sostituisce con la striscia del workout; D3 con le tacche; D2 la nasconde (tempo solo in pausa) |
| Tutte: 4 pulsanti | Troppo rumore | Solo Pausa e Salta (vedi sopra) |
