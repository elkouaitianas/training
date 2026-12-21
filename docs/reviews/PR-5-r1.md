# Revisione PR #5 "Coordinamento tra agenti", round 1 – Esito: FAIL

- Revisore: claude-review-pr5-a (sotto-agente indipendente, Opus).
- Commit verificato: `6995a4079de2fed3a11b6cade1e660d35318676f` (branch `codex/agent-coordination`).
- Base: `claude/friendly-keller-nxpyzc`. Diff: 19 file, +1119 / −2.
- Registro verificato: `origin/coordination/state` @ `7f24d0d`.
- Copia di lavoro: worktree detached in scratchpad. `package-lock.json` identico alla base: `node_modules` collegato con symlink.
- Ho letto il corpo della PR solo dopo la verifica.

## 1. Comandi eseguiti (esito reale)

| Comando | Esito |
|---|---|
| `npm run test:agent` | 12/12 PASS (node 22.23.5) |
| `npm run lint` | exit 0 |
| `npm run format:check` | exit 0 |
| `npm run typecheck` | exit 0 |
| `npm run build` | exit 0 |
| `npm run test:coverage` | 23 file, 528 test PASS; copertura globale 99,56 % istruzioni, 98,79 % rami (soglie rispettate). Vitest non include `scripts/*.test.mjs` (include limitato a `src/` e `tools/`). |

## 2. Criteri

| Criterio | Verifica eseguita | Esito | Note |
|---|---|---|---|
| Nessuna dipendenza npm nuova | Diff di `package.json` e `package-lock.json` | PASS | Solo due script npm nuovi. Gli script usano solo moduli `node:*`, `git` e `gh`. |
| Nessuna modifica silenziosa al workflow approvato | Confronto con `AGENT_WORKFLOW.md` v1.0, D-042, D-043, D-047, D-050 | FAIL | Vedi B-3. |
| Workflow di revisione indipendente intatto | Lettura di protocollo e `state.mjs`; prove CLI | PASS con note | `approve` rifiuta lo sviluppatore e ogni agente con `claim`/`reassign`. Lo SHA deve coincidere. Il verbale va scritto prima del report. Vedi N-1, N-2. |
| Sicurezza `task-board.yml` | Lettura del workflow | PASS | Eventi: solo `push` su `coordination/state` e `workflow_dispatch`. Nessun evento da Issue, commenti o PR di fork. Nessuna espressione `${{ }}` con dati non fidati nei `run`. Il token GitHub non attiva nuovi workflow: nessun ciclo. |
| Sicurezza degli script (injection, push) | Lettura; prove con argomenti ostili | PASS | Tutti i comandi usano `execFileSync` con array: nessuna shell. `parseArgs` rifiuta valori che iniziano con `-`. Il push usa `sha:refs/heads/coordination/state` senza `--force`. Nessun altro branch riceve scritture. |
| Sicurezza: Issue da input non fidato | Lettura di `issues.mjs` | FAIL | Vedi B-1. |
| Dati privati (repository pubblico) | Lettura di registro e script | PASS con nota | Le sezioni delle Issue filtrano i caratteri. La dashboard esegue l'escape del Markdown. Vedi N-6 sul nome dell'utente nel registro. |
| Transizioni di stato | Lettura di `state.mjs`; scenario completo su repository bare locale | PASS | Vedi §3. |
| Concorrenza (solo fast-forward) | Due `claim` in parallelo su due cloni dello stesso bare | PASS | Un solo push riesce. L'altro esce con codice 1 e "Pubblicazione non confermata". Nessun riferimento temporaneo residuo. |
| Regola DONE (merge verificato) | Lettura di `verifyIntegration`; prova senza PR (bare) e con PR #3 reale (sola lettura) | PASS nel codice, FAIL nei test | Logica corretta. I test non coprono il percorso con PR: vedi B-2. |
| Qualità dei test | 18 mutazioni | FAIL | 10 rilevate, 8 sopravvissute. Vedi §4 e B-2. |
| Registro iniziale vs `DEVELOPMENT_PLAN.md` | Confronto automatico con `plan()` su 33 task | PASS con note | Titoli, ruoli, milestone e dipendenze coincidono al 100 %. 10 task DONE con commit antenati del branch di sviluppo. Vedi N-4, N-5. |
| Glob `scripts/**.mjs` (`eslint.config.js`) | `eslint --print-config`; prova su `scripts/sub/n.mjs` | PASS con nota | Funziona solo per i file diretti di `scripts/`. Vedi N-8. |
| `ci.yml` | Lettura | PASS | Nuovo passo `npm run test:agent` prima del lint. Permessi invariati (`contents: read`). |

