# Home Workout

App web (PWA) per allenarsi a casa, con interfaccia in italiano. Costruita con React, TypeScript e Vite.

## Comandi

| Comando                           | Cosa fa                               |
| --------------------------------- | ------------------------------------- |
| `npm run dev`                     | Avvia il server di sviluppo           |
| `npm run build`                   | Controlla i tipi e crea la build      |
| `npm run preview`                 | Serve la build (base `/training/`)    |
| `npm run lint`                    | ESLint, nessun avviso ammesso         |
| `npm run format` / `format:check` | Formatta / controlla con Prettier     |
| `npm run typecheck`               | Controlla i tipi                      |
| `npm test`                        | Test unitari e di componente (Vitest) |
| `npm run test:coverage`           | Test con soglie di copertura          |
| `npm run test:e2e`                | Test end-to-end (Playwright)          |

## Integrazione continua e deploy

- `.github/workflows/ci.yml`: su ogni pull request e su ogni push su `main` esegue, in ordine, `lint`, `format:check`, `typecheck`, `test:coverage`, `build`, installazione di Chromium per Playwright e `test:e2e`. Se gli E2E falliscono, il report Playwright è caricato come artifact (7 giorni).
- `.github/workflows/deploy.yml`: a ogni push su `main` (o a mano con `workflow_dispatch`) pubblica `dist` su GitHub Pages, all'indirizzo con base `/training/`.
- Prima del primo deploy: in Settings → Pages scegliere come sorgente "GitHub Actions".

## Documentazione

Tutta la documentazione è in [`docs/`](docs/): requisiti, architettura, strategia di test, piano di sviluppo.

## Coordinamento degli agenti

[Dashboard condivisa](https://github.com/elkouaitianas/training/blob/coordination/state/docs/TASK_BOARD.md) · [Protocollo e comandi](docs/AGENT_COORDINATION.md)

Esegui `npm run agent -- list` prima di prendere in carico un task.
