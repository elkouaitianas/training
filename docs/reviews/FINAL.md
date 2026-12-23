# Validazione finale (T-804), parte automatica – Esito: IN ATTESA DELLE PROVE MANUALI

Commit `9b11b6d06a8583168d89919ab7a23e66e7fd5045`. Data: 2026-12-23. Revisore indipendente.
Nessun difetto bloccante. Due difetti da correggere (D1, D2) toccano requisiti MUST. T-804 non si può chiudere prima delle prove T-704, T-803 e T-914 e prima di una decisione su D1 e D2.

## Criteri di completamento (`TEST_STRATEGY.md` §6)

| Criterio | Esito | Prova |
|---|---|---|
| Tutti i MUST in stato PASS | **NON ANCORA** | REQ-RUN-15 e REQ-HIST-01 parziali (D1, D2). 12 MUST aspettano il telefono. La tracciabilità ha righe da correggere |
| Test automatici verdi in CI | PASS | Check `verifica` della PR 61 su questo commit: `success`, E2E compresi |
| Checklist manuale eseguita | IN ATTESA | `docs/MANUAL_TEST_CHECKLIST.md` non esiste. Vale la sezione "Prove sul telefono" |
| Nessun difetto critico o bloccante; limiti documentati | PASS | Sezioni "Difetti" e "Debiti" |
| Approvazione finale del Reviewer | IN ATTESA | Dopo le prove manuali |

## Comandi

| Comando | Risultato |
|---|---|
| `lint`, `format:check`, `typecheck`, `build` | verdi |
| `test:coverage` | verde; righe 99,38%, rami 98,32% |
| Suite E2E completa | non ripetuta qui: vale la CI |
| Mutazioni del revisore, su una copia | 28 su 28 uccise |

## Difetti

| N. | Gravità | Difetto | Come riprodurlo |
|---|---|---|---|
| D1 | Da correggere | **Riepilogo e Storico mostrano durate diverse per lo stesso allenamento** (REQ-RUN-15). Il dato salvato è uno solo. Il riepilogo tronca i secondi (`Workout/summary.ts`, `formatDuration`), lo storico li arrotonda (`HistoryScreen.tsx:56`) | Inizia, Pausa a 12,7 s, Termina: riepilogo 00:12, storico 00:13. Con 12,2 s sono uguali. Capita quando l'ultimo secondo ha superato la metà |
| D2 | Da correggere | **Se la pagina si chiude o si ricarica durante l'allenamento, lo storico segna 00:00** (REQ-HIST-01, "durata reale"). L'allenamento non si può riprendere. La voce nasce con durata 0 e si aggiorna solo alla fine (`WorkoutSession.tsx`). Android può chiudere un'app in background, quindi può capitare anche dopo una pausa | Inizia, aspetta 1:34, ricarica: compare la Home. Storico: "Interrotto, 00:00" |
| D3 | Minore | Chi prova "Più difficile" e poi torna con "Più facile" lascia una scelta personale sull'esercizio di partenza. Da lì il livello generale non lo cambia più. È conforme a REQ-LEV-02 e si annulla dalle impostazioni, ma può sorprendere | Principiante, Squat, "Più difficile", "Più facile". In Impostazioni resta "Scelte personali: Squat", anche con Avanzato |
| D4 | Minore | "Affondo basso (allungamento anca, lati alternati)" occupa quattro righe durante l'esercizio. Nulla è tagliato, ma a distanza si legge male | "Risveglio in movimento", 360×800 |
| D5 | Minore | Il ramo `main` non ha protezione: GitHub non impone la CI verde prima dell'unione (REQ-NFR-04). Oggi la regola la rispetta solo il processo | API GitHub: `protected: false`, nessuna regola |
| D6 | Minore | Documenti non allineati. REQ-AUD-01 chiede i segnali negli ultimi 3 s di ogni fase; con D-080 la voce li sostituisce nelle serie a ripetizioni. In `TECHNICAL_ARCHITECTURE.md` §10 la tabella `settings` non cita il ritmo | Lettura |

## Percorsi provati

Build di produzione in Chromium, 360×800, tema chiaro e scuro, screenshot guardati.

