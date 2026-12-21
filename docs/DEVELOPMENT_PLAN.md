# DEVELOPMENT PLAN

Versione: **1.0 (APPROVATO)** · Data: 2026-12-21 · Stato: approvato dall'utente (D-040).

Riferimenti: `PRODUCT_REQUIREMENTS.md` v1.1 · `TECHNICAL_ARCHITECTURE.md` · `AGENT_WORKFLOW.md` · `TEST_STRATEGY.md` · `CONTENT_PLAN.md`.

## 1. Milestone

```mermaid
flowchart LR
  M0["M0 Fondamenta"] --> M1["M1 Motore"]
  M0 --> M2["M2 Animazione"]
  M0 --> M3["M3 Audio e piattaforma"]
  M1 --> M4["M4 Schermata allenamento"]
  M2 --> M4
  M3 --> M4
  M1 --> M6["M6 Dati"]
  M4 --> M5["M5 Altre schermate"]
  M6 --> M5
  M2 --> M7["M7 Contenuti"]
  M5 --> M8["M8 PWA e validazione"]
  M7 --> M8
```

| Milestone | Risultato che vedi | Gate utente |
|---|---|---|
| **M0** Fondamenta | Progetto vuoto ma completo: CI verde, pagina pubblicata | Attivare GitHub Pages |
| **M1** Motore | Nessuna schermata: test che dimostrano timer corretti | — |
| **M2** Animazione | Figura a gesso in TypeScript, editor di pose | — |
| **M3** Audio e piattaforma | Suoni, voce, vibrazione, schermo sempre acceso | — |
| **M4** Schermata allenamento | **Primo workout completo sul telefono** (con 3–4 esercizi di prova) | Prova sul telefono |
| **M5** Altre schermate | Home, prima della partenza, impostazioni, storico, "Ho X minuti" | Approvare le bozze (T-501) |
| **M6** Dati | Storico e impostazioni salvati, backup JSON | — |
| **M7** Contenuti | 27 esercizi animati, 12 workout | Approvare l'elenco (T-701); ascoltare i nomi (T-704) |
| **M8** PWA e validazione | App installabile e offline; validazione finale | Checklist manuale (T-803) |

M1, M2 e M3 sono indipendenti: possono procedere in parallelo, in worktree separati.

Ordine reale di esecuzione (Fase 4): T-101 e T-302 → T-102, T-201, T-301 → T-103, T-105, T-203 → T-104. T-202 dipende dal tema (T-401): si esegue all'inizio di M4, insieme a T-401.

## 2. Task

Legenda agenti: CORE = DEV-CORE · UI = DEV-UI · ANIM = DEV-ANIM · TEST = Testing Engineer. Ogni task passa dal review gate (`AGENT_WORKFLOW.md`). Il dettaglio completo di ogni task (istruzioni passo per passo) è scritto in `docs/tasks/T-xxx.md` al momento dell'assegnazione.

### M0 – Fondamenta

| ID | Agente | Descrizione | Requisiti | Dipende da | File | Criteri di accettazione | Test |
|---|---|---|---|---|---|---|---|
| T-001 | CORE | Crea il progetto Vite + React + TypeScript strict. Configura ESLint (con TD-04), Prettier, Vitest, RTL, Playwright. Crea la struttura delle cartelle | NFR-04 | — | radice, `src/*/index.ts` | `lint`, `typecheck`, `test`, `build` passano; struttura = architettura §3 | 1 test di prova per livello |
| T-002 | TEST | Crea la CI (lint, typecheck, unit con soglie, E2E, build) e il deploy su GitHub Pages | NFR-04 | T-001 | `.github/workflows/` | CI eseguita su PR; build pubblicata su Pages | CI stessa |

### M1 – Motore (dominio)

| ID | Agente | Descrizione | Requisiti | Dipende da | File | Criteri di accettazione | Test |
|---|---|---|---|---|---|---|---|
| T-101 | CORE | Tipi del modello e validatore | WK-01…03, EX-01, EX-05 | T-001 | `domain/model/` | Tipi = architettura §4; il validatore segnala ogni campo mancante con un messaggio | Workout validi e non validi |
| T-102 | CORE | Compilatore della timeline e durata prevista | WK-04…07, RUN-07 | T-101 | `domain/compiler/` | Regole = architettura §5; default 3/5/0/30 s | Tabella delle regole; riposo ≤ 5 s e > 5 s; durata |
| T-103 | CORE | Motore a stati, eventi, selettori | RUN-03…06, RUN-09, RUN-10 | T-102 | `domain/engine/` | Interfaccia = architettura §6; funzioni pure | Tabella stato × fase × azione; 3-2-1; salti lunghi |
| T-104 | TEST | Test di proprietà e test di deriva del motore | RUN-10, RUN-09 | T-103 | `domain/engine/*.prop.test.ts` | Test di `TEST_STRATEGY.md` §2 presenti e verdi | fast-check, 30 min/50 pause |
| T-105 | CORE | Algoritmo "Ho X minuti" | SUG-01 | T-102 | `domain/suggest/` | Proposta entro ± 2 min; ≥ 1 giro; filtro categoria | Casi limite: 5, 10, 20, 45 min |