## 3. Prove della CLI (repository bare locale, nessuna scrittura su GitHub)

Ho creato un bare con `coordination/state` e il branch di sviluppo. Ho clonato due copie `a` e `b` con origin sul bare.

1. `list`: mostra T-404, T-601, T-701 (dipendenze DONE). `status T-104`: JSON corretto. `status T-999`: "Task sconosciuto", exit 1.
2. Contesa: `claim T-601` in parallelo da `a` (dev-a) e `b` (dev-b). Vince dev-b. dev-a riceve exit 1.
3. `start` di dev-a: "Task riservato a dev-b". `start`, `heartbeat`, `review` di dev-b: OK.
4. `approve` di dev-b: "Serve un revisore indipendente". `approve` di dev-a: OK (dev-a non ha un `claim` registrato).
5. `approve` ripetuto: "approve non ammesso da APPROVED".
6. `done` senza `--pm`: rifiutato. `done --pm` senza PR: OK, perché lo SHA approvato è antenato del branch di sviluppo.
7. Checkpoint con `$(id)`, backtick e `|`: salvato come testo. Nella dashboard: `&#36;(id) &#96;whoami&#96; &#124; x`.
8. `done T-104 --pm`: la CLI legge la PR #3 (aperta, non unita) e rifiuta: "Manca la verifica di integrazione". La testa della PR #3 è `a13889ae…` = commit del registro.
9. `rework T-104 --pm`: "Task riservato a Codex". `reassign T-104`: rifiutato (PR_OPEN non è sospeso). Vedi N-3.

## 4. Mutazioni sugli script

| # | Mutazione | Esito |
|---|---|---|
| M1 | `stale`: `>=` → `>` | rilevata |
| M2 | dipendenza disponibile se `!== 'TODO'` invece di `=== 'DONE'` | rilevata |
| M3 | indipendenza: ignora gli eventi `reassign` | **sopravvissuta** |
| M4 | rimuove l'approvazione utente per T-501/701/704/803 | rilevata |
| M5 | `verified !== false` invece di `=== true` | **sopravvissuta** |
| M6 | `resume` sempre in IN_PROGRESS | rilevata |
| M7 | `pr` senza `--pm` per un non titolare | rilevata |
| M8 | `rework` senza controllo del titolare | rilevata |
| M9 | `verifyIntegration`: rimuove il controllo `head.sha` | **sopravvissuta** |
| M10 | `verifyIntegration`: rimuove il controllo `base.ref` | **sopravvissuta** |
| M11 | `verifyIntegration`: non usa `merge_commit_sha` | **sopravvissuta** |
| M12 | push con `--force` | rilevata |
| M13 | Issue mai chiusa | rilevata |
| M14 | la ricerca adotta anche una PR come Issue | **sopravvissuta** |
| M15 | la dashboard non esegue l'escape di `\|` | rilevata |
| M16 | `review` senza controllo del titolare | **sopravvissuta** |
| M17 | `reassign` allo stesso agente | **sopravvissuta** |
| M18 | `agent.mjs pr`: nessun controllo dello SHA della PR | **sopravvissuta** |

Risultato: 10/18. I test del percorso DONE con PR e della CLI (`agent.mjs`) mancano.

## 5. Problemi bloccanti