| Percorso | Esito | Prova |
|---|---|---|
| Primo avvio, "Ho X minuti" | PASS | Home diretta. −, + e trascinamento funzionano. Il cambio di categoria cambia la proposta |
| Elenco, dettagli, varianti | PASS | La durata cambia subito: 10:40 → 10:36 con la variante |
| Allenamento completo, due giri | PASS | Prevista 5:10, reale 05:10. Ordine giusto di conto, serie, transizioni e riposo |
| Tutti i 12 allenamenti, Avanzato, un giro | PASS | Durata reale uguale alla prevista in 12 su 12. Nessun testo tagliato |
| Ripetizioni e ritmo | PASS | Numero, suono e parola cambiano insieme: scarto di pochi millisecondi sull'orologio della pagina. Dopo Pausa nessun suono nuovo, con tutte e cinque le opzioni |
| Lati alternati | PASS | Il conto è per lato, come in `CONTENT_PLAN.md` |
| Pausa, Riprendi, Salta, Indietro, Termina | PASS | Dopo 60 s di pausa il tempo riparte da dov'era |
| App in background | PASS, simulato | Con la pagina nascosta compare "In pausa". Il telefono vero è al passo 6 |
| Ricarica durante l'allenamento | **DIFETTO** | D2 |
| Storico | **DIFETTO** | D1. Le statistiche non esistono: sono fuori dalla v1 (LATER-02) |
| Impostazioni, tema | PASS | Effetto immediato |
| Esporta e importa | PASS | Livello, scelte, ritmo e storico tornano |
| Aggiornamento da una versione vecchia | PASS | Installata la build `e154b65` (prima di M9), aggiunte tre voci, tema scuro e voce spenta. Dopo l'aggiornamento i dati ci sono tutti; livello Principiante e ritmo Onda |
| Offline | PASS | Dopo l'aggiornamento, senza rete: ricarica, impostazioni, storico, avvio |

## Requisiti non funzionali

| Controllo | Esito | Prova |
|---|---|---|
| Bersagli e nomi | PASS | In 24 schermate per tema nessun comando sotto 48 px e nessuno senza nome |
| Contrasto | PASS | Nessun testo attivo sotto 4,5:1. Solo il "−" disattivato è più basso (2,1–3,4), ed è ammesso |
| Movimento ridotto | PASS | Figura ferma in Home e in allenamento |
| Peso | PASS | JS 449 kB (137 kB compressi), CSS 20 kB, totale 831 kB |
| Richieste esterne, console | PASS | Nessuna richiesta fuori dall'origine. Nessun errore o avviso |
| Dati personali | PASS nei file, **nota** nella cronologia | Nei file c'è solo il nome dell'account nell'indirizzo del repository. Alcuni commit pubblici contengono come autore l'e-mail personale del proprietario |

## Dipendenze (solo segnalazione)

- `npm audit`: 0 vulnerabilità nelle dipendenze di produzione. 4 moderate negli strumenti di sviluppo: `glob`, `minimatch`, `workbox-build`, `vite-plugin-pwa`. Non entrano nell'app. La correzione proposta è un passo indietro a `vite-plugin-pwa` 1.1.0: sconsigliata.
- Licenze: React e React DOM MIT, Dexie Apache-2.0, font OFL con la licenza inclusa. Negli strumenti: MIT, ISC, BSD, Apache-2.0, BlueOak, MPL-2.0, CC-BY-4.0. Nessun problema trovato.

## Requisiti MUST

"Mutazione": ho rotto il codice e un test è fallito. "App": visto nella build di produzione. "Test": test presente con l'ID, senza una mutazione mia. "M": manca la prova sul telefono.

| Requisito | Prova | Esito |
|---|---|---|
| HOME-01, HOME-02, HOME-04, HOME-06 | App, test | PASS |
| HOME-03 | Test | PASS |
| HOME-05 | App, mutazione | PASS |
| WK-01, WK-02, WK-03, WK-04, WK-06, WK-07 | Test | PASS |
| WK-05 | App: prevista = reale in 12 allenamenti | PASS |
| EX-01, EX-02, EX-04 | Test; 47 esercizi e 12 allenamenti contati | PASS |
| EX-03 | App, test | PASS; M |
| EX-05 | Test sui nomi | M (T-704, T-914) |
| PRE-01, PRE-04 | App, test | PASS |
| PRE-02, PRE-03 | App, mutazione | PASS |
| RUN-01, RUN-05, RUN-07, RUN-16, RUN-17 | App, test | PASS |
| RUN-02 | Test, contrasto | PASS; M a 2 metri |
| RUN-03, RUN-06, RUN-08, RUN-09, RUN-18 | App, mutazione | PASS |
| RUN-04, RUN-13 | Test, CI | PASS |
| RUN-10, RUN-14 | Mutazione | PASS; M |
| RUN-11 | Mutazione | M |
| RUN-15 | App, mutazione | **PARZIALE** (D1) |
| UI-01 | App, mutazione | PASS |
| UI-02 | Screenshot | PASS |
| SET-01 | App, test | PASS |
| ANI-01, ANI-02 | App, test | PASS |
| ANI-03 | – | M |
| AUD-01, AUD-02, AUD-05 | Mutazione | PASS; M |
| AUD-04 | Mutazione | PASS |
| AUD-06 | App, 3 mutazioni | PASS; M |
| SUG-01, LEV-01, LEV-02 | App, mutazione | PASS |
| HIST-01 | App, mutazione | **PARZIALE** (D2) |
| DATA-01 | App, E2E | PASS |
| NFR-01 | App offline, E2E | PASS; M |
| NFR-02 | Lettura dei testi: italiano, con i termini ammessi da REQ-EX-05 | PASS |
| NFR-04 | CI verde | PASS; vedi D5 |
| NFR-05 | App, test | PASS |