### M2 – Animazione

| ID | Agente | Descrizione | Requisiti | Dipende da | File | Criteri di accettazione | Test |
|---|---|---|---|---|---|---|---|
| T-201 | ANIM | Porta in TypeScript rig, IK, pose, `arc`, bounds dal prototipo | ANI-01, ANI-04 | T-001 | `animation/rig.ts, ik.ts, pose.ts` | Risultati identici al prototipo (± 0,01) sulle 6 pose esistenti | Mani/piedi ancorati ≤ 1 unità; confronto col prototipo |
| T-202 | ANIM | Componenti `Figure` (gesso, temi) e `BreathCircle` | ANI-02, ANI-03, RUN-07, NFR-05 | T-201, T-401 | `animation/*.tsx` | Aspetto = prototipo `layout-lab-3`; "riduci animazioni" rispettato | Componente; ≥ 50 fps misurati in emulazione |
| T-203 | ANIM | Editor di pose (solo sviluppo) | ANI-05 | T-201 | `tools/pose-editor/` | Trascina articolazioni, salva JSON della posa, anteprima del ciclo | Esportazione = formato `AnimationClip` |

### M3 – Audio e piattaforma

| ID | Agente | Descrizione | Requisiti | Dipende da | File | Criteri di accettazione | Test |
|---|---|---|---|---|---|---|---|
| T-301 | CORE | Suoni set A, voce, vibrazione, tabella dei segnali | AUD-01…05 | T-103 | `feedback/` | Tabella = architettura §9; parametri suoni = prototipo; impostazioni rispettate | Tabella evento → segnale con API finte |
| T-302 | CORE | Wake Lock, schermo intero, visibilità → pausa | RUN-11, RUN-12, RUN-14 | T-103 | `platform/` | Wake Lock riacquisito al ritorno in primo piano; errori gestiti senza bloccare | API finte; E2E visibilità |

### M4 – Schermata allenamento

| ID | Agente | Descrizione | Requisiti | Dipende da | File | Criteri di accettazione | Test |
|---|---|---|---|---|---|---|---|
| T-401 | UI | Temi scuro/chiaro/automatico, token, font incluso | UI-01, RUN-02 | T-001 | `ui/theme/`, `public/fonts/` | Colori e contrasti = D-037; contrasti verificati da test | Contrasto calcolato; cambio tema |
| T-402 | UI | Schermate esercizio, transizione, riposo (layout Tappetino, giro e tempo in piccolo, fascia, respiro), verticale e orizzontale | RUN-01, 02, 05…08, 13, 16…18 | T-202, T-401 | `ui/screens/Run/` | Corrisponde al prototipo; tocco fuori dai pulsanti = fine ripetizioni | Componente per fase; screenshot visivi; 4 viewport |
| T-403 | UI | Schermata di pausa, conferma Termina, riepilogo finale | RUN-09, RUN-15 | T-402 | `ui/screens/Pause/`, `Summary/` | Azioni = tabella del motore; Termina chiede conferma | Componente + E2E |
| T-404 | CORE | Runner: ciclo rAF, motore, segnali, piattaforma | RUN-03, 04, 10, 14 | T-103, T-301, T-302 | `runner/` | Nessuna logica di tempo fuori dal motore | Unitari con orologio finto; E2E con `page.clock` |
| T-405 | TEST | E2E del primo workout completo con 3–4 esercizi di prova | RUN-* | T-402…T-404 | `tests/e2e/run.spec.ts` | Workout dall'inizio alla fine, con pausa, salto, ripresa | — |

### M5 – Altre schermate

| ID | Agente | Descrizione | Requisiti | Dipende da | File | Criteri di accettazione | Test |
|---|---|---|---|---|---|---|---|
| T-501 | UI | **Bozze** di home, prima della partenza, impostazioni, storico, "Ho X minuti" nello stile Tappetino (skill frontend-design) | UI-02 | T-401 | `prototypes/screens-lab/` | **Approvate da te** | Screenshot |
| T-502 | UI | Home con categorie e filtro durata | HOME-01…04, 06 | T-501, T-102 | `ui/screens/Home/` | 7 campi per scheda; filtri corretti | Componente + E2E |
| T-503 | UI | Prima della partenza: dettagli, istruzioni, modifica parametri, Inizia + 3-2-1 | PRE-01…04 | T-501, T-402 | `ui/screens/PreWorkout/` | Durata aggiornata subito; originale invariato | Componente + E2E |
| T-504 | UI | Impostazioni: tema, suoni, voce, vibrazione | SET-01, UI-01, AUD-04 | T-501, T-601 | `ui/screens/Settings/` | Effetto immediato e salvato | Componente + E2E (ricarica) |
| T-505 | UI | "Ho X minuti" | SUG-01, HOME-05 | T-501, T-105 | `ui/screens/Suggest/` | Proposta avviabile | E2E |
| T-506 | UI | Storico | HIST-01 | T-501, T-601 | `ui/screens/History/` | Voci complete, ordinate per data | E2E |