**B-1. La sincronizzazione adotta Issue create da chiunque.**
`syncIssue` cerca una Issue esistente con titolo `[T-xxx] ` e corpo che inizia con `<!-- agent-task:T-xxx -->`. Non controlla l'autore. Il repository è pubblico e le Issue sono aperte.
Un utente esterno può creare in anticipo Issue per tutti i task TODO, con i marcatori. Alla prima `claim`, il bot adotta la Issue esterna, registra il suo numero nel registro e la usa come Issue ufficiale. Il testo esterno resta fuori dalla sezione gestita e gli agenti lo leggono (rischio di istruzioni false agli agenti). L'autore può poi togliere i marcatori: ogni sincronizzazione successiva fallisce per quel task e DONE non chiude la Issue.
Correzione richiesta:
1. Nella ricerca accetta solo `i.user.login === 'github-actions[bot]'` (o un elenco chiuso con il proprietario del repository).
2. Aggiungi un test: una Issue con marcatori ma autore esterno non viene adottata.

**B-2. I test non coprono la regola DONE con PR e i controlli della CLI.**
Le mutazioni M9, M10, M11 (verifica del merge), M18 (`pr`), M5, M14, M16, M17 sopravvivono. La regola "DONE solo con merge verificato" è il punto principale del protocollo. Il Reviewer respinge test mancanti o deboli (`AGENT_WORKFLOW.md` §3).
Correzione richiesta:
1. Test di `verifyIntegration` con API finta: `head.sha` diverso, `base.ref` diverso, `base.repo` diverso, `merge_commit_sha` non antenato del branch, caso corretto.
2. Test di `done` con `verified` assente (non solo `false`).
3. Test di `review` da un non titolare, `reassign` allo stesso agente, revisore che ha avuto un `reassign` precedente.
4. Test della verifica della PR nel comando `pr` (estrai la funzione da `agent.mjs` o passa `gh` come parametro).
5. Test: la ricerca delle Issue esclude le PR.

**B-3. Modifica non registrata del workflow approvato.**
La PR aggiunge una riga in testa a `AGENT_WORKFLOW.md` v1.0 (APPROVATO) senza cambiare la versione e senza una decisione in `DECISIONS_LOG.md`. Il protocollo cambia anche il processo approvato in questi punti:
1. Assegnazione: gli agenti scelgono e prenotano da soli i task (`list`, `claim`). Il workflow §3.1 dice: Opus crea `docs/tasks/T-xxx.md` e assegna.
2. Integrazione: nuova PR per task verso `claude/friendly-keller-nxpyzc` (stato PR_OPEN). D-042/D-047 prevedono una PR per milestone verso `main`; l'integrazione dei task era fatta dal PM nel branch.
3. Il Reviewer scrive nel registro (`approve`/`reject`). La tabella §1 gli permette solo `docs/reviews/`.
4. Ruolo PM: chiunque dichiara `--pm`. Il workflow assegna il ruolo PM alla sessione Opus principale.
L'utente ha chiesto il sistema di coordinamento. I punti sopra però non sono approvati in modo esplicito.
Correzione richiesta: registra una decisione (D-052) che elenca i punti 1–4. Aggiorna `AGENT_WORKFLOW.md` a v1.1 con un riferimento al protocollo nella sezione corretta (non sopra la riga della versione). Il PM può fare questa correzione in fase di integrazione.

## 6. Decisioni per il PM o l'utente

- **D-1.** Approvare i punti 1–4 di B-3 (D-052). In particolare: chi è PM quando lavorano Claude e Codex insieme, e chi può usare `--pm`.
- **D-2.** Verificare che le sessioni Claude possono fare push su `coordination/state`. Se l'ambiente permette push solo su `claude/*`, Claude non può usare il registro. Il protocollo prevede questo caso ("chiedi al PM"), ma il PM è Claude.
- **D-3.** T-401 è già IN_PROGRESS per `codex-dev-401-a` sul registro, prima del merge di questa PR. La specifica `docs/tasks/T-401.md` è sul branch di Codex (`codex/t-401`), non preparata dal PM. Decidere se accettarla. Rispettare la prenotazione.
- **D-4.** T-701 (ruolo "Opus", approvazione utente) compare in `list` come disponibile. Decidere se `list` deve escludere i ruoli "Tu", "Opus", "Tu + Opus", "REVIEWER".
- **D-5.** `workflow_dispatch` funziona solo se `task-board.yml` è sul branch di default (`main`). Oggi non c'è. Decidere se serve il comando manuale.

