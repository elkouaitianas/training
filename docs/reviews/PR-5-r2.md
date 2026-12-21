# Revisione PR #5 "Coordinamento tra agenti", round 2 – Esito: PASS

- Revisore: claude-review-pr5-b (sotto-agente indipendente). Verifica delle correzioni (D-052 §3.1 punto 2).
- Commit verificato: `76423fb` (branch `worktree-agent-a9a68608fd68f99a6`). Round 1: `docs/reviews/PR-5-r1.md`.
- Diff rispetto a `claude/friendly-keller-nxpyzc`: 22 file della PR #5, più le correzioni, il report e i verbali. Nessun file estraneo. `package.json` e `ci.yml` invariati dalle correzioni.
- Copia di lavoro: worktree detached in scratchpad (rimosso). `package-lock.json` identico: `node_modules` collegato. Ho letto `docs/reports/PR-5.md` solo dopo la verifica.
- Sicurezza delle prove: tutte le mutazioni sono state eseguite con un `gh` finto (exit 1) nel PATH e senza `GH_TOKEN`/`GITHUB_TOKEN`. Nessuna scrittura remota.

## 1. Comandi eseguiti (esito reale)

| Comando | Esito |
|---|---|
| `npm run test:agent` | 52/52 PASS (round 1: 12) |
| `npm run lint` | exit 0 |
| `npm run format:check` | exit 0 |
| `npm run typecheck` | exit 0 |
| `npm run build` | exit 0 |
| `npm run test:coverage` | 23 file, 528 test PASS. Istruzioni 99,56 %, rami 98,79 %. Soglie rispettate. |

## 2. Correzioni attese

| Correzione | Verifica | Esito |
|---|---|---|
| B-1 autore Issue | `trustedAuthors` legge `owner.login` dall'API. Accetta solo `github-actions[bot]` e il proprietario (confronto senza maiuscole). Una Issue con marcatori e autore esterno è ignorata con avviso. Un numero già registrato con autore esterno fa fallire il task. Se il proprietario non è leggibile, la ricerca si ferma. Test dedicati. | PASS |
| B-2 test | M3, M5, M9, M10, M11, M14, M16, M17, M18 rilevate (§3). | PASS |
| Glob eslint | `scripts/**/*.mjs`. Lint exit 0. | PASS |
| `reassign --pm` da APPROVED/PR_OPEN | Azzera `reviewer`, `review`, `completedBy`, `pr`. Stato CLAIMED. Nuovo titolare in `--to`. L'evento ha `agent` = PM e `assignee` = nuovo titolare. `--to` uguale al titolare è rifiutato. Da IN_REVIEW e TODO è rifiutato. | PASS |
| `rejections` | Solo `reject` lo incrementa. Assente = 0 in `status`, `list` (`respinte=N`) e dashboard (colonna "Respinte", `0` non `—`). `rounds` usa `?? 0`. | PASS |
| `--pm` riservato (D-053) | `pm()` richiede `options.pm === true` e `agent === 'claude-pm'` (confronto esatto). Vale per `done`, `reassign`, `pr` di un non titolare. | PASS |
| Decisioni PM | `--to` presente. `rejections` solo visibile. Issue non fidata già registrata: errore. Coerente con le decisioni. | PASS |

## 3. Mutazioni

Tutte con `gh` finto. Suite eseguita: state, registry, issues, agent, board.

Round 1 (9 richieste, più varianti):

| # | Mutazione | Esito |
|---|---|---|
| M3 | indipendenza ignora gli eventi `reassign` | rilevata |
| M3b | indipendenza usa `e.agent` invece di `assignee(e)` | rilevata |
| M5 | `verified !== false` | rilevata |
| M9 | `verifyIntegration` senza `head.sha` | rilevata |
| M10 / M10b | senza `base.ref` / senza `base.repo` | rilevate |
| M11 / M11b | senza `merge_commit_sha` / senza `merged` | rilevate |
| M14 | la ricerca adotta anche le PR | rilevata |
| M16 | `review` senza controllo del titolare | rilevata |
| M17 | `reassign` allo stesso agente | rilevata |
| M18, M18b…e | `checkPullRequest` senza SHA / base / stato / `head.ref` / repo | tutte rilevate |

Nuove, sulle parti aggiunte (35 mutazioni):

