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
