# Coordinamento degli agenti

[Dashboard](https://github.com/elkouaitianas/training/blob/coordination/state/docs/TASK_BOARD.md) · [Registro JSON](https://github.com/elkouaitianas/training/blob/coordination/state/docs/tracking/tasks.json) · [Regole di revisione](AGENT_WORKFLOW.md)

## Prima di lavorare

Usa un clone completo del progetto con Node 22 o successivo, identità Git e accesso in scrittura a origin.
Per collegare le PR usa anche GitHub CLI autenticata. Il registro è pubblico. Non inserire segreti o dati privati.
Se il tuo branch non contiene ancora gli script, crea un worktree dedicato ai comandi di coordinamento.

```sh
git fetch origin coordination/state
git worktree add --detach ../training-coordination origin/coordination/state
cd ../training-coordination
npm run agent -- list
npm run agent -- status T-401
```

Gli script usano solo Node e Git. Non serve installare le dipendenze dell’app.
Per lo sviluppo crea un altro worktree dal branch di sviluppo aggiornato.
Usa un ID univoco per sessione e ruolo, per esempio claude-dev-401-a o codex-review-401-b.
Non usare lo stesso ID in due sessioni. Il flag `--pm` è riservato all’ID `claude-pm` (sessione principale del PM). Con un altro ID il comando fallisce. I ruoli sono dichiarazioni tracciate. Con un unico account GitHub non identificano la persona dietro la sessione.

## Prenotazione

1. Esegui `npm run agent -- list`. Il comando legge il registro remoto. Mostra solo i task TODO con dipendenze DONE.
2. Verifica ruolo, specifica e decisioni richieste. Se manca la specifica, il PM deve prepararla. Rispetta le approvazioni umane anche se il task compare nella lista.
3. Esegui claim. Controlla il codice di uscita. Inizia solo dopo il successo della scrittura remota.
4. Usa start quando cominci a lavorare. Pubblica gli avanzamenti significativi sul tuo branch se autorizzato. Aggiorna il checkpoint ogni 15 minuti di attività. Il comando heartbeat non pubblica il codice.

Esempio per lo sviluppatore, con SHA del commit già pubblicato sul branch di lavoro.

```sh
npm run agent -- claim T-401 --agent claude-dev-401-a --branch claude/t-401
npm run agent -- start T-401 --agent claude-dev-401-a
SHA=$(git rev-parse origin/claude/t-401)
npm run agent -- heartbeat T-401 --agent claude-dev-401-a --commit "$SHA" --checkpoint "Token pronti. Restano i test."
npm run agent -- review T-401 --agent claude-dev-401-a --commit "$SHA"
```

Il comando registra un commit discendente diretto del registro letto. Il push accetta solo avanzamenti lineari.
Se un altro agente pubblica per primo, rileggi `status` prima di riprovare. Vale anche per task diversi.
Non forzare il push. Non fare merge o rebase del registro. Controlla sempre lo stato dopo un errore di rete.
Se il tuo ambiente limita i branch scrivibili, chiedi al PM di registrare il passaggio a tuo nome. Non lavorare senza conferma.

## Revisione e chiusura

Il revisore verifica il commit richiesto in un worktree pulito. Preferisci un’altra piattaforma quando disponibile.
Segui il workflow di revisione. Esegui i test in autonomia. Registra il verbale prima di leggere il report di sviluppo.
Usa un solo esito. Sostituisci le variabili con il commit esatto e il numero della PR reale.

```sh
npm run agent -- approve T-401 --agent codex-review-401-b --commit "$SHA" --review docs/reviews/T-401-r1.md
npm run agent -- pr T-401 --agent claude-dev-401-a --pr "$PR"
npm run agent -- done T-401 --agent claude-pm --pm
```

- Per respingere usa reject al posto di approve. Aggiungi `--reason "difetto riproducibile"`. Il task torna in sviluppo.
- Se il codice cambia dopo il PASS usa `rework` con `--reason`. Ripeti la revisione. Se serve, registra di nuovo la PR.
- Se l’autore non è più attivo, il PM può associare la PR con `--agent claude-pm --pm`.
- Ogni respingimento (`reject`) incrementa `rejections`. Il contatore `rounds` conta approvazioni e respingimenti insieme. `status` e la dashboard mostrano `rejections`. Un registro senza il campo vale 0. Dopo 2 respingimenti il PM avvisa l’utente (D-050).
- PR_OPEN indica una consegna da integrare. Per la PR di task il branch di destinazione è `claude/friendly-keller-nxpyzc`. La CLI controlla lo SHA e il branch. Il PM controlla la CI.
- DONE indica integrazione nel branch di sviluppo. Per le PR si verificano merge e appartenenza del commit di merge al branch. Senza PR si richiede che lo SHA approvato sia un antenato del branch. Conserva la storia Git in questo caso.
- Per T-501, T-701, T-704, T-803 e T-914 aggiungi `--approval` con un riferimento all’approvazione utente. Non inserire messaggi privati.
- Il PM aggiorna la tracciabilità dei requisiti separatamente. La pubblicazione su main e i controlli manuali rimangono distinti.

## Interruzioni

Usa pause per una sospensione e block per un impedimento. Indica il motivo con `--reason`. Aggiungi `--checkpoint` e `--commit` se disponibili.
Usa resume con lo stesso ID. Usa release con motivo solo se vuoi restituire il task alla lista.
Dopo 60 minuti senza aggiornamenti CLAIMED, IN_PROGRESS e IN_REVIEW risultano STALE. Lo stato calcolato è visibile subito con status o board. La dashboard statica si aggiorna alla prossima scrittura.
L’inattività non libera il task. Il PM verifica l’ultimo commit e autorizza il passaggio su PAUSED, BLOCKED o STALE.

`reassign` usa `--agent claude-pm --pm` per il PM e `--to` per il nuovo titolare. L’evento registra il PM come autore e il nuovo titolare in `assignee`. Servono `--to`, `--branch`, `--reason` e `--approval`.

```sh
npm run agent -- reassign T-401 --agent claude-pm --pm --to codex-dev-401-c --branch codex/t-401 --approval "Decisione PM registrata nella Issue" --reason "Sessione interrotta"
```

`reassign` è ammesso anche da APPROVED e PR_OPEN, per esempio dopo un FAIL del revisore indipendente su un lavoro già consegnato. In questo caso il comando azzera `reviewer`, `review`, `completedBy` e `pr` e porta il task a CLAIMED. Serve una nuova revisione. Il nuovo titolare non può essere lo stesso agente.

Leggi lo storico prima di riprendere. Recupera il commit pubblicato. Le modifiche locali non pubblicate restano nel vecchio worktree.

## Registro e Issue

La fonte operativa è `docs/tracking/tasks.json` su `coordination/state`. La dashboard viene scritta nello stesso commit.
GitHub Actions sincronizza le Issue in serie. La sincronizzazione adotta una Issue esistente solo se l’autore è `github-actions[bot]` o il proprietario del repository (letto dall’API). Ignora le altre con un avviso. Una Issue già registrata con autore diverso non viene usata. La prima presa in carico apre una Issue. DONE la chiude.
Mantieni i marcatori HTML e scrivi i commenti fuori dalla sezione gestita. Non cambiare lo stato solo su GitHub.
Se la sincronizzazione fallisce, controlla il workflow e ripeti il job. In assenza di Actions, un solo PM può eseguire `node scripts/issues.mjs` con gh autenticato.
Prima di riprovare verifica che non sia già in corso una sincronizzazione.

Lo storico iniziale associa a Claude i dieci task integrati. T-104 registra il passaggio da Claude a Codex, la PR #3 e la Issue #4. I task storici non generano nuove Issue.
Le dipendenze derivano dal piano di sviluppo. Per T-802 e T-804 “tutte” indica i task precedenti nell’ordine del piano.
Per aggiungere un task approvato dall’utente il PM usa `add`. `--deps` elenca le dipendenze. `--blocks` elenca i task TODO che devono aspettare il nuovo task.

```sh
npm run agent -- add T-901 --agent claude-pm --pm --role UI --title "Titolo" --blocks T-802,T-804 --approval D-071
```

Se cambia il piano, il PM aggiorna i metadati preservando storia e assegnazioni. Verifica il risultato con `npm run test:agent`.
Aggiorna esplicitamente gli script sul branch del registro dopo ogni modifica al protocollo. Non unire il registro al codice.
