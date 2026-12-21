# PRODUCT REQUIREMENTS – Home Workout v1

Versione: **0.1 (BOZZA)** · Data: 2026-12-21 · Stato: in definizione con l'utente (Fase 2)

Fonti: richiesta iniziale dell'utente, decisioni D-001…D-015 (`DECISIONS_LOG.md`), risposte alla Fase 2 (Q2-1…Q2-5).

## Convenzioni

- **Priorità**: MUST (obbligatorio per la v1), SHOULD (atteso nella v1, rinviabile solo con approvazione), COULD (se c'è tempo), LATER (dopo la v1).
- **Verifica**: U = test unitario · C = test di componente · E = test end-to-end (Playwright, emulazione Android) · M = prova manuale su telefono Android reale · R = revisione del Requirements Reviewer.
- I requisiti marcati **⚠ DA CONFERMARE** dipendono da domande aperte (sezione finale).
- Un requisito cambia solo con approvazione dell'utente, registrata in `DECISIONS_LOG.md`.

---

## 1. Home page

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-HOME-01 | All'apertura l'app mostra subito l'elenco dei workout disponibili | MUST | Nessuna schermata intermedia (login, onboarding) prima dell'elenco | — | E |
| REQ-HOME-02 | Workout raggruppati per categoria: Full Body, Parte alta, Parte bassa, Core, Cardio, Mobilità | MUST | Ogni workout appartiene ad almeno una categoria; si può filtrare per categoria | REQ-WK-01 | C, E |
| REQ-HOME-03 | Filtro per durata: 10–15 min e 20–30 min | MUST | Il filtro mostra solo i workout la cui durata calcolata cade nell'intervallo | REQ-WK-05 | U, E |
| REQ-HOME-04 | Ogni scheda workout mostra nome, durata prevista, livello, gruppi muscolari, breve descrizione, numero di esercizi, attrezzatura | MUST | Tutti i 7 campi visibili; attrezzatura = "Nessuna" o "Tappetino" | REQ-WK-01 | C |
| REQ-HOME-05 | Accesso alla funzione "Ho X minuti, cosa mi consigli?" | MUST | Vedi REQ-SUG-01 | REQ-SUG-01 | E |
| REQ-HOME-06 | Accesso allo storico | MUST | Vedi REQ-HIST-01 | — | E |

## 2. Modello dei workout

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-WK-01 | Un workout ha: nome, descrizione, categorie, livello, attrezzatura, uno o più blocchi | MUST | Dati tipizzati; un workout senza blocchi è rifiutato dal validatore | — | U |
| REQ-WK-02 | Un blocco ha: numero di round, lista ordinata di esercizi, pausa tra round | MUST | — | REQ-WK-01 | U |
| REQ-WK-03 | Ogni esercizio nel blocco è **a ripetizioni** (n reps) oppure **a tempo** (n secondi) | MUST | Entrambi i tipi possono coesistere nello stesso workout | REQ-EX-01 | U |
| REQ-WK-04 | Parametri configurabili: ripetizioni, durata, round, pausa tra esercizi, pausa tra round, tempo di transizione, countdown iniziale | MUST | Ogni parametro ha un valore di default e limiti min/max | — | U |
| REQ-WK-05 | La durata prevista è calcolata automaticamente (non scritta a mano) | MUST | Durata = somma di preparazione, esercizi (reps × secondi stimati per rep), transizioni e pause; scarto con un'esecuzione simulata senza interventi = 0 s | REQ-EX-01 | U |
| REQ-WK-06 | Workout a tempo stile intervalli (es. 40 s lavoro / 20 s recupero) | MUST | Configurabile con i parametri di REQ-WK-04 | REQ-WK-03 | U |

## 3. Catalogo esercizi

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-EX-01 | Ogni esercizio ha: nome IT, descrizione, muscoli, istruzioni, errori comuni, livello, animazione, varianti più facili/difficili (se esistono), secondi stimati per ripetizione | MUST | Il validatore rifiuta esercizi con campi obbligatori mancanti | — | U |
| REQ-EX-02 | Solo esercizi a corpo libero o con tappetino | MUST | Nessun esercizio richiede altra attrezzatura | — | R |
| REQ-EX-03 | Ogni esercizio ha un'animazione con figura SVG parametrica (D-013) | MUST | Animazione in loop, mostra posizione iniziale e finale | REQ-ANI-01 | C, M |
| REQ-EX-05 | Nome in italiano quando esiste un termine comune; altrimenti il termine inglese usato in palestra, con `nome parlato` in grafia fonetica per la voce (D-028) | MUST | Ogni esercizio ha `nome` e `nome parlato`; verificati a orecchio su Android | — | U, M |
| REQ-EX-04 | Contenuti v1: circa 25 esercizi e 12 workout (2 per categoria) (D-024) | MUST | Elenco approvato dall'utente prima della realizzazione; ogni categoria ha ≥ 2 workout | REQ-EX-01 | R |

## 4. Schermata prima della partenza

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-PRE-01 | Mostra nome, durata prevista, elenco esercizi, numero di round | MUST | — | REQ-WK-05 | C |
| REQ-PRE-02 | Mostra **qui** (e solo qui) istruzioni e indicazioni di ogni esercizio (D-014) | MUST | Istruzioni ed errori comuni consultabili per ogni esercizio, con anteprima dell'animazione | REQ-EX-01 | C |
| REQ-PRE-03 | Permette di modificare reps, round e pause prima di partire (Q2-4) | MUST | La durata prevista si aggiorna subito; le modifiche non alterano il workout originale salvo conferma | REQ-WK-04 | C, E |
| REQ-PRE-04 | Pulsante START grande; alla pressione parte un countdown 3-2-1 | MUST | Countdown visibile a schermo intero | REQ-RUN-01 | E |

## 5. Modalità allenamento

Principio (D-014): durante il workout **solo** le informazioni essenziali, leggibili a ~2 m con il telefono appoggiato.

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-RUN-01 | La schermata esercizio mostra solo: nome esercizio, animazione, reps o timer, round corrente/totale, tempo trascorso, barra di avanzamento | MUST | Nessun testo di istruzioni durante l'esercizio | REQ-ANI-01 | C, R |
| REQ-RUN-02 | Leggibilità a distanza | MUST | Nome e reps/timer occupano almeno il 10% dell'altezza dello schermo ciascuno; contrasto ≥ 7:1 | — | C, M |
| REQ-RUN-03 | Esercizio a ripetizioni: avanza da solo dopo il tempo stimato (reps × secondi per rep); un tocco ovunque sullo schermo lo chiude prima (Q2-1, risposta c) | MUST | Avanzamento automatico al secondo previsto ± 100 ms; il tocco chiude subito e passa alla transizione | REQ-WK-05 | U, E |
| REQ-RUN-04 | Esercizio a tempo: countdown visibile, avanzamento automatico allo zero | MUST | ± 100 ms rispetto all'orologio di sistema | — | U |
| REQ-RUN-05 | Transizione: segnala fine esercizio, mostra il prossimo esercizio (nome + animazione) e un countdown ben visibile, poi avvia da solo | MUST | Durata = tempo di transizione configurato | REQ-WK-04 | U, E |
| REQ-RUN-06 | Pausa: schermata "RIPOSO", countdown, "Recupera e preparati!", anteprima del prossimo esercizio, avvio automatico al termine | MUST | — | REQ-WK-04 | U, E |
| REQ-RUN-07 | Controlli: PAUSA/RIPRENDI, SALTA ESERCIZIO, RICOMINCIA ESERCIZIO, SALTA PAUSA, TERMINA WORKOUT | MUST | Ogni azione in ogni fase produce lo stato atteso (tabella di transizioni testata); TERMINA chiede conferma | REQ-RUN-08 | U, E |
| REQ-RUN-08 | Timer senza deriva: calcolati da timestamp assoluti | MUST | Dopo 30 min simulati con 50 pause/riprese casuali lo scarto è 0 ms (orologio finto); su telefono reale < 1 s su 30 min | — | U, M |
| REQ-RUN-09 | Lo schermo resta acceso durante il workout (Wake Lock) | MUST | Lo schermo non si spegne in 30 min di workout | — | M |
| REQ-RUN-10 | Schermo intero all'avvio del workout | SHOULD | Uscita dal fullscreen senza interrompere il workout | — | E, M |
| REQ-RUN-11 | Layout verticale e orizzontale (telefono, tablet, monitor) | MUST | Nessun elemento tagliato o sovrapposto a 360×640, 640×360, 800×1280, 1920×1080 | — | E |
| REQ-RUN-12 | Quando l'app va in background il workout va in pausa da solo (D-023) | MUST | Al ritorno lo stato è PAUSA con lo stesso tempo residuo del momento dell'uscita (± 100 ms) | REQ-RUN-08 | U, E, M |
| REQ-RUN-13 | Schermata finale: riepilogo (durata reale, esercizi, round completati) | MUST | Dati uguali a quelli salvati nello storico | REQ-HIST-01 | C, E |
| REQ-RUN-14 | Layout "Tappetino" (D-031): numero gigante in alto, nome sotto, figura sulla fascia del tappetino, Pausa e Salta in basso (D-030) | MUST | Corrisponde al prototipo `prototypes/layout-lab-3/` | REQ-RUN-01 | C, R |
| REQ-RUN-15 | Numeri sempre pieni e leggibili, senza tagli, sfumature o ombre (D-033) | MUST | Nessun effetto di riempimento sul testo | REQ-RUN-14 | C, R |
| REQ-RUN-16 | Avanzamento della fase mostrato dalla fascia del tappetino che si riempie col colore della fase | MUST | Larghezza riempita = frazione di tempo trascorso ± 1% | REQ-RUN-14 | U, C |
| REQ-RUN-17 | Visual della schermata di riposo | ⚠ DA SCEGLIERE (D-034) | — | — | — |
| REQ-UI-01 | Tema scuro e tema chiaro selezionabili nelle impostazioni (D-032) | MUST | Tutti i colori passano da variabili di tema; contrasto testo ≥ 4.5:1 in entrambi i temi; scelta salvata | REQ-DATA-01 | C, E |

## 6. Animazioni

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-ANI-01 | Figura SVG parametrica: pose chiave, interpolazione, cinematica inversa per mani/piedi a terra (D-013) | MUST | Mani/piedi ancorati non si spostano più di 1 unità durante il ciclo | — | U |
| REQ-ANI-02 | Fluidità | MUST | ≥ 50 fps su telefono Android di fascia media | — | M |
| REQ-ANI-03 | Ritmo dell'animazione coerente con i secondi stimati per ripetizione | SHOULD | Un ciclo di animazione = una ripetizione | REQ-EX-01 | U |
| REQ-ANI-04 | Editor di pose interno (strumento di sviluppo, non incluso nell'app) | SHOULD | Permette di creare un nuovo esercizio senza calcoli manuali | — | R |

## 7. Audio e feedback

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-AUD-01 | Segnali sonori per: ultimi 3 s di ogni fase, inizio esercizio, fine esercizio, inizio pausa, fine workout (D-021) | MUST | Ogni evento produce il suono del set scelto; latenza < 100 ms | — | U, M |
| REQ-AUD-02 | Voce italiana: annuncia **solo il nome** dell'esercizio all'inizio della transizione (D-022), "Riposo", "Allenamento completato" (D-028) | MUST | Nessun prefisso tipo "Prossimo:"; la voce legge il campo `nome parlato` dell'esercizio | REQ-EX-05 | U, M |
| REQ-AUD-03 | Vibrazione sugli stessi eventi | SHOULD | — | — | M |
| REQ-AUD-04 | Suoni, voce e vibrazione attivi di default e disattivabili singolarmente; impostazioni salvate | MUST | Le impostazioni restano dopo il riavvio | REQ-DATA-01 | U, E |
| REQ-AUD-05 | Set di suoni A · Classico (D-027): beep sinusoidali generati, nessun file audio | MUST | Suoni identici al prototipo `prototypes/sound-lab/` set A | — | M |

## 8. Suggerimento "Ho X minuti"

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-SUG-01 | L'utente inserisce i minuti disponibili (e opzionalmente una categoria) e riceve una proposta: il workout pronto più vicino, con i round adattati (D-026) | MUST | Durata proposta entro ± 2 min dal tempo indicato; almeno 1 round | REQ-WK-05 | U, E |

## 9. Storico

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-HIST-01 | Storico semplice: data, workout, durata reale, completato / interrotto (Q2-5) | MUST | Ogni workout avviato crea una voce; i dati restano dopo la chiusura dell'app | REQ-DATA-01 | U, E |

## 10. Dati e requisiti non funzionali

| ID | Requisito | Priorità | Criteri di accettazione | Dipendenze | Verifica |
|---|---|---|---|---|---|
| REQ-DATA-01 | Dati solo locali (IndexedDB), nessun server (D-003) | MUST | Nessuna richiesta di rete dopo il primo caricamento | — | E |
| REQ-DATA-02 | Esportazione e importazione di storico e workout modificati in JSON | SHOULD | Import di un export produce dati identici | REQ-DATA-01 | U |
| REQ-NFR-01 | PWA installabile su Android, funzionante offline | MUST | Installazione da Chrome; workout completo in modalità aereo | — | M |
| REQ-NFR-02 | Interfaccia in italiano (D-004) | MUST | Nessun testo in altre lingue nell'interfaccia | — | R |
| REQ-NFR-03 | Avvio rapido | SHOULD | Home visibile in < 2 s su telefono di fascia media (dopo installazione) | — | M |
| REQ-NFR-04 | Test automatici in CI su ogni PR (lint, tipi, unit, E2E) | MUST | Pipeline verde richiesta per il merge | — | R |

---

## 11. Fuori scope v1 (LATER)

| ID | Funzionalità | Origine |
|---|---|---|
| LATER-01 | Creazione di workout da zero (editor completo) | Q2-4 |
| LATER-02 | Statistiche, calendario, streak, obiettivi settimanali | Q2-5 |
| LATER-03 | Coach con fotocamera: stickman, conteggio reps, punteggio forma, correzioni | D-015 |
| LATER-04 | Progressione automatica, allenamenti adattivi, giorni di recupero | Richiesta iniziale §6 |
| LATER-05 | Sostituzione di un esercizio durante il workout | Richiesta iniziale §6 |
| LATER-06 | Modalità "ripeti fino alla durata stabilita" | D-025 |
| LATER-07 | Generazione automatica di workout nuovi per "Ho X minuti" | D-026 |

---

## 12. Domande aperte (secondo gruppo)

Q2-6 … Q2-10: vedi conversazione del 2026-12-21. Le risposte aggiorneranno i requisiti marcati ⚠.
