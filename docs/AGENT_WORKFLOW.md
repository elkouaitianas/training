# AGENT WORKFLOW

Prima dell’assegnazione segui [il protocollo di coordinamento](AGENT_COORDINATION.md). Registra la consegna e la revisione sullo stesso SHA. Il PM registra DONE dopo l’integrazione nel branch di sviluppo.

Versione: **1.0 (APPROVATO, D-042/D-043/D-047)** · Data: 2026-12-21

## 1. Ruoli

| Ruolo | Agente | Modello | Può modificare | Non può |
|---|---|---|---|---|
| **PM / Architect** | Opus (sessione principale) | Opus | `docs/`, assegnazione task, merge dei task approvati | Dichiarare PASS un requisito senza il Reviewer |
| **DEV-CORE** | Sotto-agente | Sonnet | `src/domain`, `src/runner`, `src/storage`, `src/platform`, `src/feedback` | Cambiare interfacce di `TECHNICAL_ARCHITECTURE.md` senza autorizzazione |
| **DEV-UI** | Sotto-agente | Sonnet | `src/ui`, `src/app`, `public/` | Introdurre librerie o stili fuori dal linguaggio approvato |
| **DEV-ANIM** | Sotto-agente | Sonnet | `src/animation`, `src/content`, `tools/pose-editor` | Cambiare il rig senza autorizzazione |
| **TEST** | Sotto-agente | Sonnet | `tests/`, file `*.test.ts(x)`, `.github/workflows` | Disattivare, saltare o indebolire un test |
| **REVIEWER** | Sotto-agente indipendente | Opus | Solo `docs/reviews/` | Modificare codice; leggere i report degli sviluppatori prima della propria verifica |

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