### Correzioni alla tracciabilità

1. Intestazione: requisiti v1.3, non v1.2. I requisiti futuri arrivano a LATER-08.
2. File inesistenti: `PreWorkout.test.tsx` (PRE-01, PRE-02) è `PreStartScreen.test.tsx`; `history.test.ts` (HIST-01) è `historyRepo.test.ts`, più `HistoryScreen.test.tsx`; `exercises.visual.spec.ts` (ANI-01) non esiste.
3. File che non contengono l'ID citato: HOME-03 in `HomeScreen.test.tsx`, HOME-06 in `ListScreen.test.tsx`, WK-07 in `duration.test.ts` (è in `compile.test.ts`), RUN-01 in `run.visual.spec.ts`, RUN-13 in `visual/run.spec.ts`, AUD-05 in `cues.test.ts` (è in `sounds.test.ts`).
4. AUD-06: aggiungi `rhythm.test.ts`, `voice.test.ts`, `runner.test.ts`, `backup.test.ts`, `Settings.test.tsx`, `settings.spec.ts`, `rhythm.spec.ts`. Manca la prova M.
5. Stati vecchi: NFR-02 "NON INIZIATO", NFR-04 "IN REVISIONE", ANI-02 "IN SVILUPPO".
6. NFR-02 e NFR-03 non compaiono in nessun test. Lo script di controllo degli ID promesso nel documento non esiste. L'ho sostituito qui con una ricerca.

## Debiti noti

| Debito (verbale) | Prima della fine? | Motivo |
|---|---|---|
| D1, durate diverse | **Sì** | MUST; correzione piccola |
| D2, durata 00:00 | **Sì**, almeno la durata | MUST. La ripresa dell'allenamento sarebbe una funzione nuova |
| Tracciabilità e D6 | **Sì** | Il §6 si basa su quei documenti |
| Precisazioni di D-080 da confermare | **Sì** | Il registro le segna "da confermare" |
| Fuoco perso dopo Pausa, Riprendi e fine (T-917) | No | Riguarda tastiera e lettore di schermo; i comandi restano raggiungibili |
| Esc e Indietro non chiudono la conferma di Termina (T-903) | No | C'è "Annulla" |
| Lettura dei dati oltre 2 s: valori iniziali (T-913) | No | Caso raro; le scelte salvate non si perdono |
| Voce solo straniera: parole e colpi insieme (T-921) | No | Dipende dal telefono; si vede al passo 3 |
| Bruco, cambio di direzione brusco (T-916) | No | Si guarda al passo 10 |
| Figura piccola sotto 360×640 (T-917) | No | Fuori dalle misure richieste |
| Mutazioni sopravvissute e pulizia dei fogli di stile (T-906, T-908, T-913, T-916, T-919) | No | Nessun effetto visibile |
| Pagine di prova `?fixture=` nella build (5 kB) | No | Usano un database separato |
| 4 avvisi di `npm audit` | No | Solo strumenti di sviluppo |

## Prove sul telefono

> Nota del PM, 2026-12-23 (D-081): i suoni Onda, Respiro e Battito sono tolti. Al passo 3 la voce dice "tre, due, ultima", senza un suono che segue il corpo. Al passo 8 prova Conta e Come prima, poi rimetti Ultime tre.

Serve circa un'ora e un quarto. Alza il volume. Segna "ok" oppure il numero del passo e che cosa è successo.

**A. Installazione e allenamento vero (T-803)**

