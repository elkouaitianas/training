# M9 – Nuova grafica, livelli ed esercizi

Stato: **APPROVATO** (D-071). Data: 2026-12-22. Decisioni: D-066…D-070.
Riferimenti: prototipo `prototypes/redesign-lab/livello.html` · `docs/EXERCISE_LEVELS_PROPOSAL.md`.

## 1. Risultato
- Home "Ho X minuti": il colore è il tempo e si trascina.
- Colore blu. Si svuota durante l'esercizio e si riempie nel riposo.
- Figura a capsule con la zona che lavora accesa.
- Livello generale, più "più facile / più difficile" per ogni esercizio.
- 47 esercizi e 12 allenamenti adatti a tre livelli.

La milestone esce in due consegne. **M9a**: grafica con gli esercizi attuali. **M9b**: livelli ed esercizi nuovi. Ogni consegna ha una PR, la revisione e la CI verde.

## 2. Modifiche ai requisiti
| ID | Requisito | Oggi | Proposta | Stato |
|---|---|---|---|---|
| CR-03 | REQ-HOME-01 | L'elenco appare all'apertura | "Ho X minuti" con un allenamento proposto. Elenco a un tocco. Nessun onboarding | Approvata (D-067) |
| CR-04 | REQ-HOME-04 | 7 campi per scheda | Figura, nome, durata. Il resto nei dettagli | Approvata, senza il livello (D-067, D-071) |
| CR-05 | REQ-HOME-05 | Accesso a "Ho X minuti" | È la Home stessa. Minuti da 10 a 30, a passi di 5 | Approvata (D-071) |
| CR-06 | REQ-PRE-01, 02, 04 | Si passa sempre dai dettagli | Inizia parte subito dalla Home. I dettagli si aprono con "Vedi esercizi" o dall'elenco e contengono "più facile / più difficile" | Approvata (D-071) |
| CR-07 | REQ-RUN-16, REQ-RUN-18 | Tappetino e fascia che si riempie | "Il livello": il colore pieno è la frazione di tempo che resta. Nel riposo e nella transizione si riempie. Tolleranza ± 1% | Approvata (D-068, D-069) |
| CR-08 | REQ-ANI-02, REQ-UI-02 | Stile a gesso del Tappetino | Figura a capsule con zona accesa. Stesso linguaggio in tutte le schermate | Approvata (D-068) |
| CR-09 | REQ-EX-04 | Circa 25 esercizi | 47 esercizi, 12 allenamenti | Approvata (D-070) |
| CR-10 | REQ-LEV-01 (nuovo) | — | Livello generale: Principiante all'inizio. Si cambia da Home, dettagli e Impostazioni. Resta dopo il riavvio | Approvata (D-070) |
| CR-11 | REQ-LEV-02 (nuovo) | — | "Più facile / più difficile" per esercizio. L'app ricorda la scelta. Si può annullare dalle Impostazioni | Approvata (D-070) |
| CR-12 | REQ-SET-01, REQ-DATA-02 | Senza livello | Livello e scelte per esercizio salvati e inclusi nel backup. I backup vecchi restano importabili | Approvata (D-071) |

Non cambiano: filtri per categoria e durata, solo Pausa e Salta durante il lavoro, tempi, voce, suoni, storico, dati solo sul telefono.

