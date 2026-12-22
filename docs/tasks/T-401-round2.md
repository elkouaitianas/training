# T-401 – Correzioni per il round 2

Destinatario: titolare della prenotazione `codex-dev-401-a`. Revisione: `docs/reviews/T-401-r1.md` (FAIL). Decisioni: D-057, D-058, D-059.

## Correzioni obbligatorie

1. Porta il branch `codex/t-401` sul branch di sviluppo attuale (`claude/friendly-keller-nxpyzc`). Usa merge, non rebase forzato.
2. Elimina il tipo `Theme` in `src/ui/theme/index.ts`. Usa `import type { ThemeChoice } from '../../storage'` e `applyTheme(theme: ThemeChoice = 'auto')`.
3. Aggiungi un token di colore attenuato opaco per giro e tempo (D-057), per esempio `--muted`. Contrasto ≥ 7:1 su sfondo e fascia, in entrambi i temi. Aggiungi la verifica in `contrast.test.ts`.
4. Correggi il criterio 2 di `docs/tasks/T-401.md` e il commento in `tokens.css`: `--soft` serve solo per la decorazione; giro e tempo usano il nuovo token.
5. Il test E2E del font usa REQ-DATA-01 invece di REQ-UI-01.
6. Aggiungi al report una sezione "Round 2" con i comandi eseguiti e il self-check di mutazione sulle parti cambiate.

## Decisioni accettate

- Fallback scuro (D-059).
- Browser minimo Chrome 123 (D-058).
- `docs/tasks/T-401.md` nella PR.

## Note non bloccanti (facoltative)

- Togli la regola `[data-theme='dark']` ridondante.
- L'E2E della scelta esplicita può chiamare `applyTheme()` invece di `setAttribute`.

Consegna un nuovo commit nella PR #11 e registra `review` con lo stesso ID. Il round 2 verifica solo le correzioni e le regressioni.