1. **Apri l'app.** Se non c'è, apri il sito in Chrome e scegli "Installa app". Se c'è già, chiudila del tutto e riaprila due volte.
   *Deve succedere:* l'icona è la figura bianca in affondo su blu. La Home compare in meno di 2 secondi. In Impostazioni c'è "Ritmo delle ripetizioni".
2. **Attiva la modalità aereo.** Chiudi e riapri l'app. Scegli 30 minuti, leggi la durata sotto il nome dell'allenamento e premi Inizia. Avvia insieme il cronometro di un altro orologio.
   *Deve succedere:* l'app parte senza rete. Chrome non mostra messaggi. Il conto va da 10 a 1 e la voce dice il primo esercizio.
3. **Appoggia il telefono a 2 metri e allenati senza toccarlo.**
   *Deve succedere:* leggi numero e nome da lontano. La figura si muove senza scatti. Il numero delle ripetizioni scende. Il suono segue il corpo e la voce dice "tre, due, ultima". Negli esercizi a tempo senti tre colpi alla fine. Nelle transizioni la voce dice solo il nome.
4. **Osserva i riposi.**
   *Deve succedere:* la voce dice "Riposo". Il cerchio guida il respiro. Il telefono vibra ai cambi. Negli ultimi 5 secondi vedi il prossimo esercizio.
5. **Arriva alla fine, poi apri lo Storico.**
   *Deve succedere:* lo schermo non si è mai spento. La voce dice "Allenamento completato". La durata è quella letta al passo 2 e lo scarto dal cronometro è sotto 1 secondo, più il tuo tempo di reazione. L'allenamento è nello Storico.

**B. Interruzioni e ritmi (T-803)**

6. **Avvia un allenamento da 10 minuti.** Durante un esercizio passa a un'altra app per 20 secondi, poi torna. Premi Riprendi.
   *Deve succedere:* trovi "In pausa" e nessun suono è continuato. Il tempo riparte da dov'era.
7. **Gira il telefono in orizzontale.** Premi Salta, poi Pausa, poi Termina e conferma.
   *Deve succedere:* nulla è tagliato. Ogni comando risponde al primo tocco. Lo Storico dice "Interrotto".
8. **In Impostazioni prova Respiro, Battito, Conta e Come prima.** Per ciascuno fai una serie di Squat. Alla fine rimetti Onda e premi "Esporta backup".
   *Deve succedere:* i ritmi si distinguono e seguono la figura. "Come prima" ha solo i segnali normali. Il file si salva sul telefono.

**C. Ascolto dei 47 nomi (T-704 e T-914)**

Per ogni allenamento apri "Tutti gli allenamenti", metti Giri a 1 e premi Inizia. Ascolta il primo nome. Premi Salta fino al nome dopo e continua così. Scrivi ogni nome pronunciato male.

9. **Livello Principiante:** Core e controllo, Braccia e spalle, Risveglio in movimento, Corpo intero completo, Gambe forti e stabili.
   *Deve succedere:* tutti i nomi si capiscono. Fai attenzione a Crunch, Dead bug, Bird dog, Plank, Squat, Superman.
10. **Livello Intermedio:** Corpo intero completo, Core e controllo, Gambe forti e stabili, Cardio a intervalli.
    *Deve succedere:* come sopra. Fai attenzione a V-up raccolto, Burpee a passi, Skip alto. "Sollevamenti sui polpacci", già sentito al passo 9, è detto solo "Polpacci": dimmi se va bene. In Corpo intero completo guarda anche il Bruco: il movimento deve essere naturale.
11. **Livello Avanzato:** Mobilità e allungamento, Petto, spalle e schiena, Gambe e glutei, Cardio a intervalli, Core e controllo.
    *Deve succedere:* come sopra. Fai attenzione a Guerriero III, V-up, Burpee, Squat del gambero.

**D. Chiusura**

12. **Premi "Importa backup" e scegli il file del passo 8.** Poi togli la modalità aereo.
    *Deve succedere:* compare "Backup importato". Lo Storico torna com'era al passo 8, senza le prove dei nomi.

## Limiti

- Provato solo in Chromium su Linux. Non provati: telefono, lettore di schermo, qualità della voce.
- Gli allenamenti completi usano un orologio simulato. Il controllo del ritmo usa l'orologio vero.
- I dati della versione vecchia sono stati inseriti nel suo database da uno script.
- Le mutazioni sono un campione: le righe con "Test" non ne hanno una mia.
