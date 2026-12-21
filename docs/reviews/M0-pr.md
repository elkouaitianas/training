# Revisione finale M0 (PR #2) – Esito: APPROVATO

Revisore: REQUIREMENTS REVIEWER (indipendente) · Data: 2026-12-21
Oggetto: PR #2, `claude/friendly-keller-nxpyzc` → `main`, head `ce1df16`. Diff: `git fetch origin main` e `git diff origin/main...HEAD` (54 file, +5763 / −14). Ambiente locale: Node v22.23.5, `node_modules` presente (nessun `npm ci` necessario), Chromium preinstallato (nessun `playwright install`).

| Controllo | Verifica eseguita | Esito | Note |
|---|---|---|---|
| 1a. Solo documenti della Fase 3 approvati | `git diff --stat`; `git log origin/main..HEAD`; diff di `PRODUCT_REQUIREMENTS.md` e `DECISIONS_LOG.md` | PASS | `AGENT_WORKFLOW`, `CONTENT_PLAN`, `DECISIONS_LOG` (D-038…D-049), `DEVELOPMENT_PLAN`, `REQUIREMENTS_TRACEABILITY`, `TECHNICAL_ARCHITECTURE`, `TEST_STRATEGY`, PRD v1.1. Le modifiche al PRD corrispondono a D-038 (Q-01 chiusa), D-044 (CR-01), D-045 (CR-02), D-046 (LATER-08), tutte APPROVATE. |
| 1b. `docs/tasks`, `docs/reports`, `docs/reviews` | Elenco file del diff | PASS | `tasks/T-001`, `T-002`; `reports/T-001`, `T-002`; `reviews/T-001-r1…r4`, `T-002-r1`. |
| 1c. Solo file di T-001 e T-002 | Confronto con gli "Output atteso" dei due task | PASS | Radice (config, `package*.json`, `index.html`, `README.md`, `.gitignore`, `.prettier*`), `src/` (15 `index.ts`, `main.tsx`, `App.tsx`, `App.test.tsx`, `test/setup.ts`, `domain/model/purity.test.ts`), `tests/e2e/smoke.spec.ts`, `.github/workflows/ci.yml`, `deploy.yml`. `vitest.config.ts` assente: config dentro `vite.config.ts`, ammesso dal task. Nessun file estraneo. |
| 1d. Nessun file di `prototypes/` modificato | `git diff origin/main...HEAD -- prototypes/`; `git log origin/main..HEAD -- prototypes/` | PASS con nota | Un file cambia: `prototypes/layout-lab-3/index.html` (+4/−2). La modifica è nel commit di Fase 3 `cfcab95`, **non** in T-001/T-002, e aggiunge al prototipo giro e tempo trascorso in piccolo, cioè D-038 approvata dall'utente (REQ-RUN-01). Il prototipo è il riferimento visivo di REQ-RUN-16 e T-402, quindi l'allineamento è coerente. Vedi osservazione 1. |
| 1e. Nessun segreto | `grep` sul diff di `api key`, `secret`, `token`, `password`, chiavi private, `ghp_`, `github_pat_`, `sk-` | PASS | Solo falsi positivi (`id-token: write` del deploy, `js-tokens` nel lockfile, "token" del tema nei documenti). Nessun `.env` o credenziale. |
| 2. `npm run lint` | Eseguito sul branch integrato | PASS | EXIT=0, 0 warning. |
| 2. `npm run format:check` | Eseguito | PASS | EXIT=0, "All matched files use Prettier code style!". |
| 2. `npm run typecheck` | Eseguito | PASS | EXIT=0 (`tsc -b`). |
| 2. `npm run test:coverage` | Eseguito | PASS | EXIT=0. 2 file, 20 test verdi (19 TD-04 + 1 App). Copertura 0/0: le cartelle con soglia contengono solo `index.ts`, esclusi (osservazione 3). |
| 2. `npm run build` | Eseguito | PASS | EXIT=0. `dist/index.html` 0.33 kB, JS 218.73 kB, base `/training/`. |
| 2. `CI=true PLAYWRIGHT_HTML_OPEN=never npm run test:e2e` | Eseguito | PASS | EXIT=0. 3/3: Pixel 7, Pixel 7 orizzontale, Desktop Chrome. |
| 2. Integrazione T-001 + T-002 | I due task insieme sullo stesso head | PASS | Nessun conflitto: T-002 tocca solo `.github/workflows/`, README (sezione CI) e il suo report. I risultati coincidono con quelli delle revisioni dei singoli task. |
| 3. Revisione PASS dei task di M0 | `docs/reviews/T-001-r4.md`, `T-002-r1.md` | PASS | T-001: FAIL r1, r2, r3, PASS r4. T-002: PASS r1. Tutti i criteri PASS; unico NON VERIFICABILE QUI (CI e deploy reali) trattato sotto. Vedi condizione 2. |
| 3. Tracciabilità (REQ-NFR-04) | `REQUIREMENTS_TRACEABILITY.md` | PASS | REQ-NFR-04 → T-001, T-002, verifica R, stato "IN REVISIONE (T-001, T-002 APPROVATI; CI reale da verificare sulla PR M0)": coerente con lo stato attuale. Gli altri requisiti restano NON INIZIATO, corretto. Test con ID nel nome: `REQ-NFR-04: App mostra il titolo`, `REQ-NFR-04: l'app si apre`. |
| 4a. "CI verde" | REST API GitHub: check run e workflow run del commit `ce1df16` | PASS (per `ce1df16`) | Workflow `CI` su evento `pull_request`: `success`. Job `verifica`: tutti i passi `success` (incluso `npx playwright install --with-deps chromium`); upload del report `skipped` come atteso. PR `mergeable_state: clean`. Il commit che aggiunge questo file creerà una nuova run: vedi condizione 1. |
| 4b. "Pagina pubblicata" | `deploy.yml` letto; API Pages non accessibile da qui (403 del proxy) | NON VERIFICABILE QUI | Il deploy parte solo con push su `main`, quindi dopo il merge. Richiede che l'utente imposti Pages → Source "GitHub Actions" (gate utente di M0 nel piano). URL atteso: `https://elkouaitianas.github.io/training/`. |
| Pulizia del repository | `git status --porcelain` | PASS | Nessun file tracciato modificato. Restano solo artefatti ignorati (`dist/`, `coverage/`, `test-results/`, `*.tsbuildinfo`). Unico file nuovo: questa revisione, da committare a cura del PM. |

