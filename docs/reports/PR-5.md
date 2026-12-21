# Report PR #5 – correzioni dopo la revisione round 1

- Sessione: `claude-dev-pr5-a` (DEV-CORE). Decisioni: D-053, D-054, D-055 (le correzioni le fa Claude).
- Base: branch `claude/friendly-keller-nxpyzc` con il merge di `origin/codex/agent-coordination` (`6995a40`).
- Revisione corretta: `docs/reviews/PR-5-r1.md`.

## Fatto

- **B-1.** `scripts/issues.mjs` adotta una Issue solo se l'autore è `github-actions[bot]` o il proprietario del repository. Il proprietario è letto dall'API (`repos/<repo>`, campo `owner.login`). Le altre Issue con i marcatori sono ignorate con un avviso (`Issue #N ignorata per T-xxx: autore non fidato.`). Un numero già registrato con autore non fidato fa fallire il task (`Autore della Issue non fidato`). Se il proprietario non è leggibile, la ricerca si ferma. `gh('')` legge il repository stesso.
- **B-2.** Nuovi test per tutte le mutazioni del revisore (M3, M5, M9, M10, M11, M14, M16, M17, M18). Per renderli possibili:
  - `verifyIntegration(task, api, ops)`: `ops.head` e `ops.ancestor` sono parametri.
  - `scripts/agent.mjs` esporta `checkPullRequest(item, api)` e `run(argv, deps)`. Il programma resta uguale da riga di comando.
  - `syncIssue(t, api, warn)` e `sync(..., warn)`.
  - Nessuna dipendenza nuova. `execFileSync` con array resta ovunque.
- **N-9.** `verifyIntegration` restituisce `false` se lo SHA non è antenato (codice di uscita 1 di `git merge-base`). Gli altri errori di Git restano errori.
- **N-8.** `eslint.config.js`: `scripts/**.mjs` → `scripts/**/*.mjs`.
- **Reassign da APPROVED e PR_OPEN.** Con `--pm` il task passa a CLAIMED. Azzera `reviewer`, `review`, `completedBy`, `pr`. Servono `--reason` e `--approval`.
- **D-053.** `--pm` vale solo con `--agent claude-pm`. Costante `pmAgent` in `state.mjs`. Vale per `done`, `reassign` e `pr` di un non titolare.
- **N-12 (conseguenza di D-053).** Con `--pm` riservato, `--agent` di `reassign` è sempre il PM. Il nuovo titolare è in `--to`. L'evento registra `agent: claude-pm` e `assignee: <nuovo titolare>`. L'indipendenza del revisore e la dashboard leggono `assignee ?? agent` (compatibile con gli eventi storici).
- **D-050.** Nuovo contatore `rejections`, incrementato solo da `reject`. `rounds` resta (approvazioni e respingimenti). Un registro senza il campo vale 0. `status` (JSON), `list` (testo `respinte=N`) e la dashboard (colonna "Respinte") lo mostrano. `rounds` usa ora `(t.rounds ?? 0) + 1`.
- **Guardia di avvio.** `agent.mjs` e `issues.mjs` usano `import.meta.url === pathToFileURL(process.argv[1] ?? '').href`. Così la mutazione `&&`→`||` non esiste più.
- **Dashboard.** Il valore 0 di `rejections` è mostrato come `0`, non come `—`.
- **Documentazione.** Solo `docs/AGENT_COORDINATION.md`: `--pm` riservato, `reassign` con `--to` e da APPROVED/PR_OPEN, `rejections`, controllo autore delle Issue.

## File modificati

- `scripts/state.mjs`, `scripts/registry.mjs`, `scripts/issues.mjs`, `scripts/agent.mjs`, `scripts/board.mjs`
- `scripts/state.test.mjs`, `scripts/registry.test.mjs`, `scripts/board.test.mjs`
- Nuovi: `scripts/issues.test.mjs`, `scripts/agent.test.mjs`, `docs/reports/PR-5.md`
- `eslint.config.js`, `docs/AGENT_COORDINATION.md`

Non toccati: `AGENT_WORKFLOW.md`, `DECISIONS_LOG.md`, altri documenti, registro remoto. Nessun push.

## Comandi e risultati

| Comando | Esito |
|---|---|
| `npm run test:agent` | exit 0. 52 test, 52 PASS (prima: 12) |
| `npm run lint` | exit 0 |
| `npm run format:check` | exit 0 |
| `npm run typecheck` | exit 0 |
| `npm run build` | exit 0 |
| `npm run test:coverage` | exit 0. Istruzioni 99,56 %, rami 98,79 %, funzioni 99,1 %, righe 99,65 % (come prima: Vitest non include `scripts/`) |

Prova di integrazione: repository bare locale in `…/scratchpad/dev-pr5-<casuale>` (poi cancellato) e `gh` finto. Percorso eseguito: claim, start, review, approve, pr, `done` con ID `codex-pm --pm` (rifiutato: "Serve la conferma del PM (--pm, solo claude-pm)"), `reassign --agent claude-pm --pm --to claude-dev` da PR_OPEN (OK: CLAIMED, `pr` e `reviewer` azzerati), `status` e `board`. Nessuna scrittura su GitHub.

## Mutazioni

