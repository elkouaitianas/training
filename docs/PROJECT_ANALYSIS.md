# PROJECT ANALYSIS – Fase 0

Data: 2026-12-20 · Autore: Agente Opus (PM/Architect)

## 1. Stato del repository

| Verifica | Risultato |
|---|---|
| Commit | Nessuno |
| Branch remoti | Nessuno (default dichiarato: `main`, non ancora creato) |
| File | Nessuno (niente README, licenza, `.gitignore`, codice) |
| Visibilità | Pubblico |
| Creato | 2026-12-20 |

Il progetto parte da zero: nessuno stack esistente, nessuna funzionalità da preservare, nessun debito tecnico.

## 2. Criticità individuate

1. **Repository vuoto**: il primo commit di codice fissa convenzioni (cartelle, lint, licenza).
2. **Repository pubblico**: codice e asset sono visibili; gli asset di terzi devono avere licenza compatibile con la pubblicazione.
3. **Licenza assente**: da decidere (uso personale → non bloccante).
4. **Branch `main` inesistente**: necessario per aprire Pull Request.
5. **Animazioni**: area a rischio più alto (qualità, costo di produzione, licenze). Serve un prototipo precoce.
6. **Timer in background**: i browser rallentano i timer delle schede inattive; il motore deve basarsi su timestamp assoluti.
7. **Multi-agente**: l'indipendenza del Reviewer è di processo (agente separato con contesto separato), non di persona.

## 3. Risposte dell'utente alle domande iniziali

| # | Domanda | Risposta |
|---|---|---|
| 1 | Destinazione | Uso personale |
| 2 | Dispositivo principale | Android |
| 3 | Sincronizzazione | No: dati locali sul dispositivo |
| 4 | Lingua UI | Italiano |
| 5 | Stile animazioni | Stilizzato va bene |
| 6 | Livello utenti | Misto |
| 7 | Repo pubblico | Va bene |
| 8 | Integrazione | Pull Request per fase |
| 9 | Documenti | Salvati in `docs/` e committati |

Le decisioni sono registrate in `DECISIONS_LOG.md`.

## 4. Note per le fasi successive

- **Milestone "Coach con fotocamera" (D-015)**: tecnicamente fattibile nella PWA con modelli di *pose estimation*
  eseguiti sul dispositivo (es. MediaPipe Pose Landmarker), senza inviare immagini a server.
  La figura SVG della v1 usa le stesse articolazioni (spalla, gomito, polso, anca, ginocchio, caviglia):
  la posa dell'utente potrà essere confrontata con le pose di riferimento degli esercizi.
  Da analizzare in dettaglio solo dopo il primo rilascio.
