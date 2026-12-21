# Revisione finale M1–M3 (PR #7) – Esito: APPROVATO (dopo la verifica della correzione B-1)

Revisore: REQUIREMENTS REVIEWER indipendente (sessione `claude-review-m13-a`) · Data: 2026-12-21
Oggetto: PR #7 "M1–M3: dominio, animazione, segnali e piattaforma", `claude/friendly-keller-nxpyzc` → `main`, head `702ead1`. Diff: `git diff origin/main...origin/claude/friendly-keller-nxpyzc` (133 file, +13298 / −46; 90 commit). Base: `main` a `da8bd74` (M0 unita).
Ambiente: worktree pulito della head nello scratchpad (rimosso alla fine). `package-lock.json` uguale a quello del repository principale: `node_modules` collegato con symlink, nessun `npm ci`. Chromium preinstallato, nessun `playwright install`.
Regole: `AGENT_WORKFLOW.md` §6 (D-047) e §3.1 (D-052). Non ho rifatto le revisioni dei singoli task.

| Controllo | Verifica eseguita | Esito | Note |
|---|---|---|---|
| 1a. Ogni task di M1–M3 ha un PASS finale | `DEVELOPMENT_PLAN.md` §2 (M1, M2, M3); intestazioni dei verbali | PASS | T-101 r4, T-102 r2, T-103 r5, T-104 r2, T-105 r2, T-201 r2, T-203 r2, T-301 r2, T-302 r2: tutti "Esito: PASS". T-202 escluso: il piano (riga "Ordine reale di esecuzione") lo sposta all'inizio di M4 con T-401. |
| 1b. Il codice approvato è quello della head | `git diff --stat <commit del PASS> origin/...head -- <cartelle del task>` | PASS con nota | Identici: `domain/compiler` (68c1f12), `domain/engine` (d7e30e9 e 22d21e3), `domain/suggest` (5435422), `animation` (c4d08e9, 7aff776), `tools/pose-editor` (7aff776), `feedback` (e616f74), `platform` (f53702c), file della PR #5 (76423fb). Unica differenza: `src/domain/model/validate.test.ts` rispetto a 526d39d (T-101 r4), solo `{ timeout: 30_000 }` sui 3 test di fuzz (commit 0391e73). Nessun codice di produzione cambiato. Vedi nota 1. |
| 2. Nessun file inatteso | Elenco dei 133 file e `git log` per i file di configurazione | PASS | `src/*`, `tools/pose-editor/*`, `docs/tasks|reports|reviews/T-1xx…T-3xx`: task approvati. `scripts/*`, `.github/workflows/task-board.yml`, `ci.yml` (+`test:agent`), `AGENTS.md`, `CLAUDE.md`, `README.md`, `docs/AGENT_COORDINATION.md`, `docs/TASK_BOARD.md`, `eslint.config.js`, `package.json` (`agent`, `test:agent`), `docs/reports/PR-5.md`, `docs/reviews/PR-5-r1/r2`: PR #5. `package.json` (`pose-editor`), `tsconfig.app.json`, `tsconfig.node.json`, `vite.config.ts`: T-203, T-301, T-302. Documenti del PM: `AGENT_WORKFLOW`, `CONTENT_PLAN`, `DECISIONS_LOG`, `DEVELOPMENT_PLAN`, `PRODUCT_REQUIREMENTS`, `REQUIREMENTS_TRACEABILITY`, `TECHNICAL_ARCHITECTURE`. Nessun file di `prototypes/`. Nessuna dipendenza nuova (`dependencies`/`devDependencies` invariate). |
| 3. `npm run lint` | Eseguito sulla head | PASS | EXIT=0, 0 warning. |
| 3. `npm run format:check` | Eseguito | PASS | EXIT=0. |
| 3. `npm run typecheck` | Eseguito | PASS | EXIT=0. |
| 3. `npm run build` | Eseguito | PASS | EXIT=0. `dist/index.html` 0,33 kB; un solo file JS `index-0Zood5-I.js` 218,73 kB, stesso nome e dimensione di M0. |
| 3. `npm run test:coverage` | Eseguito | PASS | EXIT=0. 25 file, 651 test verdi. Totale: istruzioni 99,56%, rami 98,79%, funzioni 99,1%, righe 99,65%. Per cartella (da `coverage-final.json`): `animation`, `domain/compiler`, `domain/engine` 100/100; `domain/model` 99,5/100; `domain/suggest` 100/90; `feedback` 99,2/100; `platform` 98,7/92,9. Tutte le soglie rispettate. |
| 3. `CI=true PLAYWRIGHT_HTML_OPEN=never npm run test:e2e` | Eseguito | PASS | EXIT=0. 3/3 (Pixel 7, Pixel 7 orizzontale, Desktop Chrome). |
| 3. `npm run test:agent` | Eseguito | PASS | EXIT=0. 52/52. |
| 3. CI della PR | `gh api repos/elkouaitianas/training/commits/702ead1…/check-runs`; `pulls/7` | PASS (per `702ead1`) | Check `verifica`: `completed`, `success`. PR `open`, `mergeable_state: clean`. Il commit di questo file crea una nuova run: vedi condizione 2. |
| 4a. Tracciabilità | `REQUIREMENTS_TRACEABILITY.md` della head; nomi dei test (`grep REQ-`) | PASS con note | Versione requisiti v1.2. Nessun requisito dichiarato oltre lo stato reale: ogni "APPROVATO" citato corrisponde a un PASS. Alcuni stati sono più bassi del reale o incoerenti tra loro: vedi nota 2. |
| 4b. Registro delle decisioni | `DECISIONS_LOG.md`; diff dei documenti approvati | PASS | D-001…D-056 presenti, in ordine, senza buchi. PRD v1.1 → v1.2 solo per REQ-AUD-02 (D-051). `AGENT_WORKFLOW.md` v1.1 (D-052, D-053; §3.1, §6). `TECHNICAL_ARCHITECTURE.md`: precisazioni di T-101/T-102 (campo `equipment`, `AnimationClip` di soli dati, `limits.ts`, regola max(R, T), `Math.round` per ripetizione) e riga countdown (D-051). Le precisazioni sono coerenti con REQ-RUN-07/D-035, REQ-HOME-04 e TD-04; non cambiano requisiti né decisioni dell'utente. `CONTENT_PLAN.md` (non ancora approvato, T-701) e `DEVELOPMENT_PLAN.md` (ordine dei task, criterio di T-702): modifiche del PM che rispondono a osservazioni dei verbali (T-101-r4 oss. 4, T-201-r2 oss. 1). |
| 4c. Versione dei requisiti nei task | Intestazioni di `docs/tasks/T-1xx…T-3xx` | PASS con nota | T-104 e T-301 usano v1.2; gli altri v1.1. La v1.2 cambia solo REQ-AUD-02, che è di T-301: nessun task usa un requisito superato. |
| 4d. Osservazioni dei verbali già recepite | Diff dei documenti | PASS | T-102-r2 oss. 1 (`TECHNICAL_ARCHITECTURE` §5) fatta; T-101-r4 oss. 4 (`secondsPerRep` degli esercizi a tempo) in `CONTENT_PLAN`; T-201-r2 oss. 1 (test di ancoraggio senza eccezioni) nel criterio di T-702; PR-5-r1 B-3 (workflow v1.1, D-052…D-056) presente; PR-5-r1 N-6 (nome dell'utente nel registro) corretta sul registro (commit 7ea4526). |
| 5a. TD-04 | `import` dei file non di test in `src/domain/**`; `npm run lint` (regola `local/domain-boundary`) | PASS | Il codice di produzione del dominio importa solo da `./` e da `../model`, `../compiler`, `../engine`. Nessun `react`, nessun file fuori da `src/domain`. `fast-check`, `node:assert` ed `eslint` solo nei test. |
| 5b. `src/feedback` usa i tipi del motore | `import` di `src/feedback/*.ts` | PASS | `cues.ts` e `feedback.ts` importano `EngineEvent` da `../domain/engine/types` e `Catalog` da `../domain/model`. Nessun tipo di evento duplicato. `animation` usa i tipi di `domain/model/types` (TD-04 rispettata nel verso giusto). |
| 5c. Editor di pose fuori dal bundle | `ls dist`; `grep` su `dist/assets/*.js` | PASS | `dist/` contiene solo `index.html` e un file JS identico a M0; 0 occorrenze di `Editor`, `pose-editor`. L'editor ha una sua config Vite (`npm run pose-editor`). `tsconfig.app.json` include `tools/pose-editor` solo per il typecheck. |
| 6. Debiti nel corpo della PR | `gh api …/pulls/7 --jq .body`; sezioni "Osservazioni"/"Note" dei verbali finali | PASS con nota | Il debito dichiarato (`currentRound` in `finished` con `roundsTotal` diversi, nota 2 di `T-104-r2.md`) è descritto correttamente. La tabella dei task e i round coincidono con i verbali. Nessun problema bloccante aperto nei verbali finali. Altri punti aperti non elencati nella PR: vedi nota 3. |
| 7. Segreti | `grep` sulle righe aggiunte: `api key`, `secret`, `token`, `password`, chiavi private, `ghp_`, `github_pat_`, `sk-`, `AKIA`; nomi di file `.env`, `.pem`, `.key` | PASS | Solo falsi positivi: `GH_TOKEN: ${{ github.token }}` in `task-board.yml`, testo che parla di token nei report. Nessun file di credenziali. |
| 7. Dati personali dell'utente | `grep` sulle righe aggiunte: nome dell'utente, indirizzi e-mail, percorsi personali | **FAIL** | `docs/reviews/PR-5-r1.md` riga 121 (nota N-6) contiene il nome proprio dell'utente, tra virgolette, come citazione del registro. È l'unica occorrenza nella head (`git grep`). Il registro è già stato corretto; il verbale no. Vedi B-1. Altro: `elkouaitianas/training` (nome del repository, necessario agli script), `test@example.org` (dato di prova), percorsi dello scratchpad nel report di T-203 (non personali). |
| Pulizia | `git worktree list`; `git status --porcelain` | PASS | Worktree rimosso. Unico file nuovo nel repository principale: questo verbale. |

## Problemi bloccanti

**B-1. Nome dell'utente nel diff di un repository pubblico.**
- File: `docs/reviews/PR-5-r1.md`, riga 121 (nota N-6).
- Il testo cita la stringa del registro `"source": "storico indicato da <nome proprio dell'utente>"`.
- D-053 e `AGENT_WORKFLOW.md` §6 vietano nomi o dati personali dell'utente nei file pubblici del coordinamento. Il controllo 7 di questa revisione chiede lo stesso per tutto il diff. Lo squash merge porterebbe il nome su `main`.
- Correzione: sostituisci il nome con "dell'utente" (per esempio `"storico indicato dall'utente"`, come già fatto nel registro con 7ea4526). Solo questa riga.
- Verifica della correzione (non serve una nuova revisione completa): `git grep -n "<nome>" origin/claude/friendly-keller-nxpyzc` senza risultati, e il diff del commit tocca solo quella riga. Il PM può registrare la verifica in questo file o in `M1-3-pr-r2.md`. Se la riga è l'unico cambio, il resto di questa revisione resta valido.

## Condizioni per il merge (dopo B-1)

1. B-1 corretto e verificato come sopra.
2. **CI verde sull'head finale**, cioè dopo il commit di questo verbale e della correzione di B-1. La run su `702ead1` è già verde.
3. **Escalation (D-050).** T-101 (3 FAIL), T-103 (4 FAIL), T-104 (1 FAIL) e PR #5 (1 FAIL). Per T-101 e T-103 la regola dei 2 respingimenti è scattata. D-050 permette il merge senza attendere, se l'utente è già stato avvisato. Il PM conferma che l'avviso è stato dato (non verificabile da qui).

## Osservazioni non bloccanti

1. **Test di T-101 cambiato dopo il PASS.** Il commit 0391e73 aggiunge `{ timeout: 30_000 }` ai 3 fuzz di `validate.test.ts`. Non è nel verbale di T-101, ma T-301-r2 (differenza 3) lo ha visto e verificato. Il cambio non riduce le prove: rende solo la suite stabile con la copertura attiva. Accettabile. In futuro registra queste correzioni fuori dal task in un verbale o nel report del task interessato.
2. **Tracciabilità: stati incoerenti (tutti per difetto, nessuno per eccesso).**
   - REQ-RUN-07: "NON INIZIATO", ma T-102 (approvato) implementa la regola e `compile.test.ts` ha test con l'ID. Stato atteso: "IN SVILUPPO (T-102 APPROVATO; T-202, T-402 da fare)".
   - REQ-EX-05: "NON INIZIATO", ma T-101 (approvato) lo copre e `validate.test.ts` ha test con l'ID. Stato atteso: "IN SVILUPPO (T-101 APPROVATO)".
   - REQ-WK-01…07, REQ-ANI-04: hanno solo task approvati e solo verifica U, ma lo stato è "IN SVILUPPO (… APPROVATO)". Per la legenda lo stato è "APPROVATO". REQ-AUD-01/02/03/05 e REQ-RUN-11/12 usano invece "IN REVISIONE (… M da fare)". Uniforma la convenzione.
   - REQ-RUN-05/06: T-102 li cita nell'intestazione, ma la colonna Task non lo elenca. REQ-RUN-14: manca "T-404 da fare". `selectors.test.ts` usa REQ-RUN-18, che nella matrice è solo di T-402.
3. **Debiti aperti non elencati nella PR.** Nessuno blocca. Conviene elencarli nella PR o nei task di destinazione:
   - T-103-r5 oss. 1: combinazione fase × azione da coprire in T-403; il test REQ-WK-05 usa una timeline scritta a mano.
   - T-103-r5 oss. 2: la monotonicità di `now` è responsabilità del runner (T-404).
   - T-302: il piano prevede "E2E visibilità", ma la specifica del task lo esclude (fuori scope: runner, T-404). La matrice lo assegna a `pause.spec.ts` (T-404). Coerente, ma la colonna Test del piano per T-302 non è aggiornata.
   - T-302-r2 oss. 1: la soglia di `src/platform/**` è per cartella, non per file.
   - T-203-r2 oss. 3 (N4): `tools/` è misurato senza soglia di copertura.
   - PR-5-r2 N-1…N-6: lacune minori dei test degli script.
4. **Deploy su `main` rosso.** La run `Deploy` di `da8bd74` (merge di M0) fallisce in `actions/configure-pages@v5`: "Get Pages site failed … Not Found". Causa: GitHub Pages non è ancora impostato su "GitHub Actions" (gate utente di M0, M0-pr osservazione 2). Il merge di M1–M3 creerà un'altra run rossa. Non dipende da questa PR. REQ-NFR-04 resta correttamente "IN REVISIONE". L'utente deve attivare Pages.
5. **Riferimento di versione.** `DEVELOPMENT_PLAN.md` riga 5 cita `PRODUCT_REQUIREMENTS.md` v1.1; il PRD è v1.2. Allinea al prossimo aggiornamento del piano.
6. **Bundle invariato.** Il bundle dell'app è identico a M0 perché `App` non usa ancora i moduli di M1–M3. La verifica 5c conferma l'esclusione dell'editor, ma non misura ancora il peso del dominio nel bundle. Ripetere il controllo in M4 (T-404, T-402).
7. Restano valide le osservazioni non bloccanti dei verbali finali dei task e di `PR-5-r2.md`, e le osservazioni 4 e 5 di `M0-pr.md` (runtime Node 20 delle action, branch protection).

## Verdetto

**RESPINTO.** Il codice, i test, la CI, l'integrazione tra moduli e i documenti sono pronti per il merge. L'unico problema bloccante è B-1 (nome dell'utente in `docs/reviews/PR-5-r1.md`): una riga da correggere. Dopo la correzione e la verifica indicata sopra, con la CI verde, la PR si può unire senza una nuova revisione completa.

## Verifica della correzione B-1

Data: 2026-12-21 · Head verificata: `c41a977` (`origin/claude/friendly-keller-nxpyzc`). Commit dopo `702ead1`: `0f26e5d` (questo verbale, identico alla versione scritta dal revisore), `b9c7ca4` (correzione B-1), `c41a977` (osservazioni 2 e 5; il PM le chiama note 1 e 4).

| Controllo | Verifica eseguita | Esito | Note |
|---|---|---|---|
| B-1: solo la riga richiesta | `git show --stat b9c7ca4` e diff | PASS | 1 file (`docs/reviews/PR-5-r1.md`), +1 / −1, riga 121 (N-6). Il nome è sostituito da "il nome proprio dell'utente". Nessun altro cambio. |
| B-1: nome assente dalla head | `git grep` del nome su `origin/claude/friendly-keller-nxpyzc` | PASS | Nessun risultato (exit 1). |
| `c41a977`: solo documenti | `git show --stat c41a977` e diff | PASS | 2 file: `docs/DEVELOPMENT_PLAN.md` (riferimento PRD v1.1 → v1.2, nota 5) e `docs/REQUIREMENTS_TRACEABILITY.md` (12 righe di stato). Nessun codice. |
| `c41a977`: stati coerenti con la legenda | Confronto di ogni riga cambiata con task, verifica e verbali | PASS | REQ-WK-01…07, REQ-ANI-04 (solo U, task tutti approvati) e REQ-ANI-05 (solo R, T-203 approvato) → APPROVATO. REQ-EX-05 e REQ-RUN-07 → IN SVILUPPO (T-101 / T-102 APPROVATO). REQ-RUN-14 → aggiunto "T-404 da fare". Nessuno stato oltre il reale. Resta aperto solo il dettaglio di REQ-RUN-05/06 (T-102 non nella colonna Task): non bloccante. |
| Condizione 2: CI sull'head finale | `gh api …/commits/c41a977…/check-runs`; `pulls/7` | PASS | Check `verifica`: `completed`, `success`. PR head `c41a977`, `mergeable_state: clean`. |
| Condizione 3: escalation D-050 | Dichiarazione del PM | PASS (dichiarato) | Il PM conferma che l'utente è stato avvisato per T-101 e T-103. Non verificabile dal revisore. |

Il nuovo commit di questo verbale crea una nuova run di CI: il PM unisce quando anche quella è verde (D-047).

## Verdetto finale

**APPROVATO.** B-1 è corretto e verificato. Le condizioni 1, 2 e 3 sono soddisfatte. Le osservazioni non bloccanti 2 (tracciabilità) e 5 (versione del PRD) sono applicate, salvo il dettaglio di REQ-RUN-05/06. Le osservazioni 1, 3, 4, 6 e 7 restano valide.