Metodo: script automatico (nella cartella temporanea, non nel repository). Per ogni riga di `state.mjs`, `registry.mjs`, `issues.mjs`, `agent.mjs` genera una mutazione per operatore: `===`↔`!==`, `&&`↔`||`, `>=`→`>`, `>`→`>=`, `<`→`<=`, `!= null`↔`== null`, `every`→`some`, `?? 0`→`?? 1`, negazione di `check(` e di `if (`, rimozione di `owner()`, `pm()`, `approval()`, `reason()`, `checkpoint()`, `inState()`. Le mutazioni con errore di sintassi sono escluse. Più 9 mutazioni manuali del revisore (M3, M5, M9, M10, M11, M14, M16, M17, M18). Durante la prova la rete era bloccata e `gh` sostituito, per evitare scritture reali.

| Esito | Prima dei nuovi test | Dopo |
|---|---|---|
| Mutazioni generate | 196 | 196 |
| Rilevate | 160 | 194 |
| Sopravvissute | 36 | 2 (equivalenti, vedi sotto; la seconda era `&&`→`\|\|` sulla guardia di avvio ed è stata eliminata semplificando la guardia) |
| Mutazioni del revisore (M3, M5, M9, M10, M11, M14, M16, M17, M18) | M3 sopravviveva dopo i primi test | tutte rilevate |

Mutazioni sopravvissute alla prima serie e correzione:

| Mutazione sopravvissuta | Test aggiunto |
|---|---|
| `state` branch: `&&`→`\|\|` | Branch non validi (`-x`, `/x`, `a..b`, `a.lock`, …) |
| `start`/`pause`/`block`/`resume`/`release`: rimozione di `inState` o `owner` | Test "stato e titolare" |
| `heartbeat` in revisione: `\|\|`→`&&` | Heartbeat senza commit o con commit uguale |
| `pause` ↔ `block`: stato risultante | Controllo di PAUSED e BLOCKED |
| `release`: rimozione di `checkpoint()` | Checkpoint salvato dal release |
| `approve`: negazione del controllo sviluppatore | Sviluppatore non presente nello storico importato |
| `pr`: rimozione di `inState('APPROVED')` | Test `pr` da stati sbagliati |
| `state` eventi: campi registrati solo se cambiati | Test "eventi registrano solo i campi cambiati" |
| `readRegistry`: `\|\|`→`&&` | Registro `{}`, `[]`, ID duplicati, valido (bare locale) |
| `issues`: `short()`, proprietario non valido | Test sezione gestita e proprietario |
| `issues`: controlli su PR, marcatore, sezione | Test "Issue registrata deve essere gestita" |
| `issues`: PATCH solo se cambia | Test "aggiornata solo se cambiano corpo o stato" |
| `issues.mjs`/`agent.mjs`: guardia di avvio | Test con processo figlio (aiuto, codice 1, `sync` avviato) |
| `agent`: filtro `list`, calcolo `waiting` | Test `list`/`status` |
| M3: reassign ignorato nell'indipendenza | Test "titolare precedente da reassign" |

Mutazioni equivalenti rimaste:

| Mutazione | Motivo |
|---|---|
| `issues.mjs`: `indexOf(end) < indexOf(start)` → `<=` | I due indici sono uguali solo se entrambi valgono -1. Il controllo `includes(start)` prima li esclude. |
| `agent.mjs`/`issues.mjs`: `?? ''` → `?? 'x'` | `process.argv[1]` è sempre definito quando il file è eseguito. |

## Limiti noti

- Le mutazioni sono automatiche e per operatore. Non coprono le espressioni regolari né i testi dei messaggi.
- Le mutazioni sono state eseguite prima dell'ultima correzione di `board.mjs` (valore 0 di `rejections`), che ha un test dedicato. `board.mjs` non era nell'elenco richiesto.
- `reassign` cambia la CLI: `--agent` è il PM, `--to` è il nuovo titolare. Gli script e i registri esistenti non usano ancora `--to`. Il comando di esempio in `AGENT_COORDINATION.md` è aggiornato.
- `review` e `approve` non controllano che lo SHA sia sul branch del task (N-7). Non richiesto.
- N-1, N-2 parziale (contatore sì, avviso automatico no), N-4, N-5, N-6, N-10, N-11 non toccati (task del PM o fuori incarico).
- Gli script sul branch `coordination/state` vanno aggiornati a mano dopo il merge (N-10). Non ho scritto sul registro.
- Il token `gh` dell'ambiente non è valido (`GH_TOKEN`). Le chiamate reali a GitHub non sono state provate; i test usano API finte.
- Rischio osservato: una mutazione della guardia di avvio ha eseguito `sync()` al momento dell'import, con rete aperta, nella prima serie. Ho controllato dopo: `coordination/state` è ancora `7f24d0d` e le Issue non sono cambiate. La seconda serie è stata eseguita senza rete.

## Domande

1. `reassign --to` è accettabile come soluzione a D-053 (il PM è l'autore, il nuovo titolare è `assignee`)? L'alternativa è lasciare `--agent` come nuovo titolare e consentire `--pm` a tutti i ruoli, ma contraddice D-053.
2. Il contatore `rejections` deve far scattare un avviso automatico a 2 respingimenti (D-050)? Ora è solo visibile.
3. Una Issue già registrata con autore non fidato fa fallire il task. Preferisci ignorarla e crearne una nuova?