## 7. Note non bloccanti

- **N-1.** L'indipendenza del revisore si basa solo sull'ID dichiarato. Un agente può usare due ID. Il protocollo lo dichiara. Suggerimento: registrare anche la piattaforma o il modello.
- **N-2.** D-050 (avviso all'utente dopo 2 respingimenti) non è supportato: `rounds` conta approvazioni e respingimenti insieme. Suggerimento: contatore `rejects` visibile nella dashboard.
- **N-3.** Un task APPROVED/PR_OPEN con titolare non più attivo non può tornare in sviluppo: `rework` richiede il titolare e `reassign` non accetta questi stati. Caso reale: T-104 (titolare "Codex").
- **N-4.** Registro T-104: gli eventi importati non hanno `at` né `from`; `claim` va direttamente a IN_PROGRESS; manca l'evento `review`; `rounds` = 2 con un solo `approve`; il campo `review` punta a `docs/reports/T-104.md` (report dello sviluppatore), non a un verbale `docs/reviews/T-104-rN.md`. La PR #3 non contiene un verbale di revisione. Verificare durante la revisione di T-104.
- **N-5.** Task storici: `reviewer` = `developer` = "Claude". Le revisioni sono state fatte da sotto-agenti indipendenti, ma il registro lo mostra come autorevisione. Suggerimento: "Claude-review".
- **N-6.** T-104 contiene, nel campo `source`, il nome proprio dell'utente in un repository pubblico. Il nome è già deducibile dall'account, ma il protocollo vieta dati privati. Suggerimento: "indicato dall'utente". (Nome rimosso dal PM in questo verbale, revisione M1-3-pr B-1.)
- **N-7.** `review` e `approve` non controllano che lo SHA sia sul branch del task, né che il file di revisione esista. Nella prova ho approvato uno SHA già integrato e DONE è passato senza PR. Il Reviewer resta il controllo principale.
- **N-8.** Il glob `scripts/**.mjs` vale come `scripts/*.mjs` (minimatch: `**` non è un segmento intero). Un file in `scripts/sub/` non riceve i globali Node (`'process' is not defined`). Usa `scripts/**/*.mjs`.
- **N-9.** `verifyIntegration`: se lo SHA non è antenato, `git merge-base` lancia un errore generico invece di restituire `false`. Il risultato è corretto (rifiuto), il messaggio no.
- **N-10.** Gli script esistono in due copie (branch di sviluppo e `coordination/state`). Oggi coincidono. Il protocollo chiede l'aggiornamento manuale: rischio di divergenza.
- **N-11.** `actions/checkout@v4` e `actions/setup-node@v4` non sono fissati a uno SHA. Uguale a `ci.yml` esistente.
- **N-12.** L'evento `reassign` registra come `agent` il nuovo titolare, non il PM che autorizza. L'autorizzazione è solo nel testo `--approval`.

## 8. Regressioni trovate

Nessuna. Lint, format, typecheck, build e test dell'app sono verdi. Vitest non esegue i test degli script.

## 9. Differenze rispetto al corpo della PR

- La PR dice "Revisione indipendente Codex superata". Il repository non contiene un verbale di questa revisione (`docs/reviews/`).
- La PR dice "12 test dedicati": confermato (12/12). La PR non segnala che il percorso DONE con PR non ha test (B-2).
- La PR indica `done T-104 --agent claude-pm --pm` dopo il merge della PR #3: la mia prova conferma che oggi il comando rifiuta (PR non unita), come previsto.
- La PR non cita la modifica a `AGENT_WORKFLOW.md` né i cambi di processo di B-3.
