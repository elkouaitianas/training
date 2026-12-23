# DECISIONS LOG

Ogni decisione ha un ID, la data, chi l'ha presa e lo stato.
Stati: **APPROVATA** (decisa dall'utente), **PROPOSTA** (in attesa dell'utente), **SOSTITUITA**.

| ID | Data | Decisione | Deciso da | Stato |
|---|---|---|---|---|
| D-001 | 2026-12-20 | L'app è per uso personale (nessuna distribuzione pubblica o commerciale) | Utente | APPROVATA |
| D-002 | 2026-12-20 | Piattaforma principale: smartphone Android | Utente | APPROVATA |
| D-003 | 2026-12-20 | Dati salvati solo in locale sul dispositivo, nessuna sincronizzazione | Utente | APPROVATA |
| D-004 | 2026-12-20 | Interfaccia in italiano | Utente | APPROVATA |
| D-005 | 2026-12-20 | Animazioni in stile stilizzato accettate | Utente | APPROVATA |
| D-006 | 2026-12-20 | Livello utenti misto (principiante → intermedio) | Utente | APPROVATA |
| D-007 | 2026-12-20 | Il repository resta pubblico | Utente | APPROVATA |
| D-008 | 2026-12-20 | Integrazione tramite Pull Request per fase | Utente | APPROVATA |
| D-009 | 2026-12-20 | Documentazione salvata e versionata in `docs/` | Utente | APPROVATA |
| D-010 | 2026-12-20 | Scelte tecnologiche di Fase 1 approvate come raccomandate (`TECHNOLOGY_OPTIONS.md`, T1–T10) | Utente | APPROVATA |
| D-011 | 2026-12-20 | Prototipo (spike) animazioni SVG parametriche, separato dall'app (`prototypes/animation-spike/`) | Utente | APPROVATA |
| D-012 | 2026-12-20 | Creato il branch `main`; le fasi si integrano con PR verso `main` | Utente | APPROVATA |
| D-013 | 2026-12-21 | T7 definitiva: animazioni con figura SVG parametrica (stile dello spike approvato) | Utente | APPROVATA |
| D-014 | 2026-12-21 | Principio UX: durante il workout solo informazioni essenziali (esercizio, animazione, reps/timer, round, tempo). Istruzioni e indicazioni solo nella schermata prima della partenza | Utente | APPROVATA |
| D-015 | 2026-12-21 | Milestone futura (dopo il primo rilascio): fotocamera frontale, rilevamento del corpo come stickman, conteggio reps, punteggio della forma e correzioni. Fuori dallo scope della v1 | Utente | APPROVATA |
| D-016 | 2026-12-21 | Q2-1: esercizi a reps avanzano da soli dopo il tempo stimato; un tocco ovunque chiude prima | Utente | APPROVATA |
| D-017 | 2026-12-21 | Q2-2: v1 supporta workout a ripetizioni e a tempo | Utente | APPROVATA |
| D-018 | 2026-12-21 | Q2-3: categorie Full Body, Parte alta, Parte bassa, Core, Cardio, Mobilità; durata come filtro | Utente | APPROVATA |
| D-019 | 2026-12-21 | Q2-4: v1 = modifica parametri prima di partire + "Ho X minuti"; editor da zero dopo la v1 | Utente | APPROVATA |
| D-020 | 2026-12-21 | Q2-5: v1 = storico semplice; statistiche/calendario/streak dopo la v1 | Utente | APPROVATA |
| D-021 | 2026-12-21 | Q2-6: beep negli ultimi 3 s, voce italiana e vibrazione attive di default, disattivabili. Set di suoni da scegliere tramite prototipo | Utente | APPROVATA |
| D-022 | 2026-12-21 | La voce annuncia solo il nome dell'esercizio (senza "Prossimo:") | Utente | APPROVATA |
| D-023 | 2026-12-21 | Q2-7: il workout va in pausa da solo quando l'app va in background | Utente | APPROVATA |
| D-024 | 2026-12-21 | Q2-8: contenuti v1 ≈ 25 esercizi e 12 workout (2 per categoria); elenco da approvare | Utente | APPROVATA |
| D-025 | 2026-12-21 | Q2-9: nessuna modalità "ripeti fino alla durata": il workout termina dopo i round (rinviata a dopo la v1) | Utente | APPROVATA |
| D-026 | 2026-12-21 | Q2-10: "Ho X minuti" sceglie il workout pronto più vicino (filtrabile per categoria) e adatta i round | Utente | APPROVATA |
| D-027 | 2026-12-21 | Set di suoni scelto: A · Classico | Utente | APPROVATA |
| D-028 | 2026-12-21 | Nomi degli esercizi in italiano quando esiste un termine comune (es. Flessioni); termine inglese solo se è quello usato in italiano (es. Squat), con grafia fonetica per la voce. Fine workout = "Allenamento completato" | Utente | APPROVATA |
| D-029 | 2026-12-21 | Layout della prima tornata (A, B, C) respinti; seconda tornata con skill frontend-design (direzioni 1, 2, 3) | Utente | APPROVATA |
| D-030 | 2026-12-21 | Durante l'esercizio solo Pausa e Salta visibili; Ricomincia e Termina nella schermata di pausa | Utente | APPROVATA |
| D-031 | 2026-12-21 | Layout scelto: direzione 2 · Tappetino | Utente | APPROVATA |
| D-032 | 2026-12-21 | Tema chiaro selezionabile dalle impostazioni, oltre al tema scuro | Utente | APPROVATA |
| D-033 | 2026-12-21 | Numeri sempre pieni e nitidi: niente effetto "svuotamento", niente ombre. L'avanzamento passa alla fascia del tappetino | Utente | APPROVATA |
| D-034 | 2026-12-21 | Visual del riposo scelto tra 5 proposte (`prototypes/layout-lab-3/`): vedi D-035 | Utente | APPROVATA |
| D-035 | 2026-12-21 | Riposo: respiro guidato nella prima parte, negli ultimi 5 s anteprima del prossimo esercizio (= transizione) | Utente | APPROVATA |
| D-036 | 2026-12-21 | Tema con 3 opzioni: Scuro, Chiaro, Automatico | Utente | APPROVATA |
| D-037 | 2026-12-21 | Colori del tema chiaro scuriti per un contrasto ≥ 6:1 dei numeri (esercizio `#08624C`, transizione `#97391A`, riposo `#5236C8`) | Opus (correzione tecnica) | APPROVATA |
| D-038 | 2026-12-21 | Q-01: giro corrente e tempo trascorso visibili in piccolo durante esercizio, transizione e riposo (aggiunti al prototipo di riferimento `prototypes/layout-lab-3/`) | Utente | APPROVATA |
| D-039 | 2026-12-21 | Requisiti v1.0 approvati (`PRODUCT_REQUIREMENTS.md`). Fine Fase 2 | Utente | APPROVATA |
| D-040 | 2026-12-21 | Piano di sviluppo M0–M8 (`DEVELOPMENT_PLAN.md`) | Opus | APPROVATA |
| D-041 | 2026-12-21 | TD-01…TD-05 (`TECHNICAL_ARCHITECTURE.md` §13): niente libreria di routing; fast-check per i test; screenshot Playwright; confini di import per `domain/`; app nella radice del repo | Opus | APPROVATA |
| D-042 | 2026-12-21 | Una PR per milestone (precisa D-008); merge secondo D-047 | Opus | APPROVATA |
| D-043 | 2026-12-21 | Modelli degli agenti: Opus per PM e Reviewer; Sonnet per DEV-CORE, DEV-UI, DEV-ANIM, TEST | Opus | APPROVATA |
| D-044 | 2026-12-21 | CR-01: bozze delle altre schermate approvate prima di svilupparle (T-501), non in Fase 3 | Opus | APPROVATA |
| D-045 | 2026-12-21 | CR-02: il backup JSON contiene storico e impostazioni, non "workout modificati" | Opus | APPROVATA |
| D-046 | 2026-12-21 | Contenuti v1: 27 esercizi e 12 workout (`CONTENT_PLAN.md`); LATER-08 vista frontale | Opus | APPROVATA |
| D-047 | 2026-12-21 | Le PR di milestone si uniscono dopo l'approvazione del Reviewer e con la CI verde, senza attendere l'utente; l'utente interviene solo se il Reviewer segnala problemi (modifica D-042) | Utente | APPROVATA |
| D-048 | 2026-12-21 | `main` impostato come branch di default | Utente | APPROVATA |
| D-049 | 2026-12-21 | Piano completo approvato (D-040…D-046). Fine Fase 3; inizio Fase 4 da M0 | Utente | APPROVATA |
| D-050 | 2026-12-21 | Regola di escalation: dopo 2 respingimenti dello stesso task il PM avvisa subito l'utente; se il task poi passa e la CI è verde, il PM unisce senza attendere (opzione A) | Utente | APPROVATA |
| D-051 | 2026-12-21 | La voce dice il nome del primo esercizio anche all'inizio del conto alla rovescia iniziale (REQ-AUD-02, requisiti v1.2) | Utente | APPROVATA |
| D-052 | 2026-12-21 | Efficienza del ciclo di revisione (`AGENT_WORKFLOW.md` §3.1): verifica sistematica dello sviluppatore prima della consegna; Reviewer esaustivo al round 1, dal round 2 solo correzioni e regressioni; Reviewer Opus per round 1 dei task critici e PR di milestone, Sonnet per i round di verifica e i task a basso rischio; una sola revisione indipendente per consegna (incrociata Claude/Codex); suite non ripetuta dal PM all'integrazione (fa fede la CI). Nessuno strumento di mutation testing aggiunto. Modifica D-043 per il Reviewer | Utente | APPROVATA |
| D-053 | 2026-12-21 | Coordinamento multiagente (PR #5) accettato con limiti: registro su `coordination/state`; PR per task verso il branch di sviluppo, PR di milestone verso `main` invariata (D-042/D-047); gli agenti prenotano da soli solo task con specifica scritta o approvata dal PM; il revisore scrive nel registro solo approva/respingi; `--pm` solo per la sessione Claude principale (`claude-pm`); nessun nome dell'utente nel registro pubblico. `AGENT_WORKFLOW.md` → v1.1 | Utente | APPROVATA |
| D-054 | 2026-12-21 | La sessione Claude può fare push su `coordination/state`, solo tramite gli script di coordinamento, solo fast-forward, mai forzato e mai unito ad altri branch | Utente | APPROVATA |
| D-055 | 2026-12-21 | Le correzioni della PR #3 (T-104) e della PR #5 (coordinamento) dopo il FAIL del Reviewer le fa Claude | Utente | APPROVATA |
| D-056 | 2026-12-21 | T-401 avviato da Codex con specifica propria: prenotazione rispettata; il Reviewer verifica anche la specifica contro requisiti e architettura al round 1 | Utente | APPROVATA |
| D-057 | 2026-12-21 | Giro e tempo della schermata esercizio (REQ-RUN-01) usano un nuovo colore attenuato opaco con contrasto ≥ 7:1 in entrambi i temi. REQ-RUN-02 invariato. `--soft` resta per la decorazione | Utente | APPROVATA |
| D-058 | 2026-12-21 | Browser minimo: Chrome 123 o successivo (funzione CSS `light-dark()` usata dai temi, T-401) | Utente | APPROVATA |
| D-059 | 2026-12-21 | Se il browser non comunica il tema del sistema, il tema automatico usa lo scuro (regola proposta in T-401) | Utente | APPROVATA |
| D-060 | 2026-12-21 | Precisazioni di T-701 al piano dei contenuti (`CONTENT_PLAN.md` v1.1): lati alternati, affondo basso, varianti facilitate, nomi in italiano dei workout, durate calcolate. Approvate dall'utente con Codex (PR #15) | Utente | APPROVATA |
| D-061 | 2026-12-21 | Un esercizio saltato con Salta non conta tra gli esercizi completati del riepilogo e dello storico (REQ-RUN-15, REQ-HIST-01) | Utente | APPROVATA |
| D-062 | 2026-12-21 | Bozze T-501 approvate: Home C ("Ho X minuti" in grande, poi filtri ed elenco; REQ-HOME-01 invariato), Prima della partenza A; impostazioni, storico e "Ho X minuti" come in bozza. Inizia di "Ho X minuti" porta a Prima della partenza con il workout proposto. Passaggio futuro a Home D possibile con modifica di REQ-HOME-01 | Utente | APPROVATA |
| D-063 | 2026-12-21 | Descrizioni dei 12 workout di T-703 approvate come proposte (commit aca35e8) | Utente | APPROVATA |
| D-064 | 2026-12-22 | REQ-SUG-01: ± 2 min quando un numero di giri lo permette; altrimenti "Ho X minuti" propone il workout più vicino e mostra la durata reale (caso Mobilità + 30 min = 27:48, T-505) | Utente | APPROVATA |
| D-065 | 2026-12-22 | Icona dell'app: figura in plank sul tappetino verde, sfondo scuro (T-801, commit 3061567) | Utente | APPROVATA |
| D-066 | 2026-12-22 | Futura milestone grafica: direzione B "Colore pieno" (`prototypes/redesign-lab/index.html`); la figura e le animazioni non cambiano; meno testo nelle schede (REQ-HOME-04 da modificare quando la milestone è approvata). Home da definire con le bozze `home.html` | Utente | APPROVATA (Home aperta) |
| D-067 | 2026-12-22 | Futura milestone grafica: "Home 2: il campo blu" (`prototypes/redesign-lab/home.html`) approvata come opzione 1, con l'elenco in una pagina separata. Approvate le modifiche a REQ-HOME-01 (all'apertura "Ho X minuti"; elenco a un tocco) e REQ-HOME-04 (scheda: figura, nome, livello, durata; il resto in Prima della partenza). Le modifiche entrano in vigore con la milestone grafica: l'app attuale resta conforme ai requisiti attuali. Da esplorare altre 3-4 opzioni, anche con un funzionamento diverso, e figure diverse (riapre il punto "la figura non cambia" di D-066) | Utente | APPROVATA (scelta finale aperta) |
| D-068 | 2026-12-22 | Futura milestone grafica: scelte l'opzione 2 "Il livello" (il colore è il tempo: si trascina per scegliere i minuti e si svuota durante l'allenamento) e la figura 2 "Capsule con la zona che lavora accesa". Prossimo passo: prototipo animato da provare sul telefono. Colore (blu o verde petrolio) da scegliere sul prototipo. L'app non cambia prima dell'approvazione della milestone | Utente | APPROVATA (colore aperto) |
| D-069 | 2026-12-22 | Futura milestone grafica: colore blu; nel riposo il colore si riempie, durante l'esercizio si svuota. La stessa milestone aggiorna anche gli esercizi: varianti su più livelli a partire dagli esercizi attuali ed eventuali esercizi nuovi, a corpo libero su tappetino. L'elenco finale richiede l'approvazione dell'utente | Utente | APPROVATA (elenco esercizi aperto) |
| D-070 | 2026-12-22 | Approvati i 20 esercizi nuovi di `docs/EXERCISE_LEVELS_PROPOSAL.md` e la gestione dei livelli: livello generale scelto dall'utente, più "più facile / più difficile" per ogni esercizio con scelta ricordata. Nessun adattamento automatico (resta LATER-04) | Utente | APPROVATA |
| D-071 | 2026-12-22 | Approvato il piano M9 (`docs/M9_PLAN.md`) con tutte le modifiche ai requisiti: Inizia parte subito dalla Home; minuti da 10 a 30 a passi di 5; le schede dell'elenco non mostrano il livello; livello e scelte nel backup, con i backup vecchi importabili; T-802 e T-804 dopo M9b. Avviati T-901, T-902 e T-908 | Utente | APPROVATA |
| D-072 | 2026-12-22 | Conto alla rovescia iniziale da 3 a 10 secondi. Nell'app installata niente schermo intero via `requestFullscreen()`, così Chrome non mostra il suo messaggio; nel browser resta com'è. Wake Lock e manifest `standalone` invariati. Online subito con una PR separata, prima di M9a | Utente | APPROVATA |
| D-073 | 2026-12-22 | Icona dell'app "Quick Fit" (issue 34): figura bianca in affondo su tappetino blu, cronometro e linee di velocità su blu notte. Sostituisce D-065. Il disegno non cambia; la versione per Android ha lo sfondo prolungato. Colore di avvio e di installazione blu notte `#0a1230` | Utente | APPROVATA |
| D-074 | 2026-12-22 | Dall'audit di Codex (ramo `codex/audit-m9-prototipo`, commit `07a9780`) due task nuovi dopo la messa online di M9a. T-916: animazioni di Burpee, Bruco e Gatto e mucca, prima di T-912. T-917: rilievi sull'interfaccia (fine serie da tastiera, figura nella Home su schermi bassi, zoom a due dita nella Home, fuoco dopo Annulla in pausa), prima di T-913. Gli altri rilievi sulle animazioni restano nel piano, senza task | Utente | APPROVATA |
| D-075 | 2026-12-22 | Approvate le sei descrizioni cambiate in T-912: Corpo intero completo "Un circuito per gambe, parte alta e core."; Gambe e glutei "Movimenti per gambe e glutei."; Gambe forti e stabili "Volume alto per gambe e glutei."; Core e controllo "Molte serie per il core."; Cardio rapido "Intervalli per alzare il battito."; Cardio a intervalli "Intervalli intensi." Le altre sei restano invariate | Utente | APPROVATA |
| D-076 | 2026-12-22 | Nei dettagli il cambio di livello riporta le quantità degli esercizi ai valori del nuovo livello. Se l'utente ne aveva cambiata almeno una, compare un breve avviso, senza conferma. Giri e riposi restano. Alternativa scartata: chiedere conferma ogni volta. T-913 parte dopo T-917 | Utente | APPROVATA |
| D-077 | 2026-12-22 | Con "Più facile" o "Più difficile" l'app calcola le ripetizioni in modo che il passo duri circa come prima (T-919). Una quantità cambiata a mano vale solo per l'esercizio su cui è stata cambiata: la variante usa la quantità calcolata, il ritorno ripristina quella a mano. Alternativa scartata: portare il numero cambiato a mano nella variante. T-919 parte dopo la PR 53 | Utente | APPROVATA |
| D-078 | 2026-12-22 | T-802 parte subito, in parallelo alle prove dell'utente sul telefono. Non dipende più da T-704 e T-914 (ascolto dei nomi). T-804, la validazione finale, continua ad aspettare tutte le prove manuali | Utente | APPROVATA |
| D-079 | 2026-12-22 | Negli esercizi a ripetizioni il numero grande scende, una ripetizione alla volta, dal totale a 1, come il conto degli esercizi a tempo (T-920). Prima restava fermo sul totale. L'avanzamento automatico e il tocco per chiudere prima (D-016) non cambiano | Utente | APPROVATA |
| D-080 | 2026-12-22 | Ritmo delle ripetizioni, da sentire senza guardare lo schermo (T-921, prototipo `prototypes/rhythm-lab/`). Scelta dell'utente: Onda, più la voce sulle ultime tre ("tre, due, ultima"), attiva da subito. Nelle impostazioni si sceglie tra Onda, Respiro, Battito, Conta e Come prima (nessun ritmo, segnali di oggi). Precisazioni del PM da confermare: vale solo per gli esercizi a ripetizioni; quando parla la voce, i colpi 3-2-1 di fine serie non suonano | Utente | APPROVATA |
| D-081 | 2026-12-23 | Tolti i suoni che seguono il ritmo (Onda, Respiro, Battito): provati sul telefono, non piacciono. Resta la voce. Opzioni: Ultime tre (iniziale: "tre, due, ultima"), Conta (tutte le ripetizioni), Come prima (tre colpi finali). Chi usava un suono passa a Ultime tre; i backup vecchi restano importabili (T-923). Modifica D-080 | Utente | APPROVATA |
| D-082 | 2026-12-23 | Consigli all'inizio dell'allenamento: cartolina che scende dall'alto (opzione C di `prototypes/tips-lab/`; scartate fumetto e pastiglia), da 1 a 6 s del conto iniziale, muta, si chiude con un tocco, si spegne dalle Impostazioni. 24 frasi approvate (`docs/tasks/T-924.md`): 12 utili, 12 scherzose. Una in ognuno dei primi 6 allenamenti (4 utili, 2 scherzose), poi circa uno su due, metà e metà. Precisazioni del PM: il conto parte da questa versione; un consiglio non vero con le impostazioni attuali non esce | Utente | APPROVATA |
| D-083 | 2026-12-23 | La ripresa di un allenamento interrotto dopo la chiusura dell'app è rimandata a dopo la v1. L'email personale va nascosta nei prossimi commit. `main` va protetto: controllo `verifica` obbligatorio anche per gli amministratori, niente push forzati, niente cancellazione. Email e protezione si attivano nelle impostazioni di GitHub, a cura dell'utente | Utente | APPROVATA |
