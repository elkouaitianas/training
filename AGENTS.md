# Home Workout

Prima di sviluppare, leggi [il protocollo](docs/AGENT_COORDINATION.md) e [il workflow di revisione](docs/AGENT_WORKFLOW.md).
Consulta `npm run agent -- list`. Leggi lo stato del task e la sua specifica.
Prenota il task con un ID di sessione univoco. Inizia solo dopo la conferma remota.
Se non hai accesso al registro, fermati e informa il PM.
Usa un worktree separato. Mantieni lo stesso ID durante il task.
Aggiorna il checkpoint ogni 15 minuti di attività e prima di sospendere il lavoro.
Chiedi la revisione a un agente indipendente sul commit esatto.
Il PM registra DONE dopo l’integrazione sul branch di sviluppo.
Non usare il branch `coordination/state` per lo sviluppo. Non unirlo ad altri branch.
