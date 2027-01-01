# REQUIREMENTS TRACEABILITY

Versione requisiti: **PRODUCT_REQUIREMENTS v1.3** · Piano: `DEVELOPMENT_PLAN.md` v1.0 · Data: 2026-12-21

Ogni requisito ha almeno un task e almeno una verifica. Livelli di verifica (`TEST_STRATEGY.md`): U = unitario, C = componente, E = end-to-end, V = visivo (screenshot), M = manuale sul telefono, R = revisione del Requirements Reviewer.

Stati: NON INIZIATO → IN SVILUPPO → IN REVISIONE → APPROVATO (dal Reviewer) → VERIFICATO (test verdi in CI + M se previsto).

Solo l'Opus PM aggiorna questo file, dopo ogni review approvata.

| Requisito | Task | Verifica | File di test previsti | Stato |
|---|---|---|---|---|
| REQ-HOME-01 | T-502 | C, E | `HomeScreen.test.tsx`, `ListScreen.test.tsx`, `home.spec.ts` | APPROVATO (T-502) · v1.3 APPROVATO (T-904, `docs/reviews/T-904-r1.md`) |
| REQ-HOME-02 | T-502, T-703 | U, E | `workouts.test.ts`, `home.spec.ts` | APPROVATO (T-502, T-503, T-703) · v1.3 APPROVATO (T-904, `docs/reviews/T-904-r1.md`) |
| REQ-HOME-03 | T-502, T-703 | C, E | `ListScreen.test.tsx` | APPROVATO (T-502, T-503, T-703) · v1.3 APPROVATO (T-904, `docs/reviews/T-904-r1.md`) |
| REQ-HOME-04 | T-502 | C, E | `HomeScreen.test.tsx`, `ListScreen.test.tsx`, `PreStartScreen.test.tsx`, `home.spec.ts` | APPROVATO (T-502) · v1.3 APPROVATO (T-904, `docs/reviews/T-904-r1.md`) · dettagli in T-918 |
| REQ-HOME-05 | T-505, T-939 | E | `suggest.spec.ts` | APPROVATO (T-502, T-505) · v1.3 APPROVATO (T-904, `docs/reviews/T-904-r1.md`) (D-101: T-939) |
| REQ-HOME-06 | T-502 | C | `HomeScreen.test.tsx` | APPROVATO (T-502) · v1.3 APPROVATO (T-904, `docs/reviews/T-904-r1.md`) |
| REQ-WK-01 | T-101 | U | `validate.test.ts` | APPROVATO |
| REQ-WK-02 | T-101 | U | `validate.test.ts` | APPROVATO |
| REQ-WK-03 | T-101 | U | `validate.test.ts` | APPROVATO |
| REQ-WK-04 | T-102 | U | `compile.test.ts` | APPROVATO · T-915 PASS (`docs/reviews/T-915-r1.md`) |
| REQ-WK-05 | T-102 | U | `compile.test.ts` | APPROVATO |
| REQ-WK-06 | T-102 | U | `compile.test.ts` | APPROVATO |
| REQ-WK-07 | T-102 | U | `compile.test.ts` | APPROVATO |
| REQ-EX-01 | T-101, T-702 | U | `exercises.test.ts` | APPROVATO (T-101, T-702) |
| REQ-EX-02 | T-701, T-702 | R | revisione dei contenuti | APPROVATO (T-701, T-702; revisione visiva T-702-r1/r2) |
| REQ-EX-03 | T-702 | U | `exercises.test.ts` | APPROVATO (T-702) |
| REQ-EX-04 | T-701, T-702, T-703, T-910, T-911, T-912 | U | `exercises.test.ts`, `workouts.test.ts` | APPROVATO (T-701, T-702, T-703) · v1.3 APPROVATO (T-910, T-911, T-912) |
| REQ-EX-05 | T-101, T-702, T-704 | U, M | `exercises.test.ts` | IN SVILUPPO (T-101, T-702 APPROVATI; M in T-704) |
| REQ-PRE-01 | T-503, T-942 | C, E | `PreStartScreen.test.tsx` | APPROVATO (T-503) · v1.3 APPROVATO (T-905, T-913) (D-101: T-942) |
| REQ-PRE-02 | T-503 | C, E | `PreStartScreen.test.tsx`, `prestart.spec.ts` | APPROVATO (T-503) · v1.3 APPROVATO (T-905, T-913) |
| REQ-PRE-03 | T-503, T-942 | C, E | `prestart.spec.ts` | APPROVATO (T-503) · v1.3 VERIFICATO (T-905) (D-101: T-942) |
| REQ-PRE-04 | T-503 | E | `prestart.spec.ts` | APPROVATO (T-503) · T-915 PASS (`docs/reviews/T-915-r1.md`) |
| REQ-RUN-01 | T-402 | C, V | `RunScreen.test.tsx` | APPROVATO (T-402) · v1.3 APPROVATO (T-903, `docs/reviews/T-903-r2.md`) |
| REQ-RUN-02 | T-401, T-402 | U, V | `level.test.ts`, `run.visual.spec.ts` | APPROVATO (T-401, T-402) · v1.3 APPROVATO (T-903, `docs/reviews/T-903-r2.md`) |
| REQ-RUN-03 | T-103, T-404, T-920 | U, E | `engine.test.ts`, `runner.test.ts`, `run.spec.ts` | APPROVATO (T-103, T-404, T-405) · T-917 · T-920 PASS (`docs/reviews/T-920-r1.md`) |
| REQ-RUN-04 | T-103, T-404 | U, E | `engine.test.ts`, `runner.test.ts`, `run.spec.ts` | APPROVATO (T-103, T-404, T-405) |
| REQ-RUN-05 | T-103, T-402, T-943 | U, C | `engine.test.ts`, `RunScreen.test.tsx` | APPROVATO (T-103, T-402) · v1.3 APPROVATO (T-903, `docs/reviews/T-903-r2.md`) (D-101: T-943) |
| REQ-RUN-06 | T-103, T-402 | U, C | `engine.test.ts`, `RunScreen.test.tsx` | APPROVATO (T-103, T-402) · v1.3 APPROVATO (T-903, `docs/reviews/T-903-r2.md`) |
| REQ-RUN-07 | T-102, T-202, T-402 | U, C, V | `compile.test.ts`, `breath.test.ts`, `RunScreen.test.tsx` | APPROVATO (T-102, T-202, T-402) · v1.3 APPROVATO (T-903, `docs/reviews/T-903-r2.md`) |
| REQ-RUN-08 | T-402 | C, V | `RunScreen.test.tsx` | APPROVATO (T-402) |
| REQ-RUN-09 | T-103, T-403, T-943 | U, E | `engine.test.ts`, `PauseScreen.test.tsx`, `WorkoutSession.test.tsx`, `pause.spec.ts` | APPROVATO (T-103, T-403, T-405, T-503) (D-101: T-943) |
| REQ-RUN-10 | T-103, T-104, T-404 | U | `engine.prop.test.ts`, `drift.test.ts`, `runner.test.ts` | APPROVATO (T-103, T-104, T-404) |
| REQ-RUN-11 | T-302 | U, M | `wakeLock.test.ts` | IN REVISIONE (T-302 APPROVATO; M da fare) |
| REQ-RUN-12 | T-302, T-802, T-915 | U, E, M | `fullscreen.test.ts`, `fullscreen.spec.ts` | APPROVATO (T-302, T-915, T-802); M da fare (T-803) |
| REQ-RUN-13 | T-402, T-802 | E, V | `run.visual.spec.ts`, `viewport.spec.ts` | APPROVATO (T-402, T-802) |
| REQ-RUN-14 | T-302, T-404 | U, E | `visibility.test.ts`, `runner.test.ts`, `pause.spec.ts` | APPROVATO (T-302, T-404, T-405) |
| REQ-RUN-15 | T-403, T-922, T-940 | C, E | `SummaryScreen.test.tsx`, `summary.test.ts`, `run.spec.ts` | APPROVATO (T-403, T-405) · v1.3 APPROVATO (T-903, `docs/reviews/T-903-r2.md`) · T-922 PASS (`docs/reviews/T-922-r1.md`) (D-101: T-940) |
| REQ-RUN-16 | T-402 | C, V | `RunScreen.test.tsx` | APPROVATO (T-402) · v1.3 APPROVATO (T-903, `docs/reviews/T-903-r2.md`) |
| REQ-RUN-17 | T-402 | C, V | `RunScreen.test.tsx` | APPROVATO (T-402) · v1.3 APPROVATO (T-903, `docs/reviews/T-903-r2.md`) |
| REQ-RUN-18 | T-402 | C, V | `RunScreen.test.tsx` | APPROVATO (T-402) · v1.3 APPROVATO (T-903, `docs/reviews/T-903-r2.md`) |
| REQ-TIP-01 | T-924 | U, E | `Tip.test.tsx`, `WorkoutSession.test.tsx`, `tips.spec.ts` | APPROVATO (T-924, `docs/reviews/T-924-r2.md`) |
| REQ-TIP-02 | T-924 | U | `tips.test.ts`, `App.test.tsx` | APPROVATO (T-924, `docs/reviews/T-924-r2.md`) |
| REQ-TIP-03 | T-924 | U, E | `App.test.tsx`, `tips.spec.ts` | APPROVATO (T-924, `docs/reviews/T-924-r2.md`) |
| REQ-UI-01 | T-401, T-504 | U, E, V | `level.test.ts`, `theme.test.ts`, `theme.spec.ts`, `settings.spec.ts` | APPROVATO (T-401, T-504) |
| REQ-UI-02 | T-501 | R + tua approvazione | — | APPROVATO (T-501 bozze D-062; T-502…T-506 fedeli, revisioni) |
| REQ-SET-01 | T-504, T-601 | C, E | `Settings.test.tsx`, `settings.spec.ts` | APPROVATO (T-601, T-504) · v1.3 APPROVATO (T-906, T-913, T-924) |
| REQ-ANI-01 | T-201, T-702 | U, V | `ik.test.ts` | APPROVATO (T-201, T-702) |
| REQ-ANI-02 | T-202 | C, V, R | `BodyFigure.test.tsx` | APPROVATO (T-202, T-402, `docs/reviews/FINAL.md`) |
| REQ-ANI-03 | T-202 | E, M | `BodyFigure.test.tsx` (misura indicativa) | IN SVILUPPO (T-202 APPROVATO; M su telefono da fare) |
| REQ-ANI-04 | T-201 | U | `pose.test.ts` | APPROVATO |
| REQ-ANI-05 | T-203 | R | `tools/pose-editor/editing.test.ts` | APPROVATO |
| REQ-AUD-01 | T-301 | U, M | `cues.test.ts` | IN REVISIONE (T-301 APPROVATO; M da fare) |
| REQ-AUD-02 | T-301 | U, M | `cues.test.ts` | IN REVISIONE (T-301 APPROVATO; M da fare) |
| REQ-AUD-03 | T-301 | U, M | `cues.test.ts` | IN REVISIONE (T-301 APPROVATO; M da fare) |
| REQ-AUD-04 | T-301, T-504 | U, E | `cues.test.ts`, `settings.spec.ts` | APPROVATO (T-301, T-504) |
| REQ-AUD-05 | T-301 | U, M | `sounds.test.ts` | IN REVISIONE (T-301 APPROVATO; M da fare) |
| REQ-AUD-06 | T-921, T-923 | U, E, M | `rhythm.test.ts`, `voice.test.ts`, `runner.test.ts`, `backup.test.ts`, `Settings.test.tsx`, `settings.spec.ts`, `rhythm.spec.ts` | T-921 PASS (`docs/reviews/T-921-r3.md`); M da fare · T-923 PASS (`docs/reviews/T-923-r1.md`) |
| REQ-SUG-01 | T-105, T-505, T-939 | U, E | `suggest.test.ts`, `suggest.spec.ts` | APPROVATO (T-105, T-502, T-505; D-064) (D-101: T-939) |
| REQ-HIST-01 | T-403, T-506, T-601, T-922, T-940 | U, E | `historyRepo.test.ts`, `HistoryScreen.test.tsx`, `history.spec.ts` | APPROVATO (T-601, T-403, T-405, T-506) · v1.3 VERIFICATO (T-906) · T-922 PASS (`docs/reviews/T-922-r1.md`) (D-101: T-940) |
| REQ-HIST-02 | T-940, T-941 | U, C, E | `HistoryScreen.test.tsx`, `src/domain/history/*.test.ts`, `history.spec.ts` | APPROVATO (T-940, T-941; D-101) |
| REQ-DATA-01 | T-601, T-801 | U, E | `db.test.ts`, `offline.spec.ts` | APPROVATO (T-601, T-801) |
| REQ-DATA-02 | T-602, T-909 | U, E | `backup.test.ts` | APPROVATO (T-602, T-504, T-909) |
| REQ-NFR-01 | T-801 | E, M | `offline.spec.ts` | IN SVILUPPO (T-801 APPROVATO; M in T-803) |
| REQ-NFR-02 | T-402, T-502…T-506 | R | revisione dei testi | APPROVATO (`docs/reviews/FINAL.md`) |
| REQ-NFR-03 | T-801 | M | checklist manuale | IN SVILUPPO (T-801 APPROVATO; M in T-803) |
| REQ-NFR-04 | T-001, T-002 | R | workflow CI | APPROVATO (T-001, T-002); CI verde sulle PR |
| REQ-NFR-05 | T-202, T-802, T-917 | C, E | `viewport.spec.ts`, `home.spec.ts`, `run.spec.ts` | APPROVATO (T-202, T-917, T-802) |