### M6 – Dati

| ID | Agente | Descrizione | Requisiti | Dipende da | File | Criteri di accettazione | Test |
|---|---|---|---|---|---|---|---|
| T-601 | CORE | Database Dexie, repository impostazioni e storico, storage persistente | DATA-01, HIST-01, SET-01 | T-101 | `storage/` | Schema = architettura §10; nessuna richiesta di rete | fake-indexeddb in Vitest |
| T-602 | CORE | Esportazione e importazione JSON | DATA-02 | T-601 | `storage/backup.ts` | Import(export) = dati identici; file non valido rifiutato con messaggio | Andata e ritorno |

### M7 – Contenuti

| ID | Agente | Descrizione | Requisiti | Dipende da | File | Criteri di accettazione | Test |
|---|---|---|---|---|---|---|---|
| T-701 | Opus | Approvazione di `CONTENT_PLAN.md` | EX-04 | — | `docs/CONTENT_PLAN.md` | **Approvato da te** | — |
| T-702 | ANIM | 27 esercizi: dati, pose, nomi parlati | EX-01…05, ANI-01 | T-203, T-701 | `content/exercises/` | Ogni esercizio validato; animazione rivista visivamente dal Reviewer; ogni clip di esercizio rispetta l'ancoraggio ≤ 1 unità, con un test che non ammette eccezioni (osservazione da T-201) | Validatore; ancoraggi; screenshot |
| T-703 | CORE | 12 workout | EX-04, HOME-02, HOME-03 | T-702 | `content/workouts/` | ≥ 2 per categoria; durate nei filtri | Validatore; durata calcolata |
| T-704 | Tu | Ascolto dei nomi parlati sul telefono | EX-05 | T-702 | checklist | Nessun nome pronunciato male | M |

### M8 – PWA e validazione

| ID | Agente | Descrizione | Requisiti | Dipende da | File | Criteri di accettazione | Test |
|---|---|---|---|---|---|---|---|
| T-801 | CORE | PWA: manifest, icone, service worker, offline | NFR-01, NFR-03, DATA-01 | T-502 | `vite.config.ts`, `public/` | Installabile; workout completo offline | E2E offline |
| T-802 | TEST | Suite E2E completa, viewport, visivi, accessibilità di base | RUN-13, NFR-05, tutti E | tutte | `tests/e2e/` | Ogni requisito con verifica E ha un test con il suo ID | — |
| T-803 | Tu + Opus | Checklist manuale su Android | tutti M | T-801 | `docs/MANUAL_TEST_CHECKLIST.md` | Nessun punto bloccante | M |
| T-804 | REVIEWER | Validazione finale | tutti | tutti | `docs/reviews/FINAL.md` | Criteri di `TEST_STRATEGY.md` §6 | — |

## 3. Richieste di modifica ai requisiti (approvate: D-044, D-045 → PRD v1.1)

Rileggendo i requisiti v1.0 per pianificare ho trovato due punti da correggere. Applicate nella v1.1 dei requisiti.

| ID | Requisito | Problema | Proposta |
|---|---|---|---|
| CR-01 | REQ-UI-02 | Dice "bozze approvate in Fase 3", ma disegnarle prima di avere il motore rallenta tutto | Bozze approvate **prima dello sviluppo di quelle schermate** (task T-501, inizio M5) |
| CR-02 | REQ-DATA-02 | Cita "workout modificati", ma REQ-PRE-03 dice che le modifiche non si salvano | Togliere "workout modificati": il backup contiene storico e impostazioni |

## 4. Rischi principali

| Rischio | Impatto | Mitigazione |
|---|---|---|
| Voce italiana assente o scadente su alcuni telefoni | Annunci incomprensibili | Beep sempre attivi come base; voce disattivabile; prova reale in T-704 |
| Creare 27 animazioni richiede tempo | Ritardo di M7 | Editor di pose (T-203) prima dei contenuti |
| Esercizi che richiedono vista frontale (es. jumping jack) | Esclusi dalla v1 | Documentato in `CONTENT_PLAN.md`; rig frontale dopo la v1 |
| Browser che sospende i timer in background | Tempi sbagliati | Pausa automatica + timestamp assoluti (già nei requisiti) |
| Costo degli agenti | Spesa | Sonnet per lo sviluppo, Opus solo per architettura e revisione |