## Condizioni per il merge

1. **CI di GitHub verde sulla PR** per l'head finale, cioè dopo il commit di questo file (la run su `ce1df16` è già verde).
2. **Regola di escalation di `AGENT_WORKFLOW.md` §6.** T-001 è stato respinto 3 volte (r1, r2, r3) prima del PASS. Il §6 dice: "Il PM non unisce e ti scrive se il Reviewer respinge lo stesso task 2 volte". La condizione è scattata. Il contenuto oggi è corretto, ma il PM deve informare l'utente (motivi dei FAIL: regola TD-04 incompleta e test deboli, poi corretti) e unire solo dopo il suo via libera. In alternativa, l'utente dichiara che la regola vale solo per i task ancora in FAIL.

## Osservazioni non bloccanti

1. **Prototipo modificato in Fase 3.** `TECHNICAL_ARCHITECTURE.md` §3 dice "prototypes/ … (non toccare)". La modifica a `layout-lab-3` (commit `cfcab95`) è coerente con D-038, ma né il messaggio del commit né `DECISIONS_LOG.md` la registrano. Consiglio una riga nel log ("prototipo `layout-lab-3` aggiornato con giro e tempo, D-038") per chi farà T-402.
2. **Pagina pubblicata.** Dopo il merge: l'utente imposta Pages su "GitHub Actions"; il PM controlla la run `Deploy` su `main` e apre l'URL. Solo allora REQ-NFR-04 e la milestone M0 sono completi. Aggiornare la tracciabilità a VERIFICATO dopo la CI su `main` e il deploy riuscito.
3. **Copertura vuota.** Le soglie sono configurate ma oggi misurano 0 file. Diventeranno effettive con T-101. Nessuna azione ora.
4. **Avviso sul runtime delle action** (annotazione della run CI): "Node.js 20 is deprecated … actions/checkout@v4, actions/setup-node@v4" forzate su Node 24. Non blocca. Aggiornare ai tag maggiori successivi in un task futuro (era l'osservazione 8 di T-002-r1).
5. **Branch protection.** `deploy.yml` non attende `ci.yml`. La garanzia "si unisce solo con CI verde" dipende dalla branch protection su `main` con il check `CI / verifica`, impostazione dell'utente (osservazione 6 di T-002-r1).
6. **Riferimento di versione.** `DEVELOPMENT_PLAN.md` cita `PRODUCT_REQUIREMENTS.md` v1.0; il PRD è v1.1. Allineare al prossimo aggiornamento del piano.
7. Restano valide le osservazioni non bloccanti di `T-001-r4.md` e `T-002-r1.md` (concurrency su `main`, permessi del deploy per job, build doppia in CI, condizione dell'upload dell'artifact).
