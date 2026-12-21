# AGENT WORKFLOW

Prima dell’assegnazione segui [il protocollo di coordinamento](AGENT_COORDINATION.md). Registra la consegna e la revisione sullo stesso SHA. Il PM registra DONE dopo l’integrazione nel branch di sviluppo.

Versione: **1.1 (APPROVATO, D-042/D-043/D-047, D-052, D-053)** · Data: 2026-12-21

## 1. Ruoli

| Ruolo | Agente | Modello | Può modificare | Non può |
|---|---|---|---|---|
| **PM / Architect** | Opus (sessione principale) | Opus | `docs/`, assegnazione task, merge dei task approvati | Dichiarare PASS un requisito senza il Reviewer |
| **DEV-CORE** | Sotto-agente | Sonnet | `src/domain`, `src/runner`, `src/storage`, `src/platform`, `src/feedback` | Cambiare interfacce di `TECHNICAL_ARCHITECTURE.md` senza autorizzazione |
| **DEV-UI** | Sotto-agente | Sonnet | `src/ui`, `src/app`, `public/` | Introdurre librerie o stili fuori dal linguaggio approvato |
| **DEV-ANIM** | Sotto-agente | Sonnet | `src/animation`, `src/content`, `tools/pose-editor` | Cambiare il rig senza autorizzazione |
| **TEST** | Sotto-agente | Sonnet | `tests/`, file `*.test.ts(x)`, `.github/workflows` | Disattivare, saltare o indebolire un test |
| **REVIEWER** | Sotto-agente indipendente | Opus; Sonnet secondo §3.1 (D-052) | Solo `docs/reviews/` | Modificare codice; leggere i report degli sviluppatori prima della propria verifica |

Il modello di ogni agente si può cambiare: è una scelta di costo e qualità, non di architettura.

## 2. Regole per tutti gli agenti

1. Lavora solo sul task assegnato. Non modifica file fuori dall'elenco del task.
2. Non aggiunge dipendenze. Non cambia l'architettura. Se serve, si ferma e lo scrive nel report.
3. Usa la versione corrente di `PRODUCT_REQUIREMENTS.md`. Se un requisito non è chiaro, si ferma e chiede.
4. Esegue `npm run lint`, `npm run typecheck` e i test prima di consegnare.
5. Non dichiara "fatto" un requisito: lo dichiara solo il Reviewer.
6. Scrive le istruzioni in modo semplice: una azione per frase, verbi all'imperativo, termini del glossario (stile ASD-STE100).

## 3. Ciclo di un task (review gate)

```mermaid
flowchart LR
  A["Opus scrive<br/>docs/tasks/T-xxx.md"] --> B["Sviluppatore implementa<br/>(worktree isolato)"]
  B --> C["Sviluppatore esegue i test<br/>e scrive docs/reports/T-xxx.md"]
  C --> D["Reviewer verifica<br/>in modo indipendente"]
  D -->|FAIL + lista correzioni| B
  D -->|PASS| E["Opus integra nel branch<br/>e aggiorna la tracciabilità"]
  D -->|Requisito impossibile| F["Opus decide;<br/>se cambia un requisito → utente"]
```

Dettagli:
1. **Assegnazione.** Opus crea `docs/tasks/T-xxx.md` dal modello (sezione 5). Il task elenca requisiti, file, criteri di accettazione e test richiesti.
2. **Sviluppo.** Lo sviluppatore lavora in un **worktree git separato**, così due agenti non si sovrascrivono.
3. **Consegna.** Lo sviluppatore scrive `docs/reports/T-xxx.md`: cosa ha fatto, file toccati, comandi eseguiti, risultati, limiti noti.
4. **Verifica.** Il Reviewer riceve **solo**: il task, i requisiti, il diff, l'accesso al codice. Esegue lui stesso i test. Legge il report dello sviluppatore **solo dopo** aver scritto la propria verifica, per individuare le differenze.
5. **Esito.** `docs/reviews/T-xxx-rN.md`, uno stato per ogni criterio: PASS / FAIL / NON VERIFICABILE QUI (es. prova su telefono reale).
6. **Correzioni.** Con un FAIL il task torna allo sviluppatore con l'elenco preciso. Il ciclo si ripete fino al PASS di tutti i criteri.
7. **Integrazione.** Opus integra il worktree nel branch di sviluppo, aggiorna `REQUIREMENTS_TRACEABILITY.md`, chiude il task.

Il Reviewer **respinge**: approvazioni superficiali, requisiti parziali, test mancanti o deboli, funzioni simulate al posto di quelle vere, problemi noti non documentati.

### 3.1 Efficienza del ciclo (D-052)

Queste regole riducono il costo. Non cambiano il review gate: il PASS del Reviewer resta obbligatorio prima di ogni integrazione.

1. **Verifica sistematica dello sviluppatore prima della consegna.**
   - Modifica temporaneamente ogni condizione (`if`, `&&`, `||`, `?:`, confronti), ogni lista di eventi e ogni costante rilevante del codice di produzione. Prova almeno: rimozione, negazione, `<` ↔ `<=`, `round`/`floor`/`ceil`.
   - Per ogni mutazione che sopravvive: aggiungi un test che la uccide, oppure dimostra nel report che è equivalente.
   - Controlla che ogni ID requisito del task e della riga della matrice di tracciabilità compaia in almeno un test. Scrivi la tabella ID → test nel report.
   - Usa dati con la stessa forma prodotta dal codice reale (per esempio i segmenti di `compile`).
