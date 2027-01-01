# PRODUCT REQUIREMENTS – Home Workout v1

Versione: **1.3 (APPROVATA)** · Data: 2026-12-21 · Stato: approvata dall'utente (D-039; v1.1: CR-01 = D-044, CR-02 = D-045, LATER-08 = D-046; v1.2: D-051; v1.3: CR-03…CR-12 = D-067…D-071, attuati in M9; D-072). Modifiche solo con nuova approvazione.

Fonti: richiesta iniziale dell'utente, decisioni D-001…D-039 (`DECISIONS_LOG.md`), prototipi in `prototypes/`.

## Convenzioni

- **Priorità**: MUST (obbligatorio per la v1), SHOULD (atteso nella v1, rinviabile solo con approvazione dell'utente), LATER (dopo la v1).
- **Verifica**: U = test unitario · C = test di componente · E = test end-to-end (Playwright, emulazione Android) · M = prova manuale su telefono Android reale · R = revisione del Requirements Reviewer.
- Un requisito cambia solo con approvazione dell'utente, registrata in `DECISIONS_LOG.md`.

## Glossario

| Termine | Significato |
|---|---|
| **Workout / allenamento** | Sequenza completa di esercizi, pause e giri. Nell'interfaccia si dice "allenamento" |
| **Giro (round)** | Una ripetizione completa della lista di esercizi di un blocco |
| **Esercizio** | Fase di lavoro: a ripetizioni o a tempo |
| **Transizione** | Breve fase tra due esercizi: mostra il prossimo esercizio e un conto alla rovescia |
| **Riposo** | Recupero programmato (es. 30 s tra un giro e l'altro). Parte del workout |
| **Pausa** | Interruzione decisa dall'utente (pulsante Pausa o app in background). Ferma il tempo |

---

## 1. Home page

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-HOME-01 | All'apertura l'app mostra "Ho X minuti" con un allenamento proposto e **Inizia**. L'elenco completo è a un tocco (D-067) | MUST | Nessuna schermata intermedia (login, onboarding) prima della Home. Inizia avvia subito l'allenamento proposto (D-071) | REQ-SUG-01 | E |
| REQ-HOME-02 | Categorie: Full Body, Parte alta, Parte bassa, Core, Cardio, Mobilità (D-018) | MUST | Ogni workout appartiene ad almeno una categoria; si può filtrare per categoria | REQ-WK-01 | C, E |
| REQ-HOME-03 | Filtro per durata: 10–15 min e 20–30 min (D-018) | MUST | Il filtro mostra solo i workout la cui durata calcolata cade nell'intervallo | REQ-WK-05 | U, E |
| REQ-HOME-04 | Ogni scheda dell'elenco mostra: figura, nome, durata prevista. Il resto (descrizione, muscoli, attrezzatura) sta nei dettagli (D-067, D-071) | MUST | I 3 campi sono visibili; la durata è quella al livello dell'utente | REQ-WK-01, REQ-LEV-01 | C |
| REQ-HOME-05 | "Ho X minuti" è la Home. I minuti vanno da 10 a 30, a passi di 5; all'inizio 20. Si scelgono trascinando il colore oppure con − e + (D-068, D-071) | MUST | Entrambi i modi danno lo stesso risultato; − e + sono usabili da tastiera e lettore di schermo | REQ-SUG-01 | C, E |
| REQ-HOME-06 | Accesso allo storico e alle impostazioni | MUST | Vedi REQ-HIST-01, REQ-SET-01 | — | E |

## 2. Modello dei workout

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-WK-01 | Un workout ha: nome, descrizione, categorie, livello, attrezzatura, uno o più blocchi | MUST | Dati tipizzati; un workout senza blocchi è rifiutato dal validatore | — | U |
| REQ-WK-02 | Un blocco ha: numero di giri, lista ordinata di esercizi, riposo tra i giri | MUST | — | REQ-WK-01 | U |
| REQ-WK-03 | Ogni esercizio nel blocco è **a ripetizioni** oppure **a tempo** (D-017) | MUST | I due tipi possono coesistere nello stesso workout | REQ-EX-01 | U |
| REQ-WK-04 | Parametri configurabili con valori predefiniti: conto alla rovescia iniziale **10 s** (D-072), transizione **5 s**, riposo tra esercizi **0 s**, riposo tra giri **30 s** | MUST | Ogni parametro ha default e limiti min/max documentati | — | U |
| REQ-WK-05 | La durata prevista è calcolata automaticamente | MUST | Durata = preparazione + esercizi (reps × secondi stimati per rep) + transizioni + riposi; scarto con un'esecuzione simulata senza interventi = 0 s | REQ-EX-01 | U |
| REQ-WK-06 | Workout a intervalli (es. 40 s lavoro / 20 s riposo) | MUST | Configurabile con i parametri di REQ-WK-04 | REQ-WK-03 | U |
| REQ-WK-07 | Il workout termina dopo l'ultimo giro (nessuna modalità "fino alla durata", D-025) | MUST | — | — | U |

## 3. Catalogo esercizi

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-EX-01 | Ogni esercizio ha: nome, nome parlato, descrizione, muscoli, istruzioni, errori comuni, livello, animazione, varianti più facili/difficili (se esistono), secondi stimati per ripetizione | MUST | Il validatore rifiuta esercizi con campi obbligatori mancanti | — | U |
| REQ-EX-02 | Solo esercizi a corpo libero o con tappetino | MUST | Nessun esercizio richiede altra attrezzatura | — | R |
| REQ-EX-03 | Ogni esercizio ha un'animazione con figura SVG parametrica (D-013) | MUST | Animazione in loop, mostra posizione iniziale e finale | REQ-ANI-01 | C, M |
| REQ-EX-04 | Contenuti: 47 esercizi e 13 workout, almeno 2 per categoria (D-024, D-070, D-093) | MUST | Elenco approvato dall'utente prima della realizzazione | REQ-EX-01 | R |
| REQ-EX-05 | Nomi in italiano quando esiste un termine comune; altrimenti il termine usato in palestra, con nome parlato in grafia fonetica (D-028) | MUST | Ogni nome parlato verificato a orecchio su Android | — | U, M |

## 4. Schermata prima della partenza

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-PRE-01 | Mostra nome, durata prevista, elenco esercizi, numero di giri, livello. L'elenco degli esercizi viene subito dopo la durata e una riga con livello, giri e riposi (D-101). Si apre con "Vedi esercizi" o dall'elenco (D-071) | MUST | — | REQ-WK-05 | C |
| REQ-PRE-02 | Mostra **qui** (e solo qui) istruzioni ed errori comuni di ogni esercizio, con anteprima dell'animazione (D-014), e "più facile / più difficile" se esistono (REQ-LEV-02) | MUST | Consultabili per ogni esercizio | REQ-EX-01 | C |
| REQ-PRE-03 | Modifica di ripetizioni, durate, giri e riposi prima di partire (D-019). Giri e riposi stanno in un pannello che si apre con un tocco (D-101) | MUST | La durata prevista si aggiorna subito; il workout originale non cambia | REQ-WK-04 | C, E |
| REQ-PRE-04 | Pulsante grande **Inizia**; alla pressione parte il conto alla rovescia iniziale (REQ-WK-04), che occupa tutta la schermata | MUST | — | REQ-RUN-01 | E |

## 5. Modalità allenamento

Principio (D-014): durante il workout **solo** le informazioni essenziali, leggibili a ~2 m con il telefono appoggiato.

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-RUN-01 | La schermata esercizio mostra solo: numero (ripetizioni o secondi), nome, animazione, campo di colore (REQ-RUN-18), Pausa, Salta, e **in piccolo** giro corrente/totale e tempo trascorso (D-038) | MUST | Nessun testo di istruzioni durante l'esercizio; giro e tempo in colore attenuato, in alto | REQ-ANI-01 | C, R |
| REQ-RUN-02 | Leggibilità a distanza | MUST | Numero ≥ 18% dell'altezza dello schermo in verticale; nome ≥ 5%; contrasto testo ≥ 7:1, numeri colorati ≥ 6:1, in entrambi i temi | REQ-UI-01 | C, M |
| REQ-RUN-03 | Esercizio a ripetizioni: avanza da solo dopo il tempo stimato; un tocco ovunque (fuori dai pulsanti) lo chiude prima (D-016). Il numero mostra le ripetizioni che restano (D-079) | MUST | Avanzamento al secondo previsto ± 100 ms; il tocco passa subito alla fase successiva; il numero scende dal totale a 1, al ritmo dell'animazione | REQ-WK-05 | U, E |
| REQ-RUN-04 | Esercizio a tempo: conto alla rovescia, avanzamento automatico allo zero | MUST | ± 100 ms rispetto all'orologio di sistema | — | U |
| REQ-RUN-05 | Transizione: mostra il prossimo esercizio (nome, quantità, animazione; D-101) e il conto alla rovescia nel colore della transizione, poi avvia da solo | MUST | Durata = tempo di transizione configurato | REQ-WK-04 | U, E |
| REQ-RUN-06 | Riposo: tempo residuo, "Riposo", "Dopo: *nome del prossimo esercizio*", avvio automatico al termine | MUST | — | REQ-WK-04 | U, E |
| REQ-RUN-07 | Durante il riposo, visual **respiro guidato** (4 s inspira, 4 s espira, parola "Inspira"/"Espira"); negli **ultimi 5 s** la schermata diventa la transizione verso il prossimo esercizio (D-035) | MUST | Dopo un riposo non c'è una transizione separata; se il riposo dura ≤ 5 s si vede solo la transizione | REQ-RUN-05 | U, E |
| REQ-RUN-08 | Durante esercizio, transizione e riposo sono visibili solo **Pausa** e **Salta** (D-030) | MUST | Nessun altro pulsante visibile | — | C |
| REQ-RUN-09 | Schermata di pausa: **Riprendi**, **Ricomincia esercizio**, **Salta esercizio**, **Termina allenamento**, più esercizio, giro e tempo trascorso (D-030). Durante un esercizio, "Riprendi" fa partire prima un conto di 3 secondi (D-101) | MUST | Termina chiede conferma; ogni azione in ogni fase produce lo stato atteso (tabella delle transizioni testata) | REQ-RUN-10 | U, E |
| REQ-RUN-10 | Timer senza deriva, calcolati da timestamp assoluti | MUST | 30 min simulati con 50 pause/riprese casuali: scarto 0 ms (orologio finto); su telefono reale < 1 s in 30 min | — | U, M |
| REQ-RUN-11 | Lo schermo resta acceso durante il workout (Wake Lock) | MUST | Lo schermo non si spegne in 30 min di workout | — | M |
| REQ-RUN-12 | Schermo intero all'avvio del workout, solo nel browser. L'app installata resta in modalità `standalone` (D-072) | SHOULD | Nell'app installata `requestFullscreen()` non viene chiamato. Uscire dallo schermo intero non interrompe il workout | — | E, M |
| REQ-RUN-13 | Layout verticale e orizzontale (telefono, tablet, monitor) | MUST | Nessun elemento tagliato o sovrapposto a 360×640, 640×360, 800×1280, 1920×1080 | — | E |
| REQ-RUN-14 | Quando l'app va in background il workout va in pausa da solo (D-023) | MUST | Al ritorno: stato Pausa, tempo residuo uguale al momento dell'uscita ± 100 ms | REQ-RUN-10 | U, E, M |
| REQ-RUN-15 | Schermata finale: nome dell'allenamento, completato o interrotto, figura, durata reale in grande, giri ed esercizi completati, quale allenamento della settimana è e i sette giorni (D-101) | MUST | Dati uguali a quelli salvati nello storico. La figura esulta solo se l'allenamento è completato. Con "riduci animazioni" è ferma. "Fine" si può toccare subito | REQ-HIST-01, REQ-HIST-02 | C, E |
| REQ-RUN-16 | Layout "Il livello" (D-068): numero gigante in alto, nome sotto, figura al centro, Pausa e Salta in basso, su un campo di colore pieno | MUST | Corrisponde al prototipo `prototypes/redesign-lab/livello.html` | REQ-RUN-01 | C, R |
| REQ-RUN-17 | Numeri sempre pieni, senza tagli, sfumature o ombre (D-033) | MUST | Nessun effetto di riempimento sul testo | REQ-RUN-16 | C, R |
| REQ-RUN-18 | Il colore pieno mostra il tempo: durante l'esercizio si svuota, nel riposo e nella transizione si riempie (D-069) | MUST | Esercizio: altezza = frazione di tempo che resta ± 1%. Riposo con la transizione che lo segue: un solo riempimento da 0 a 100% ± 1%. Transizione senza riposo e conto iniziale: da 0 a 100% ± 1% | REQ-RUN-16 | U, C |
| REQ-TIP-01 | Nel conto iniziale una cartolina dall'alto mostra una frase approvata, utile o scherzosa (D-082) | MUST | Visibile da 1 a 6 s; muta; un tocco la chiude; copre solo giro e tempo | REQ-PRE-04 | U, E |
| REQ-TIP-02 | Frequenza dei consigli (D-082) | MUST | Una in ognuno dei primi 6 allenamenti (4 utili, 2 scherzose), poi uno su due, alternando i tipi; una frase torna solo dopo tutte le altre del suo tipo; mai un consiglio non vero con le impostazioni attuali | REQ-TIP-01 | U |
| REQ-TIP-03 | I consigli si spengono dalle Impostazioni | MUST | Accesi all'inizio; la scelta resta dopo il riavvio | REQ-SET-01 | U, E |

## 6. Interfaccia e impostazioni

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-UI-01 | Tema **Scuro**, **Chiaro** e **Automatico** (segue il telefono) (D-032, D-036) | MUST | Tutti i colori passano da variabili di tema; scelta salvata | REQ-DATA-01 | C, E |
| REQ-UI-02 | Home, schermata prima della partenza, storico e impostazioni usano lo stesso linguaggio visivo di "Il livello" (D-068) | MUST | Bozze approvate dall'utente prima dello sviluppo di queste schermate (T-501) | REQ-RUN-16 | R |
| REQ-SET-01 | Impostazioni: livello, tema, suoni, voce, vibrazione, conto delle ripetizioni (D-081), consigli (D-082) | MUST | Ogni impostazione si applica subito e resta dopo il riavvio | REQ-DATA-01 | C, E |

## 7. Animazioni

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-ANI-01 | Figura SVG parametrica: pose chiave, interpolazione, cinematica inversa per mani/piedi a terra (D-013) | MUST | Mani/piedi ancorati non si spostano più di 1 unità durante il ciclo | — | U |
| REQ-ANI-02 | Figura a capsule rastremate, arti lontani attenuati, zona che lavora accesa secondo `focus` (D-068) | MUST | Corrisponde al prototipo `prototypes/redesign-lab/livello.html` | REQ-RUN-16 | R |
| REQ-ANI-03 | Fluidità | MUST | ≥ 50 fps su telefono Android di fascia media | — | M |
| REQ-ANI-04 | Ritmo dell'animazione = secondi stimati per ripetizione | SHOULD | Un ciclo di animazione = una ripetizione | REQ-EX-01 | U |
| REQ-ANI-05 | Editor di pose (strumento di sviluppo, non incluso nell'app) | SHOULD | Permette di creare un esercizio senza calcoli manuali | — | R |

## 8. Audio e feedback

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-AUD-01 | Segnali sonori: ultimi 3 s di ogni fase (nelle serie a ripetizioni li sostituisce la voce, D-081), inizio esercizio, fine esercizio, inizio riposo, fine allenamento (D-021) | MUST | Ogni evento produce il suono previsto; latenza < 100 ms | — | U, M |
| REQ-AUD-02 | Voce italiana: all'inizio di ogni transizione e del conto alla rovescia iniziale dice **solo il nome** dell'esercizio (D-022, D-051); all'inizio del riposo "Riposo"; alla fine "Allenamento completato" (D-028) | MUST | Nessun prefisso tipo "Prossimo:"; legge il nome parlato | REQ-EX-05 | U, M |
| REQ-AUD-03 | Vibrazione sugli stessi eventi | SHOULD | — | — | M |
| REQ-AUD-04 | Suoni, voce e vibrazione attivi di default e disattivabili singolarmente | MUST | Scelte salvate | REQ-SET-01 | U, E |
| REQ-AUD-05 | Set di suoni A · Classico (D-027): beep generati, nessun file audio | MUST | Uguali al prototipo `prototypes/sound-lab/`, set A | — | M |
| REQ-AUD-06 | Conto delle ripetizioni a voce. Opzioni: Ultime tre (iniziale: "tre, due, ultima"), Conta (tutte le ripetizioni), Come prima (tre colpi finali). Nessun suono segue il movimento (D-080, D-081) | MUST | La parola coincide con il numero mostrato; la voce si ferma con pausa, salta e fine; senza voce italiana restano i colpi; "Come prima" dà gli stessi segnali di prima; scelta salvata | REQ-ANI-04, REQ-SET-01 | U, E, M |

## 9. Suggerimento "Ho X minuti"

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-SUG-01 | L'utente indica i minuti (e se vuole una categoria); l'app propone un workout pronto adattando i giri (D-026). Tra quelli adatti sceglie quello fatto meno di recente (D-101) | MUST | Adatti: entro ± 2 min. Vengono prima quelli con al massimo 6 giri per blocco, o con i giri originali se sono di più. A parità vince il più vicino ai minuti. Con lo storico vuoto la proposta è la più vicina tra gli adatti. Se nessuno è entro ± 2 min: il più vicino, con la durata reale mostrata (D-064); almeno 1 giro | REQ-WK-05, REQ-HIST-01 | U, E |

## 9bis. Livelli (D-070)

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-LEV-01 | L'utente sceglie un livello generale: Principiante (iniziale), Intermedio, Avanzato. Ogni workout usa le varianti adatte. Eccezione: "Circuito classico" tiene i suoi esercizi (D-095) | MUST | Si cambia da Home, dettagli e impostazioni; resta dopo il riavvio; mai lo stesso esercizio due volte nello stesso blocco a causa dell'adattamento | REQ-EX-01, REQ-DATA-01 | U, E |
| REQ-LEV-02 | Prima della partenza l'utente cambia un esercizio con "più facile" o "più difficile"; l'app ricorda la scelta | MUST | La scelta vale in ogni workout e prevale sul livello generale; si annulla dalle impostazioni; il pulsante manca se la variante non esiste | REQ-LEV-01 | U, C, E |

## 9ter. Coach (D-084…D-095, in sviluppo)

Con il Coach spento l'app non cambia. Con il Coach acceso queste regole prevalgono su REQ-RUN-01, 03, 05, 07, 08, 18, REQ-AUD-06 e REQ-DATA-01.

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-COA-01 | La serie contata finisce quando le ripetizioni sono fatte; un tocco la chiude prima. Durante l'attesa della posizione il tocco non fa nulla: c'è "Salta" (D-098) | SHOULD | La durata mostrata prima della partenza è "circa" | REQ-RUN-03 | U, E |
| REQ-COA-02 | Prima di ogni serie contata l'app aspetta che la persona sia in posizione e ferma | SHOULD | Dopo 40 s la serie passa a tempo e l'app lo dice | REQ-RUN-05 | U, E |
| REQ-COA-03 | Voce e colore seguono le ripetizioni contate, non il tempo | SHOULD | La voce dice ogni ripetizione contata, qualunque sia la scelta del conto a voce. Con la voce spenta tace (D-098) | REQ-AUD-06, REQ-RUN-18 | U, E |
| REQ-COA-04 | Durante la serie l'utente si vede come sagoma in un riquadro piccolo | SHOULD | Nessun video durante la serie | REQ-RUN-01 | E, M |
| REQ-COA-05 | Lo storico segna la durata vera, attese comprese | SHOULD | Una serie lenta non accorcia lo storico | REQ-HIST-01 | U |
| REQ-COA-06 | Nessuna immagine è salvata o inviata. Il modello si scarica una volta, alla prima accensione, poi funziona senza rete | SHOULD | Nessuna richiesta verso altri siti | REQ-DATA-01 | E |

## 10. Storico

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-HIST-01 | Storico semplice: data, workout, durata reale, completato / interrotto (D-020) | MUST | La voce nasce dopo 1 minuto o dopo il primo esercizio completato (D-101). La data è quella di partenza. Un avvio più breve non lascia traccia; i dati restano dopo la chiusura dell'app | REQ-DATA-01 | U, E |
| REQ-HIST-02 | Storico con settimana, calendario ed elenco (D-101) | MUST | Settimana da lunedì: numero di allenamenti e minuti, interrotti compresi; se è vuota, una frase al posto dello zero. Calendario del mese con frecce: giorno pieno se c'è un allenamento completato, solo il bordo se sono tutti interrotti. Elenco diviso per mesi, dal mese mostrato all'indietro. Un tocco su un giorno mostra solo quel giorno; un secondo tocco o "Mostra tutti" riporta l'elenco. Corrisponde a `prototypes/stats-lab/storico.html` | REQ-HIST-01 | U, C, E |

## 11. Dati e requisiti non funzionali

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-DATA-01 | Dati solo locali (IndexedDB), nessun server (D-003) | MUST | Nessuna richiesta di rete dopo il primo caricamento | — | E |
| REQ-DATA-02 | Esportazione e importazione in JSON di storico e impostazioni, compresi livello e scelte per esercizio | SHOULD | L'import di un export produce dati identici; un backup precedente senza livello resta importabile | REQ-DATA-01 | U |
| REQ-NFR-01 | PWA installabile su Android, funzionante offline | MUST | Installazione da Chrome; workout completo in modalità aereo | — | M |
| REQ-NFR-02 | Interfaccia in italiano (D-004) | MUST | Nessun testo in altre lingue, salvo i nomi di esercizi ammessi da REQ-EX-05 | — | R |
| REQ-NFR-03 | Avvio rapido | SHOULD | Home visibile in < 2 s su telefono di fascia media, dopo l'installazione | — | M |
| REQ-NFR-04 | Test automatici in CI su ogni PR (lint, tipi, unit, E2E) | MUST | Pipeline verde richiesta per il merge | — | R |
| REQ-NFR-05 | Accessibilità di base | MUST | Pulsanti ≥ 48×48 px con etichetta per lettori di schermo; rispetto di "riduci animazioni" del sistema | — | C |

---

## 12. Fuori scope v1 (LATER)

| ID | Funzionalità | Origine |
|---|---|---|
| LATER-01 | Creazione di workout da zero (editor completo) | D-019 |
| LATER-02 | Streak, obiettivi settimanali, grafici di andamento. Settimana e calendario sono in REQ-HIST-02 (D-101) | D-020 |
| LATER-03 | Coach con fotocamera: stickman, conteggio ripetizioni, punteggio della forma, correzioni | D-015 |
| LATER-04 | Progressione automatica, allenamenti adattivi, giorni di recupero | Richiesta iniziale §6 |
| LATER-05 | Sostituzione di un esercizio durante il workout | Richiesta iniziale §6 |
| LATER-06 | Modalità "ripeti fino alla durata stabilita" | D-025 |
| LATER-07 | Generazione automatica di workout nuovi per "Ho X minuti" | D-026 |
| LATER-08 | Vista frontale della figura ed esercizi visibili solo di fronte (jumping jack, torsioni russe…) | D-046 |