## 3. Task
| ID | Agente | Descrizione | Dipende da |
|---|---|---|---|
| **M9a – Grafica** | | | |
| T-901 | UI | Token blu chiaro e scuro, carattere Schibsted Grotesk, componente "Livello" a due strati. Un solo strato è visibile ai lettori di schermo e alla tastiera | — |
| T-902 | ANIM | Figura a capsule con zona accesa. Usa `focus` e le animazioni attuali | — |
| T-903 | UI | Allenamento, pausa e riepilogo | T-901, T-902 |
| T-904 | UI | Home "Ho X minuti" con trascinamento e pagina "Tutti gli allenamenti" | T-901, T-902 |
| T-905 | UI | Dettagli dell'allenamento | T-901, T-902 |
| T-906 | UI | Storico e impostazioni | T-901 |
| T-907 | CORE | Icona e colori di installazione in blu | T-901, tua approvazione dell'icona |
| **M9b – Livelli ed esercizi** | | | |
| T-908 | CORE | Scale, scelta della variante per livello, validatore. Mai lo stesso esercizio due volte nello stesso blocco | — |
| T-909 | CORE | Salvataggio e backup di livello e scelte | T-908 |
| T-910 | ANIM | Esercizi nuovi, gruppo 1: forza (1–10 della proposta) | T-902 |
| T-911 | ANIM | Esercizi nuovi, gruppo 2: core, cardio, mobilità (11–20) | T-902 |
| T-912 | CORE | 12 allenamenti verificati ai tre livelli e nomi senza "base" o "avanzato" | T-908, T-910, T-911, tua approvazione dei nomi |
| T-913 | UI | Livello nella Home e nelle Impostazioni, "più facile / più difficile" nei dettagli | T-904, T-905, T-906, T-909 |
| T-914 | Tu | Ascolto dei nomi nuovi, insieme a T-704 | T-910, T-911 |

**Ordine:** T-901, T-902 e T-908 in parallelo. Poi T-903…T-906 insieme a T-910 e T-911. Infine T-907, T-909, T-912, T-913.
**Conflitti:** T-903…T-906 toccano `App.tsx`. Integrarli uno alla volta.
**Validazione:** spostare T-802 (suite finale) e T-804 (validazione finale) dopo M9b, perché le schermate cambiano. T-803 resta valido subito per installazione e uso offline. Va ripetuto alla fine per la grafica.
**Registro:** aggiungere T-901…T-914 al registro prima di assegnarli. Oggi manca un comando per farlo: il PM lo aggiunge agli script con revisione.

## 4. Scelte tecniche
- Nessuna libreria nuova.
- Il carattere è un file nel progetto (licenza aperta OFL). Funziona offline.
- Il livello usa CSS `clip-path` su due copie della schermata, come nel prototipo.

## 5. Le tue verifiche
1. Piano e modifiche ai requisiti: approvati (D-071).
2. Scegliere l'icona blu (T-907) e i nomi degli allenamenti (T-912).
3. Provare M9a sul telefono prima di M9b.
4. Ascoltare i nomi (T-704, T-914).

## 6. Rischi
| Rischio | Mitigazione |
|---|---|
| Due copie della schermata rallentano il telefono | Misura dei fotogrammi in T-901. Alternativa: due copie solo di numero, nome e figura |
| Testo poco leggibile quando il bordo lo attraversa | Contrasto minimo 4,5:1 su entrambi i colori. Prova a due metri |
| Trascinare i minuti disturba lo scorrimento o i lettori di schermo | Pulsanti − e + sempre presenti |
| Zona accesa troppo estesa (burpee) | Rivedere `focus` in T-902 |
| Cautele o istruzioni sbagliate nei nuovi esercizi | Fonte autorevole letta per intero per ogni esercizio, citata nel report |
| Le combinazioni di livelli sbilanciano un allenamento | Test su 12 allenamenti × 3 livelli: durata, doppioni, zone |

## Note dalle revisioni, da inserire nelle specifiche T-903…T-906

- `Level` (T-901): i figli non hanno stato o animazioni CSS proprie. Passa la fase della figura come proprietà, uguale nei due strati.
- `Level`: `:hover` e `:active` non si vedono sotto il colore. Riporta l’effetto della pressione sullo strato sopra.
- `Level`: aggiungi il test con contenuto più alto dello schermo (`grid-template`, `min-height: 0`) alla prima schermata che lo usa.
- Carattere: `→` e `←` non ci sono. Usa icone disegnate.
- `BodyFigure` (T-902): tratta `title=""` come assente. Valuta il burpee in piccolo e gli arti lontani nel tema scuro.

## Note dalla revisione di T-908