- Controllo autore: tutti fidati (N1); numero registrato non controllato (N2); proprietario escluso (N3); confronto con maiuscole (N3b); proprietario non letto (P3); `login` non stringa (P4). Rilevate.
- `reassign` da consegna: stato APPROVED/PR_OPEN escluso (N4, N5); `pr`, `reviewer`, `review`, `completedBy` non azzerati (N6, N6b, N6c, N6d); stato diverso da CLAIMED (N7); owner = PM (N13); evento senza `assignee` (N12); `approval` rimossa (N18); `pm()` rimosso (P6); IN_REVIEW ammesso (P1). Rilevate.
- `rejections`: `approve` conta (N8b); `reject` non conta (N8); parte da 1 (N8c); `list` e `status` senza campo (N9, N9b); dashboard senza campo (N10). Rilevate.
- `--pm`: senza controllo dell'agente (N11); confronto senza maiuscole (N11b); solo ID senza flag (P9); `pm()` rimosso da `done` (P7) e da `pr` (P8). Rilevate.
- Altre: dashboard usa `e.agent` (N14); `rounds` fermo (N17); guardia di avvio di `issues.mjs` rimossa (N15, rilevata, nessun accesso alla rete). Rilevate.
- Sopravvissute: N16 (regex di `--to` rimossa), P2 (`DONE` ammesso da `reassign`), P5 (`rejections` azzerato da `reassign`). Sono lacune di test, non difetti: vedi N-1, N-2. P10 era una mutazione nulla (mio errore): ignorata.

Mutazioni dichiarate equivalenti:

1. `indexOf(end) < indexOf(start)` → `<=`: equivalente. `includes(start)` è già vero; i due indici sono uguali solo se i marcatori coincidono. Sono testi diversi. Confermato.
2. `process.argv[1] ?? ''` → `?? 'x'`: equivalente. Con `argv[1]` assente nessuno dei due valori dà l'URL del modulo. Confermato.

## 4. Regressioni rispetto al round 1

- `execFileSync` con array ovunque. Nessun `exec`, `spawn` o shell nel codice degli script.
- Push senza `--force`: `git push --porcelain origin <sha>:refs/heads/coordination/state`. Unico branch scritto.
- `verifyIntegration` ora restituisce `false` se lo SHA non è antenato (N-9 del round 1). Altri errori Git restano errori.
- La guardia di avvio non esegue più `sync()` all'import. `import.meta.url === pathToFileURL(argv[1] ?? '').href`.
- `ci.yml`, `task-board.yml` e `package.json` non cambiano nelle correzioni.
- Il diff delle correzioni tocca solo `scripts/`, `eslint.config.js`, `docs/AGENT_COORDINATION.md`, più report e verbali.

## 5. Problemi bloccanti

Nessuno.

## 6. Note non bloccanti

- **N-1.** Nessun test per la regex di `--to` (N16). Il rischio è basso: `section()` filtra i caratteri e la dashboard esegue l'escape. Aggiungere un test con `--to "x y"` e `--to "-x"`.
- **N-2.** Il titolo del test "reassign non vale da TODO, IN_PROGRESS recente, IN_REVIEW recente, DONE" promette DONE ma non lo prova (P2). Nel codice DONE è rifiutato (non è consegnato, non è inattivo). Aggiungere il caso o correggere il titolo. `reassign` non azzera `rejections` ed è giusto, ma non c'è un test (P5).
- **N-3.** `--pm` è riservato all'ID `claude-pm`, ma l'ID è dichiarato. Un agente può dichiarare `claude-pm`. D-053 e la documentazione lo ammettono ("dichiarazioni tracciate"). Il controllo resta organizzativo.
- **N-4.** `trustedAuthors` chiama l'API del repository a ogni task (una chiamata in più per task). Con 33 task il costo è basso. Si può mettere in cache.
- **N-5.** Il report PR-5 dice che la seconda serie di mutazioni è stata fatta prima dell'ultima modifica di `board.mjs`. Ho rifatto `board.mjs` (N10, N14): rilevate.
- **N-6.** Restano aperte le note del round 1 fuori incarico (N-1 ID revisore, N-4, N-5, N-6, N-7, N-10, N-11) e B-3 (workflow v1.1, D-052…D-056 nel merge del PM). Il merge contiene D-052…D-056 e le modifiche a `AGENT_WORKFLOW.md`: non ho riaperto la verifica di B-3, fuori dall'oggetto di questo round.
- **N-7.** Il report del dev coincide con le mie misure: 52 test, copertura 99,56/98,79, 2 mutazioni equivalenti. Non ho trovato differenze.

## 7. Verdetto

**PASS.** Le correzioni attese sono presenti e testate. Le 9 mutazioni del round 1 e 35 nuove sono rilevate (3 lacune minori, non bloccanti). Nessuna regressione.
