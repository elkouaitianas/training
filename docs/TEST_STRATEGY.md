# TEST STRATEGY

Versione: **1.0 (APPROVATA, D-040)** · Data: 2026-12-21

## 1. Livelli

| Livello | Strumento | Cosa copre | Dove |
|---|---|---|---|
| **Unitari** (U) | Vitest | Modello, validatore, compilatore, motore, selettori, suggerimento, IK e pose, tabella dei segnali, repository | `src/**/*.test.ts` |
| **Proprietà** (U) | Vitest + fast-check (TD-02) | Sequenze casuali di azioni sul motore: nessuna deriva, nessuno stato impossibile | `src/domain/engine/*.prop.test.ts` |
| **Componenti** (C) | Vitest + React Testing Library | Schermate e componenti: cosa è visibile in ogni fase, temi, accessibilità | `src/ui/**/*.test.tsx` |
| **End-to-end** (E) | Playwright, emulazione Pixel 7, verticale e orizzontale, desktop | Flussi completi, responsive, offline, persistenza | `tests/e2e/` |
| **Visivi** (E) | Playwright `toHaveScreenshot` (TD-03) | Schermata di allenamento: esercizio, transizione, riposo, pausa; scuro e chiaro | `tests/e2e/visual/` |
| **Manuali** (M) | Tu, su telefono Android | Wake Lock, voce, vibrazione, fps, installazione, offline reale | `docs/MANUAL_TEST_CHECKLIST.md` |

## 2. Timer: la parte più critica

Tutti i test del motore usano un **orologio finto**: nessun test dipende dal tempo reale.

| Test | Verifica | Requisito |
|---|---|---|
| Esecuzione senza interventi | Durata reale = `plannedDurationMs` esatta | REQ-WK-05 |
| 30 min con 50 pause/riprese casuali | Tempo attivo = somma attesa, scarto 0 ms | REQ-RUN-10 |
| Tick irregolari (16 ms … 5 s) | Stessi eventi, stesso ordine, ogni secondo 3-2-1 una sola volta | REQ-AUD-01 |
| Salto lungo tra due tick | Attraversa più segmenti senza perderne | REQ-RUN-10 |
| Ogni azione in ogni stato | Tabella completa: (stato × fase × azione) → stato atteso | REQ-RUN-09 |
| Background | `visibilitychange` → pausa; al ritorno tempo residuo invariato ± 100 ms | REQ-RUN-14 |
| Riposo ≤ 5 s / > 5 s | Compilato come sola transizione / riposo + transizione | REQ-RUN-07 |
| Proprietà (fast-check) | Per qualunque sequenza: indice mai fuori dai limiti; tempo residuo mai negativo; `finished` è definitivo | REQ-RUN-09, REQ-RUN-10 |

Nei test E2E Playwright controlla l'orologio del browser (`page.clock`): un workout di 20 minuti si verifica in pochi secondi.

## 3. Copertura minima

| Area | Righe | Rami |
|---|---|---|
| `src/domain/` | ≥ 95% | ≥ 90% |
| `src/animation/` (logica), `src/feedback/cues.ts`, `src/storage/` | ≥ 85% | ≥ 80% |
| Interfaccia | Nessuna soglia: copertura tramite test di componente ed E2E dei requisiti |

La CI fallisce sotto soglia.

## 4. Viewport E2E (REQ-RUN-13)

360×640, 640×360, 800×1280, 1920×1080, Pixel 7 verticale e orizzontale. Controllo automatico: nessun elemento esce dallo schermo o si sovrappone a un altro.

## 5. Regole

1. Ogni criterio di accettazione ha almeno un test con il suo ID nel nome (es. `REQ-RUN-10: …`).
2. Nessun test viene saltato, disattivato o indebolito per far passare la CI.
3. Un bug trovato produce prima un test che fallisce, poi la correzione.
4. Il Reviewer esegue di nuovo tutti i test: non si fida dell'output riportato dallo sviluppatore.

## 6. Criteri di completamento (Fase 6)

- Tutti i requisiti MUST in stato PASS in `REQUIREMENTS_TRACEABILITY.md`.
- Tutti i test automatici verdi in CI.
- Checklist manuale eseguita da te, senza punti bloccanti aperti.
- Nessun bug critico o bloccante noto; i limiti noti sono documentati.
- Approvazione finale del Reviewer.