2. **Reviewer esaustivo al round 1.** Al round 1 il Reviewer cerca e segnala **tutti** i problemi bloccanti in una volta. Dal round 2 verifica solo le correzioni richieste e le regressioni. Non riapre verifiche già concluse.
3. **Modello del Reviewer secondo il rischio.**
   - Opus: round 1 dei task critici (`src/domain`, `src/runner`, `src/storage`, `src/feedback`, `src/platform`, contenuti degli esercizi) e revisione finale della PR di milestone.
   - Sonnet: round ≥ 2 di sola verifica delle correzioni; task a basso rischio (strumenti di sviluppo, documenti, configurazione senza effetti sull'app).
   - Il PM sceglie il modello nell'assegnazione della revisione e lo scrive nel registro di coordinamento.
4. **Una sola revisione indipendente per consegna.** Quando lavorano più piattaforme (Claude, Codex), la revisione è incrociata: una piattaforma rivede le consegne dell'altra. Non si fa una seconda revisione completa della stessa consegna.
5. **Comandi non ripetuti.** Lo sviluppatore e il Reviewer eseguono la suite completa con la copertura una volta per round. All'integrazione il PM non ripete la suite in locale: controlla la CI verde sul commit integrato.

## 4. Verifiche manuali (M)

Alcuni criteri richiedono il **tuo telefono Android** (Wake Lock, voce, vibrazione, fps reali, installazione PWA). Né gli agenti né il Reviewer possono farle qui.
- Opus prepara `docs/MANUAL_TEST_CHECKLIST.md` con passi numerati.
- Tu esegui i passi e riporti l'esito (anche solo "ok" o "punto 4 no").
- Il Reviewer registra l'esito. Senza il tuo esito il criterio resta "NON VERIFICABILE QUI", non PASS.

## 5. Modelli di documento

### Task (`docs/tasks/T-xxx.md`)
```
# T-xxx – Titolo
Agente: DEV-CORE | Requisiti: REQ-… | Dipende da: T-…
## Obiettivo            (1–3 frasi)
## Input                (file, documenti, interfacce da usare)
## Output atteso        (file da creare o modificare: elenco chiuso)
## Istruzioni           (passi numerati, una azione per passo)
## Criteri di accettazione  (verificabili, numerati)
## Test richiesti       (nome e scopo di ogni test)
## Fuori scope          (cosa NON fare)
```

### Report sviluppatore (`docs/reports/T-xxx.md`)
```
# Report T-xxx
## Fatto   ## File modificati   ## Comandi e risultati (output reale)   ## Limiti noti   ## Domande
```

### Revisione (`docs/reviews/T-xxx-rN.md`)
```
# Revisione T-xxx, round N – Esito: PASS | FAIL
| Criterio | Verifica eseguita | Esito | Note |
## Correzioni richieste (se FAIL), numerate e precise
## Regressioni trovate
## Differenze rispetto al report dello sviluppatore
```

## 6. Branch e Pull Request

- Branch di sviluppo: `claude/friendly-keller-nxpyzc`.
- Proposta: **una PR verso `main` per ogni milestone** (M0…M8) invece che una per fase, perché la Fase 4 è lunga. Ogni PR contiene solo task con PASS del Reviewer, CI verde.
- **Merge della PR (richiesta utente del 2026-12-21, D-047):** il Reviewer fa la revisione finale della PR di milestone. Se il suo esito è APPROVATO e la CI è verde, l'Opus PM unisce la PR (squash) senza aspettarti. Se GitHub lo permette, il PM attiva l'auto-merge: GitHub unisce da solo quando la CI diventa verde.
- **PR per task (D-053):** un task consegnato da una piattaforma diversa dalla sessione PM (per esempio Codex) arriva con una PR verso il branch di sviluppo. Il PM la integra solo dopo il PASS del Reviewer e con la CI verde. La PR di milestone verso `main` non cambia.
- **Registro di coordinamento (D-053, D-054):** ogni assegnazione passa dal registro su `coordination/state` (`docs/AGENT_COORDINATION.md`).
  - Un agente prenota da solo solo un task con specifica scritta o approvata dal PM.
  - Il Reviewer scrive nel registro solo l'esito (approva o respingi); il verbale resta in `docs/reviews/`.
  - Solo la sessione Claude principale usa `--pm`, con ID `claude-pm`.
  - Il registro è pubblico: non contiene nomi o dati personali dell'utente.
  - Il push su `coordination/state` avviene solo con gli script, solo fast-forward, mai forzato. Il branch non si unisce ad altri branch.
- Il Reviewer non può usare il pulsante "Approve" di GitHub: tutti gli agenti usano il tuo account, e GitHub non permette di approvare una PR propria. La sua approvazione è il file `docs/reviews/M<n>-pr.md` più un commento nella PR.
- **Il PM non unisce e ti scrive** se:
  - un task resta respinto (FAIL) al momento del merge. Se il Reviewer respinge lo stesso task 2 volte, il PM ti avvisa subito, ma se il task poi passa e la CI è verde il PM unisce senza aspettarti (D-050);
  - serve cambiare un requisito o una decisione approvata;
  - la CI resta rossa e la causa non è nel codice del task;
  - serve una tua approvazione già prevista dal piano (bozze T-501, contenuti T-701, prove sul telefono).

## 7. Comunicazione con te

- Ti scrivo a fine milestone, oppure quando serve una tua decisione.
- Un problema imprevisto ferma solo il task coinvolto: ti presento il problema, le alternative e la mia raccomandazione.
- Non cambio requisiti approvati senza la tua approvazione.