- Prima di collegare le 12 scale (T-910, T-911): aggiungi i test su un legame che torna a un altro esercizio e su `secondsPerRep` decimale.
- T-912: evita due varianti della stessa scala nello stesso blocco. Così le scelte dell’utente e il livello Principiante funzionano sempre. Controlla le ripetizioni dispari negli esercizi per lato.
- T-913: se la variante scelta è già nel blocco, il pulsante spiega perché non ha effetto.
- Squat: il modello ammette una sola catena, senza bivi. T-910 decide l’ordine tra gambero e salto secondo la proposta approvata.

## Note dalla revisione di T-904, da chiudere prima della PR di M9a (T-907)

- Un doppio tocco su una voce del pannello della categoria può arrivare su Inizia. Ignora i tocchi sulla Home per 500 ms dopo la chiusura.
- A 640×300 i pulsanti − e + sono tagliati. Sotto 320 px di altezza la Home deve scorrere o ridursi.
- Le pastiglie dell’elenco ripartono da sinistra al ritorno. La pastiglia scelta deve restare visibile.
- `BreathCircle` non è più usato: toglilo.
- Pannello della categoria: se si riapre mentre la chiusura è in corso, resta chiuso o si richiude (evento `close` e `popstate` arrivano dopo). Un test E2E è fallito una volta su 61 per questo. Rendi il pannello coerente con la rotta e aggiungi un test che riapre subito.
- Dalla revisione di T-906: togli da `HistoryScreen` i parametri senza uso (`workouts`, `catalog`); usa `TopBar` anche nei dettagli; scrivi `:where(.l-page button)` per non dipendere dall’ordine del CSS; aggiungi un test sull’assenza del messaggio di errore e uno sulla posizione dell’interruttore spento; dopo Annulla o "Sì, importa" riporta il fuoco su "Importa backup".

## Ordine dopo il lavoro di Codex (2026-12-22)

1. T-907, poi la PR di M9a verso `main`: solo grafica e icona.
2. Dopo M9a: integrazione di T-909 (PR 46), T-910 (PR 42) e T-911 (PR 43), già approvati da revisori Codex. Prima i conflitti sul catalogo, poi la suite completa sul codice unito.
3. T-912 segue `docs/T-912-PROPOSTA.md` del ramo `codex/proposta-t-912` (commit `b3e1d7f`), da unire con il punto 2.
4. T-913 parte dal prototipo del ramo `codex/audit-m9-prototipo` (commit `07a9780`).

Rilievi dell’audit Codex (D-074), dopo M9a:
- **T-916, animazioni:** Burpee (scatto dei gomiti), Bruco (mani sospese insieme), Gatto e mucca (schiena rigida). Dipende da T-910 e T-911. Precede T-912.
- **T-917, interfaccia:** serie non concludibile da tastiera, figura assente nella Home sotto circa 560 px di altezza, zoom a due dita bloccato nella Home, fuoco perso dopo Annulla in pausa. Dipende da T-907. Precede T-913.
- **Senza task:** Bicicletta, Skip alto, Calciata ai glutei, appoggi e posizioni distese.
- Durante T-917 correggi il nome del test di T-918 in `PreStartScreen.test.tsx`: il requisito è REQ-WK-01, non REQ-WK-05.

## Note dalla revisione di T-917, senza task

- Il fuoco va su `BODY` dopo Pausa → Riprendi e a fine allenamento, se l’ultima serie è a ripetizioni. Era così anche prima di T-917.
- `run.css`: `box-sizing: content-box` è superfluo. Nessun test copre `.run:focus`.
- A 320×640 la figura della Home è alta 38 px, a 360×640 59 px. Da 640 px l’aspetto è quello approvato.
- T-913: se la lettura delle impostazioni supera 2 secondi, la Home mostra per un momento Principiante. Una quantità già cambiata nei dettagli passa senza avviso all’esercizio del livello salvato.

## Dopo M9b

M9b è in `main` (PR 53). **T-919** (D-077): ripetizioni delle varianti a parità di durata. Precede T-802 e T-804.