Requisiti futuri (LATER-01…07): nessun task in questa versione.

## Controlli automatici
- Ogni test unitario/E2E contiene l'ID del requisito nel nome (`TEST_STRATEGY.md` §5).
- Prima della validazione finale (T-804) un piccolo script controlla che ogni `REQ-*` del PRD compaia in almeno un nome di test o nella checklist manuale.

## Livelli (v1.3)

| ID | Task | Verifica | Test | Stato |
|---|---|---|---|---|
| REQ-LEV-01 | T-908, T-909, T-912, T-913 | U, E | `levels.test.ts`, `settingsRepo.test.ts`, `personal.spec.ts`, `workouts.test.ts` | APPROVATO (T-908, T-909, T-912, T-913) |
| REQ-LEV-02 | T-908, T-909, T-913, T-919 | U, C, E | `levels.test.ts`, `params.test.ts`, `workouts.test.ts`, `settingsRepo.test.ts`, `personal.spec.ts` | APPROVATO (T-908, T-909, T-913, T-919) |

## Coach (D-095, D-098)
Visibile solo con `?coach=1`. Il controllo M (prova finale, C7) è in corso: prima prova sul telefono riuscita il 28-12-2026.

| ID | Task | Verifica | Test | Stato |
|---|---|---|---|---|
| REQ-COA-01 | T-931, T-935, T-936 | U, E | `engine/coach.test.ts`, `controller.test.ts`, `RunScreen.test.tsx`, `coach-app.spec.ts` | APPROVATO (T-931, T-935, T-936) |
| REQ-COA-02 | T-931, T-934, T-935 | U, E | `coach.test.ts`, `controller.test.ts`, `coach-app.spec.ts` | APPROVATO (T-931, T-934, T-935) |
| REQ-COA-03 | T-935 | U, E | `feedback/coach.test.ts`, `controller.test.ts`, `coach-app.spec.ts` | APPROVATO (T-935) |
| REQ-COA-04 | T-929, T-935 | E, M | `coach-app.spec.ts` | IN SVILUPPO (T-935 APPROVATO; M in C7) |
| REQ-COA-05 | T-931, T-935 | U | `engine/coach.test.ts`, `controller.test.ts` | APPROVATO (T-931, T-935) |
| REQ-COA-06 | T-932, T-935 | E | `coach.spec.ts`, `coach-app.spec.ts`, `camera.test.ts` | APPROVATO (T-932, T-935) |
