# Home Workout · Coordinamento

Aggiornamento del 2027-01-01 19:24 UTC · **72/76 integrati** · 3 disponibili · 0 inattivi

Questo file è generato. Prima di scegliere un task esegui `npm run agent -- list`. Un task inattivo resta assegnato.

## Disponibili

- **T-704** · Tu · Ascolto dei nomi parlati sul telefono
- **T-803** · Tu + Opus · Checklist manuale su Android
- **T-914** · Tu · Ascolto dei nomi nuovi sul telefono

## Piano

| Task | Issue | Stato | Responsabile | Dipendenze | Attività |
| --- | --- | --- | --- | --- | --- |
| M0 · T-001 | — | DONE | Claude | — | CORE · Crea il progetto Vite + React + TypeScript strict. Configura ESLint (con TD-04), Prettier, Vitest, RTL, Playwright. Crea la struttura delle cartelle |
| M0 · T-002 | — | DONE | Claude | T-001 | TEST · Crea la CI (lint, typecheck, unit con soglie, E2E, build) e il deploy su GitHub Pages |
| M1 · T-101 | — | DONE | Claude | T-001 | CORE · Tipi del modello e validatore |
| M1 · T-102 | — | DONE | Claude | T-101 | CORE · Compilatore della timeline e durata prevista |
| M1 · T-103 | — | DONE | Claude | T-102 | CORE · Motore a stati, eventi, selettori |
| M1 · T-104 | [#4](https://github.com/elkouaitianas/training/issues/4) | DONE | claude-dev-104-a | T-103 | TEST · Test di proprietà e test di deriva del motore |
| M1 · T-105 | — | DONE | Claude | T-102 | CORE · Algoritmo "Ho X minuti" |
| M2 · T-201 | — | DONE | Claude | T-001 | ANIM · Porta in TypeScript rig, IK, pose, &#96;arc&#96;, bounds dal prototipo |
| M2 · T-202 | [#14](https://github.com/elkouaitianas/training/issues/14) | DONE | claude-dev-202-a | T-201, T-401 | ANIM · Componenti &#96;Figure&#96; (gesso, temi) e &#96;BreathCircle&#96; |
| M2 · T-203 | — | DONE | Claude | T-201 | ANIM · Editor di pose (solo sviluppo) |
| M3 · T-301 | — | DONE | Claude | T-103 | CORE · Suoni set A, voce, vibrazione, tabella dei segnali |
| M3 · T-302 | — | DONE | Claude | T-103 | CORE · Wake Lock, schermo intero, visibilità → pausa |
| M4 · T-401 | [#6](https://github.com/elkouaitianas/training/issues/6) | DONE | codex-dev-401-a | T-001 | UI · Temi scuro/chiaro/automatico, token, font incluso |
| M4 · T-402 | [#16](https://github.com/elkouaitianas/training/issues/16) | DONE | claude-dev-402-a | T-202, T-401 | UI · Schermate esercizio, transizione, riposo (layout Tappetino, giro e tempo in piccolo, fascia, respiro), verticale e orizzontale |
| M4 · T-403 | [#18](https://github.com/elkouaitianas/training/issues/18) | DONE | claude-dev-403-a | T-402 | UI · Schermata di pausa, conferma Termina, riepilogo finale |
| M4 · T-404 | [#8](https://github.com/elkouaitianas/training/issues/8) | DONE | claude-dev-404-a | T-103, T-301, T-302 | CORE · Runner&#58; ciclo rAF, motore, segnali, piattaforma |
| M4 · T-405 | [#20](https://github.com/elkouaitianas/training/issues/20) | DONE | claude-dev-405-a | T-402, T-403, T-404 | TEST · E2E del primo workout completo con 3–4 esercizi di prova |
| M5 · T-501 | [#19](https://github.com/elkouaitianas/training/issues/19) | DONE | claude-dev-501-a | T-401 | UI · &#42;&#42;Bozze&#42;&#42; di home, prima della partenza, impostazioni, storico, "Ho X minuti" nello stile Tappetino (skill frontend-design) |
| M5 · T-502 | [#21](https://github.com/elkouaitianas/training/issues/21) | DONE | claude-dev-502-a | T-501, T-102 | UI · Home con categorie e filtro durata |
| M5 · T-503 | [#22](https://github.com/elkouaitianas/training/issues/22) | DONE | claude-dev-503-a | T-501, T-402 | UI · Prima della partenza&#58; dettagli, istruzioni, modifica parametri, Inizia + 3-2-1 |
| M5 · T-504 | [#24](https://github.com/elkouaitianas/training/issues/24) | DONE | claude-dev-504-a | T-501, T-601 | UI · Impostazioni&#58; tema, suoni, voce, vibrazione |
| M5 · T-505 | [#25](https://github.com/elkouaitianas/training/issues/25) | DONE | claude-dev-505-a | T-501, T-105 | UI · "Ho X minuti" |
| M5 · T-506 | [#26](https://github.com/elkouaitianas/training/issues/26) | DONE | claude-dev-506-a | T-501, T-601 | UI · Storico |
| M6 · T-601 | [#9](https://github.com/elkouaitianas/training/issues/9) | DONE | claude-dev-601-a | T-101 | CORE · Database Dexie, repository impostazioni e storico, storage persistente |
| M6 · T-602 | [#12](https://github.com/elkouaitianas/training/issues/12) | DONE | claude-dev-602-a | T-601 | CORE · Esportazione e importazione JSON |
| M7 · T-701 | [#13](https://github.com/elkouaitianas/training/issues/13) | DONE | codex-content-701-a | — | Opus · Approvazione di &#96;CONTENT&#95;PLAN.md&#96; |
| M7 · T-702 | [#17](https://github.com/elkouaitianas/training/issues/17) | DONE | claude-dev-702-a | T-203, T-701 | ANIM · 27 esercizi&#58; dati, pose, nomi parlati |
| M7 · T-703 | [#23](https://github.com/elkouaitianas/training/issues/23) | DONE | claude-dev-703-a | T-702 | CORE · 12 workout |
| M7 · T-704 | — | TODO | — | T-702 | Tu · Ascolto dei nomi parlati sul telefono |
| M8 · T-801 | [#28](https://github.com/elkouaitianas/training/issues/28) | DONE | claude-dev-801-a | T-502 | CORE · PWA&#58; manifest, icone, service worker, offline |
| M8 · T-802 | [#56](https://github.com/elkouaitianas/training/issues/56) | DONE | claude-dev-802-a | T-001, T-002, T-101, T-102, T-103, T-104, T-105, T-201, T-202, T-203, T-301, T-302, T-401, T-402, T-403, T-404, T-405, T-501, T-502, T-503, T-504, T-505, T-506, T-601, T-602, T-701, T-702, T-703, T-801, T-901, T-902, T-903, T-904, T-905, T-906, T-907, T-908, T-909, T-910, T-911, T-912, T-913, T-915, T-916, T-917, T-918, T-919 | TEST · Suite E2E completa, viewport, visivi, accessibilità di base |
| M8 · T-803 | — | TODO | — | T-801 | Tu + Opus · Checklist manuale su Android |
| M8 · T-804 | — | TODO | — | T-001, T-002, T-101, T-102, T-103, T-104, T-105, T-201, T-202, T-203, T-301, T-302, T-401, T-402, T-403, T-404, T-405, T-501, T-502, T-503, T-504, T-505, T-506, T-601, T-602, T-701, T-702, T-703, T-704, T-801, T-802, T-803, T-901, T-902, T-903, T-904, T-905, T-906, T-907, T-908, T-909, T-910, T-911, T-912, T-913, T-914, T-915, T-916, T-917, T-918, T-919, T-920, T-921, T-922, T-923 | REVIEWER · Validazione finale |
| M9 · T-901 | [#30](https://github.com/elkouaitianas/training/issues/30) | DONE | claude-dev-901-a | — | UI · Token blu, carattere e componente Livello |
| M9 · T-902 | [#31](https://github.com/elkouaitianas/training/issues/31) | DONE | claude-dev-902-a | — | ANIM · Figura a capsule con zona accesa |
| M9 · T-903 | [#36](https://github.com/elkouaitianas/training/issues/36) | DONE | claude-dev-903-a | T-901, T-902 | UI · Nuova grafica&#58; allenamento, pausa, riepilogo |
| M9 · T-904 | [#37](https://github.com/elkouaitianas/training/issues/37) | DONE | claude-dev-904-a | T-901, T-902 | UI · Nuova Home Ho X minuti ed elenco |
| M9 · T-905 | [#38](https://github.com/elkouaitianas/training/issues/38) | DONE | claude-dev-905-a | T-901, T-902 | UI · Nuova grafica&#58; dettagli dell'allenamento |
| M9 · T-906 | [#39](https://github.com/elkouaitianas/training/issues/39) | DONE | claude-dev-906-a | T-901 | UI · Nuova grafica&#58; storico e impostazioni |
| M9 · T-907 | [#44](https://github.com/elkouaitianas/training/issues/44) | DONE | claude-dev-907-a | T-903, T-904, T-905, T-906 | CORE · Icona blu e pulizia del vecchio stile |
| M9 · T-908 | [#32](https://github.com/elkouaitianas/training/issues/32) | DONE | claude-dev-908-a | — | CORE · Scale, livello e scelta della variante |
| M9 · T-909 | [#45](https://github.com/elkouaitianas/training/issues/45) | DONE | codex-dev-909-a | T-908 | CORE · Salvataggio e backup di livello e scelte |
| M9 · T-910 | [#40](https://github.com/elkouaitianas/training/issues/40) | DONE | codex-dev-910-a | T-902, T-908 | ANIM · Esercizi nuovi, gruppo 1&#58; forza |
| M9 · T-911 | [#41](https://github.com/elkouaitianas/training/issues/41) | DONE | codex-dev-911-a | T-902, T-908 | ANIM · Esercizi nuovi, gruppo 2&#58; core, cardio, mobilità |
| M9 · T-912 | [#51](https://github.com/elkouaitianas/training/issues/51) | DONE | claude-dev-912-a | T-910, T-911, T-916 | CORE · 12 allenamenti ai tre livelli |
| M9 · T-913 | [#52](https://github.com/elkouaitianas/training/issues/52) | DONE | claude-dev-913-a | T-904, T-905, T-906, T-909, T-917, T-918 | UI · Livello e varianti nelle schermate |
| M9 · T-914 | — | TODO | — | T-910, T-911 | Tu · Ascolto dei nomi nuovi sul telefono |
| M9 · T-915 | [#33](https://github.com/elkouaitianas/training/issues/33) | DONE | claude-dev-915-a | — | CORE · Conto iniziale di 10 s e niente schermo intero nell'app installata |
| M9 · T-916 | [#49](https://github.com/elkouaitianas/training/issues/49) | DONE | claude-dev-916-a | T-910, T-911 | ANIM · Correzione animazioni&#58; Burpee, Bruco, Gatto e mucca |
| M9 · T-917 | [#50](https://github.com/elkouaitianas/training/issues/50) | DONE | claude-dev-917-a | T-907 | UI · Rilievi dell'audit sull'interfaccia |
| M9 · T-918 | [#48](https://github.com/elkouaitianas/training/issues/48) | DONE | claude-pm | T-905, T-907 | UI · Descrizione, muscoli e attrezzatura nei dettagli |
| M9 · T-919 | [#54](https://github.com/elkouaitianas/training/issues/54) | DONE | claude-dev-919-a | T-913 | DOM · Ripetizioni delle varianti a parità di durata |
| M9 · T-920 | [#58](https://github.com/elkouaitianas/training/issues/58) | DONE | claude-dev-920-a | T-802 | UI · Il numero delle ripetizioni scende |
| M9 · T-921 | [#60](https://github.com/elkouaitianas/training/issues/60) | DONE | claude-dev-921-a | T-920 | DOM · Sentire il ritmo delle ripetizioni |
| M9 · T-922 | [#62](https://github.com/elkouaitianas/training/issues/62) | DONE | claude-dev-922-a | T-921 | DEV-UI · Durata giusta nello storico |
| M9 · T-923 | [#64](https://github.com/elkouaitianas/training/issues/64) | DONE | claude-dev-923-a | T-922 | DEV-CORE · Via i suoni del ritmo, resta la voce |
| M9 · T-924 | [#66](https://github.com/elkouaitianas/training/issues/66) | DONE | claude-dev-t924 | T-923 | DEV-UI · Cartolina con i consigli all'inizio dell'allenamento |
| M9 · T-925 | [#68](https://github.com/elkouaitianas/training/issues/68) | DONE | claude-dev-t925 | T-924 | DEV-UI · Pagina di prova Coach&#58; conta le ripetizioni con la fotocamera |
| M9 · T-926 | [#70](https://github.com/elkouaitianas/training/issues/70) | DONE | claude-dev-t926 | T-925 | DEV-UI · Coach&#58; flessioni di fronte, GPU e motivi degli scarti |
| M9 · T-927 | [#72](https://github.com/elkouaitianas/training/issues/72) | DONE | claude-dev-t927 | T-926 | DEV-UI · Coach&#58; telefono fermo, senza scegliere la vista |
| M9 · T-928 | [#74](https://github.com/elkouaitianas/training/issues/74) | DONE | claude-dev-t928 | T-927 | DEV-UI · Coach&#58; correzioni dai dati veri |
| M9 · T-929 | [#76](https://github.com/elkouaitianas/training/issues/76) | DONE | claude-dev-t929 | T-928 | DEV-UI · Coach&#58; sagoma, partenza quando sei pronto, ponte più sicuro |
| M9 · T-930 | [#77](https://github.com/elkouaitianas/training/issues/77) | DONE | claude-dev-t930 | T-912 | DEV-UI · Allenamento Cinque giri |
| M9 · T-931 | [#78](https://github.com/elkouaitianas/training/issues/78) | DONE | claude-dev-t931 | T-202 | DEV-CORE · Motore&#58; serie contate dal Coach |
| M9 · T-932 | [#79](https://github.com/elkouaitianas/training/issues/79) | DONE | claude-dev-t932 | T-925 | DEV-CORE · Modello del Coach&#58; scaricamento e uso senza rete |
| M9 · T-933 | [#81](https://github.com/elkouaitianas/training/issues/81) | DONE | claude-dev-t933 | T-801 | DEV-UI · Nuova versione&#58; Aggiorna nella Home |
| M9 · T-934 | [#83](https://github.com/elkouaitianas/training/issues/83) | DONE | claude-dev-t934 | T-929, T-932 | DEV-CORE · Coach&#58; conteggio in un modulo unico |
| M9 · T-935 | [#85](https://github.com/elkouaitianas/training/issues/85) | DONE | claude-dev-t935 | T-931, T-932, T-934 | DEV-UI · Coach nell'app&#58; schermate e voce |
| M9 · T-936 | [#86](https://github.com/elkouaitianas/training/issues/86) | DONE | claude-dev-t936 | T-935 | DEV-UI · Coach&#58; tocco in attesa e prova della velocità |
| M9 · T-937 | [#88](https://github.com/elkouaitianas/training/issues/88) | DONE | claude-dev-t937 | T-933, T-935 | DEV-UI · Durata uguale ovunque e riga Nuova versione |
| M9 · T-938 | [#89](https://github.com/elkouaitianas/training/issues/89) | DONE | codex-dev-938-a | T-503 | DEV-UI · Bozza delle statistiche (solo prototipo) |
| M9 · T-939 | [#91](https://github.com/elkouaitianas/training/issues/91) | DONE | claude-dev-t939 | — | DEV-UI · Proposta che varia e bordo del blu |
| M9 · T-940 | [#92](https://github.com/elkouaitianas/training/issues/92) | DONE | claude-dev-t940 | — | DEV-UI · Finale che premia e avvii brevi |
| M9 · T-941 | [#94](https://github.com/elkouaitianas/training/issues/94) | DONE | claude-dev-t941 | T-940 | DEV-UI · Storico con settimana e calendario |
| M9 · T-942 | [#93](https://github.com/elkouaitianas/training/issues/93) | DONE | claude-dev-t942 | — | DEV-UI · Vedi esercizi&#58; elenco subito visibile |
| M9 · T-943 | [#95](https://github.com/elkouaitianas/training/issues/95) | DONE | claude-dev-t943 | T-940 | DEV-UI · Preparati con quantita e conto dopo Riprendi |

## Consegne

| Task | Prese in carico | Sviluppatore | Revisore | Round | Respinte | Completato da | Integrato da | PR | Aggiornato (UTC) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T-001 | Claude | Claude | Claude | 4 | 0 | Claude | Claude | — | 2026-12-21 10:05 |
| T-002 | Claude | Claude | Claude | 1 | 0 | Claude | Claude | — | 2026-12-21 10:09 |
| T-101 | Claude | Claude | Claude | 4 | 0 | Claude | Claude | — | 2026-12-21 11:13 |
| T-102 | Claude | Claude | Claude | 2 | 0 | Claude | Claude | — | 2026-12-21 12:46 |
| T-103 | Claude | Claude | Claude | 5 | 0 | Claude | Claude | — | 2026-12-21 13:53 |
| T-104 | Claude → Codex → claude-dev-104-a | claude-dev-104-a | claude-review-104-b | 3 | 0 | claude-dev-104-a | claude-pm | — | 2026-12-21 18:39 |
| T-105 | Claude | Claude | Claude | 2 | 0 | Claude | Claude | — | 2026-12-21 12:59 |
| T-201 | Claude | Claude | Claude | 2 | 0 | Claude | Claude | — | 2026-12-21 12:48 |
| T-202 | claude-dev-202-a | claude-dev-202-a | claude-review-202-a | 1 | 0 | claude-dev-202-a | claude-pm | — | 2026-12-21 21:20 |
| T-203 | Claude | Claude | Claude | 2 | 0 | Claude | Claude | — | 2026-12-21 13:07 |
| T-301 | Claude | Claude | Claude | 2 | 0 | Claude | Claude | — | 2026-12-21 12:49 |
| T-302 | Claude | Claude | Claude | 2 | 0 | Claude | Claude | — | 2026-12-21 11:04 |
| T-401 | codex-dev-401-a | codex-dev-401-a | claude-review-401-b | 2 | 1 | codex-dev-401-a | claude-pm | — | 2026-12-21 21:03 |
| T-402 | claude-dev-402-a | claude-dev-402-a | claude-review-402-b | 2 | 1 | claude-dev-402-a | claude-pm | — | 2026-12-21 21:48 |
| T-403 | claude-dev-403-a | claude-dev-403-a | claude-review-403-b | 2 | 1 | claude-dev-403-a | claude-pm | — | 2026-12-21 22:25 |
| T-404 | claude-dev-404-a | claude-dev-404-a | claude-review-404-b | 2 | 1 | claude-dev-404-a | claude-pm | — | 2026-12-21 19:58 |
| T-405 | claude-dev-405-a | claude-dev-405-a | claude-review-405-b | 2 | 1 | claude-dev-405-a | claude-pm | — | 2026-12-22 00:25 |
| T-501 | claude-dev-501-a | claude-dev-501-a | claude-pm | 1 | 0 | claude-dev-501-a | claude-pm | — | 2026-12-21 22:46 |
| T-502 | claude-dev-502-a | claude-dev-502-a | claude-review-502-b | 2 | 1 | claude-dev-502-a | claude-pm | — | 2026-12-21 23:12 |
| T-503 | claude-dev-503-a | claude-dev-503-a | claude-review-503-b | 2 | 1 | claude-dev-503-a | claude-pm | — | 2026-12-21 23:44 |
| T-504 | claude-dev-504-a | claude-dev-504-a | claude-review-504-a | 1 | 0 | claude-dev-504-a | claude-pm | — | 2026-12-22 05:33 |
| T-505 | claude-dev-505-a | claude-dev-505-a | claude-review-505-a | 1 | 0 | claude-dev-505-a | claude-pm | — | 2026-12-22 05:51 |
| T-506 | claude-dev-506-a | claude-dev-506-a | claude-review-506-a | 1 | 0 | claude-dev-506-a | claude-pm | — | 2026-12-22 05:33 |
| T-601 | claude-dev-601-a | claude-dev-601-a | claude-review-601-a | 1 | 0 | claude-dev-601-a | claude-pm | — | 2026-12-21 19:12 |
| T-602 | claude-dev-602-a | claude-dev-602-a | claude-review-602-a | 1 | 0 | claude-dev-602-a | claude-pm | — | 2026-12-21 21:03 |
| T-701 | codex-content-701-a | codex-content-701-a | codex-review-701-b | 1 | 0 | codex-content-701-a | claude-pm | [#15](https://github.com/elkouaitianas/training/pull/15) | 2026-12-21 21:20 |
| T-702 | codex-dev-702-a → claude-dev-702-a | claude-dev-702-a | claude-review-702-b | 2 | 1 | claude-dev-702-a | claude-pm | — | 2026-12-21 22:58 |
| T-703 | claude-dev-703-a | claude-dev-703-a | claude-review-703-a | 1 | 0 | claude-dev-703-a | claude-pm | — | 2026-12-21 23:08 |
| T-801 | claude-dev-801-a | claude-dev-801-a | claude-review-801-b | 2 | 1 | claude-dev-801-a | claude-pm | — | 2026-12-22 07:44 |
| T-802 | claude-dev-802-a | claude-dev-802-a | claude-review-802-a | 2 | 1 | claude-dev-802-a | claude-pm | — | 2026-12-22 23:26 |
| T-901 | claude-dev-901-a | claude-dev-901-a | claude-review-901-a | 1 | 0 | claude-dev-901-a | claude-pm | — | 2026-12-22 10:48 |
| T-902 | claude-dev-902-a | claude-dev-902-a | claude-review-902-a | 1 | 0 | claude-dev-902-a | claude-pm | — | 2026-12-22 10:48 |
| T-903 | claude-dev-903-a | claude-dev-903-a | claude-review-903-a | 2 | 1 | claude-dev-903-a | claude-pm | — | 2026-12-22 13:04 |
| T-904 | claude-dev-904-a | claude-dev-904-a | claude-review-904-a | 1 | 0 | claude-dev-904-a | claude-pm | — | 2026-12-22 12:47 |
| T-905 | claude-dev-905-a | claude-dev-905-a | claude-review-905-a | 2 | 1 | claude-dev-905-a | claude-pm | — | 2026-12-22 14:36 |
| T-906 | claude-dev-906-a | claude-dev-906-a | claude-review-906-a | 1 | 0 | claude-dev-906-a | claude-pm | — | 2026-12-22 14:36 |
| T-907 | claude-dev-907-a | claude-dev-907-a | claude-review-907-a | 2 | 1 | claude-dev-907-a | claude-pm | — | 2026-12-22 15:54 |
| T-908 | claude-dev-908-a | claude-dev-908-a | claude-review-908-a | 1 | 0 | claude-dev-908-a | claude-pm | — | 2026-12-22 10:48 |
| T-909 | codex-dev-909-a | codex-dev-909-a | codex-review-909-b | 1 | 0 | codex-dev-909-a | claude-pm | [#46](https://github.com/elkouaitianas/training/pull/46) | 2026-12-22 16:29 |
| T-910 | codex-dev-910-a | codex-dev-910-a | codex-review-910-b | 1 | 0 | codex-dev-910-a | claude-pm | [#42](https://github.com/elkouaitianas/training/pull/42) | 2026-12-22 16:29 |
| T-911 | codex-dev-911-a | codex-dev-911-a | codex-review-911-b | 1 | 0 | codex-dev-911-a | claude-pm | [#43](https://github.com/elkouaitianas/training/pull/43) | 2026-12-22 16:30 |
| T-912 | claude-dev-912-a | claude-dev-912-a | claude-review-912-a | 2 | 1 | claude-dev-912-a | claude-pm | — | 2026-12-22 18:38 |
| T-913 | claude-dev-913-a | claude-dev-913-a | claude-review-913-a | 2 | 0 | claude-dev-913-a | claude-pm | — | 2026-12-22 20:03 |
| T-915 | claude-dev-915-a | claude-dev-915-a | claude-review-915-a | 1 | 0 | claude-dev-915-a | claude-pm | — | 2026-12-22 10:47 |
| T-916 | claude-dev-916-a | claude-dev-916-a | claude-review-916-a | 1 | 0 | claude-dev-916-a | claude-pm | — | 2026-12-22 17:47 |
| T-917 | claude-dev-917-a | claude-dev-917-a | claude-review-917-a | 1 | 0 | claude-dev-917-a | claude-pm | — | 2026-12-22 18:52 |
| T-918 | claude-pm | claude-pm | claude-review-918-a | 1 | 0 | claude-pm | claude-pm | — | 2026-12-22 16:11 |
| T-919 | claude-dev-919-a | claude-dev-919-a | claude-review-919-a | 1 | 0 | claude-dev-919-a | claude-pm | — | 2026-12-22 20:57 |
| T-920 | claude-dev-920-a | claude-dev-920-a | claude-review-920-a | 1 | 0 | claude-dev-920-a | claude-pm | — | 2026-12-23 00:07 |
| T-921 | claude-dev-921-a | claude-dev-921-a | claude-review-921-a | 3 | 2 | claude-dev-921-a | claude-pm | — | 2026-12-23 01:35 |
| T-922 | claude-dev-922-a | claude-dev-922-a | claude-review-922-a | 1 | 0 | claude-dev-922-a | claude-pm | — | 2026-12-23 02:50 |
| T-923 | claude-dev-923-a | claude-dev-923-a | claude-review-923-a | 1 | 0 | claude-dev-923-a | claude-pm | — | 2026-12-23 08:38 |
| T-924 | claude-dev-t924 | claude-dev-t924 | claude-review-924-b | 2 | 1 | claude-dev-t924 | claude-pm | — | 2026-12-23 13:14 |
| T-925 | claude-dev-t925 | claude-dev-t925 | claude-review-925-b | 2 | 1 | claude-dev-t925 | claude-pm | — | 2026-12-23 17:35 |
| T-926 | claude-dev-t926 | claude-dev-t926 | claude-review-926-b | 2 | 1 | claude-dev-t926 | claude-pm | — | 2026-12-23 21:18 |
| T-927 | claude-dev-t927 | claude-dev-t927 | claude-review-927-c | 3 | 2 | claude-dev-t927 | claude-pm | — | 2026-12-25 13:47 |
| T-928 | claude-dev-t928 | claude-dev-t928 | claude-rev-t928 | 2 | 1 | claude-dev-t928 | claude-pm | — | 2026-12-26 19:18 |
| T-929 | claude-dev-t929 | claude-dev-t929 | claude-rev-t929 | 3 | 2 | claude-dev-t929 | claude-pm | — | 2026-12-27 11:58 |
| T-930 | claude-dev-t930 | claude-dev-t930 | claude-rev-t930 | 2 | 1 | claude-dev-t930 | claude-pm | — | 2026-12-27 02:32 |
| T-931 | claude-dev-t931 | claude-dev-t931 | claude-rev-t931 | 2 | 1 | claude-dev-t931 | claude-pm | — | 2026-12-27 00:15 |
| T-932 | claude-dev-t932 | claude-dev-t932 | claude-rev-t932 | 1 | 0 | claude-dev-t932 | claude-pm | — | 2026-12-27 00:34 |
| T-933 | claude-dev-t933 | claude-dev-t933 | claude-rev-t933 | 1 | 0 | claude-dev-t933 | claude-pm | — | 2026-12-27 12:46 |
| T-934 | claude-dev-t934 | claude-dev-t934 | claude-rev-t934 | 1 | 0 | claude-dev-t934 | claude-pm | — | 2026-12-27 13:17 |
| T-935 | claude-dev-t935 | claude-dev-t935 | claude-rev-t935 | 2 | 1 | claude-dev-t935 | claude-pm | — | 2026-12-27 17:19 |
| T-936 | claude-dev-t936 | claude-dev-t936 | claude-rev-t936 | 1 | 0 | claude-dev-t936 | claude-pm | — | 2026-12-27 17:58 |
| T-937 | codex-dev-937-a → codex-dev-937-d → claude-dev-t937 | claude-dev-t937 | claude-rev-t937 | 3 | 2 | claude-dev-t937 | claude-pm | — | 2027-01-01 13:20 |
| T-938 | codex-dev-938-a | codex-dev-938-a | codex-review-938-b | 1 | 0 | codex-dev-938-a | claude-pm | — | 2026-12-30 19:56 |
| T-939 | claude-dev-t939 | claude-dev-t939 | claude-rev-t939 | 1 | 0 | claude-dev-t939 | claude-pm | — | 2027-01-01 18:41 |
| T-940 | claude-dev-t940 | claude-dev-t940 | claude-rev-t940 | 1 | 0 | claude-dev-t940 | claude-pm | — | 2027-01-01 18:33 |
| T-941 | claude-dev-t941 | claude-dev-t941 | claude-rev-t941 | 1 | 0 | claude-dev-t941 | claude-pm | — | 2027-01-01 19:24 |
| T-942 | claude-dev-t942 | claude-dev-t942 | claude-rev-t942 | 2 | 1 | claude-dev-t942 | claude-pm | — | 2027-01-01 18:49 |
| T-943 | claude-dev-t943 | claude-dev-t943 | claude-rev-t943 | 1 | 0 | claude-dev-t943 | claude-pm | — | 2027-01-01 19:22 |

## Passaggi di consegne

| Task | Branch | Checkpoint | Motivo |
| --- | --- | --- | --- |
| T-001 | claude/friendly-keller-nxpyzc | — | — |
| T-002 | claude/friendly-keller-nxpyzc | — | — |
| T-101 | claude/friendly-keller-nxpyzc | — | — |
| T-102 | claude/friendly-keller-nxpyzc | — | — |
| T-103 | claude/friendly-keller-nxpyzc | — | — |
| T-104 | claude/friendly-keller-nxpyzc | Revisione superata. Verificare PR &#35;3 prima di integrare. | — |
| T-105 | claude/friendly-keller-nxpyzc | — | — |
| T-201 | claude/friendly-keller-nxpyzc | — | — |
| T-202 | claude/t-202 | — | — |
| T-203 | claude/friendly-keller-nxpyzc | — | — |
| T-301 | claude/friendly-keller-nxpyzc | — | — |
| T-302 | claude/friendly-keller-nxpyzc | — | — |
| T-401 | codex/t-401 | Round 2 consegnato in PR &#35;11. Verifica delle correzioni e regressioni. | — |
| T-402 | claude/t-402 | — | — |
| T-403 | claude/t-403 | — | — |
| T-404 | claude/friendly-keller-nxpyzc | — | — |
| T-405 | claude/t-405 | — | — |
| T-501 | claude/t-501 | — | — |
| T-502 | claude/t-502 | — | — |
| T-503 | claude/t-503 | — | — |
| T-504 | claude/t-504 | — | — |
| T-505 | claude/t-505 | — | — |
| T-506 | claude/t-506 | — | — |
| T-601 | claude/friendly-keller-nxpyzc | — | — |
| T-602 | claude/t-602 | — | — |
| T-701 | codex/t-701-content-plan | — | — |
| T-702 | claude/t-702 | — | — |
| T-703 | claude/t-703 | — | — |
| T-801 | claude/t-801 | — | — |
| T-802 | claude/t-802 | Corrette le quattro richieste di r1; mutazioni uccise. Suite completa in corso. | — |
| T-901 | claude/t-901 | Commit f81667a sul branch locale; verifiche verdi; in attesa del PM | — |
| T-902 | claude/t-902 | Commit locale pronto e report scritto; in attesa di consegna dal PM | — |
| T-903 | claude/t-903 | Round 2 pronto per la revisione&#58; 552238f711ef04a842069f1cf5f2a71f0a24381c | — |
| T-904 | claude/t-904 | Commit 617142a pronto, controlli verdi. Attende revisione e consegna del PM. | — |
| T-905 | claude/t-905 | Round 2&#58; commit locale pronto, suite verde, nessun push | — |
| T-906 | claude/t-906 | Commit locale 0af843f, verifiche verdi, in attesa di consegna dal PM | — |
| T-907 | claude/t-907 | Correzione round 1 nel commit a7e5a01&#58; pannello modale 90/90 | — |
| T-908 | claude/t-908 | Commit locale 77451bd, controlli verdi; pronto per la consegna | — |
| T-909 | codex/t-909 | — | — |
| T-910 | codex/t-910 | — | — |
| T-911 | codex/t-911 | — | — |
| T-912 | claude/t-912 | Correzioni r1 nel commit locale 313c25375b0c755d443ed7b05a7d876633d3f89d, pronto per la consegna | — |
| T-913 | claude/t-913 | Ritocchi r1 pronti&#58; 5501acb, controlli verdi | — |
| T-915 | claude/t-915 | Codice e unit verdi; E2E in corso | — |
| T-916 | claude/t-916 | Commit locale pronto ab95fe2&#58; suite, build ed E2E verdi; in attesa di revisione | — |
| T-917 | claude/t-917 | E2E completo in corso; restano report e commit | — |
| T-918 | claude/t-918 | — | — |
| T-919 | claude/t-919 | Bloccato&#58; serve ammettere PreStart/params.test.ts (2 test della regola vecchia). Correzione in docs/reports/T-919.md | — |
| T-920 | claude/t-920 | Branch di sviluppo unito; controlli statici, unitari e mutazioni verdi; in corso suite E2E completa | — |
| T-921 | claude/t-921 | Correzione giro 1 pubblicata. Suite E2E completa in corso. | — |
| T-922 | claude/t-922 | Bloccato&#58; serve tests/e2e/pause.spec.ts (non ammesso). E2E 579 passati, 3 falliti. Revisione non richiesta. | — |
| T-923 | claude/t-923 | Codice e test aggiornati, unitari ed E2E mirati verdi; restano suite completa, mutazioni, report | — |
| T-924 | claude/t-924 | Correzioni r1 fatte. In corso le E2E. | — |
| T-925 | claude/t-925 | Pagina, unit e E2E nuovi pronti; suite completa in corso. | — |
| T-926 | claude/t-926 | Correzioni B1 e B2 della revisione r1 in corso. | — |
| T-927 | claude/t-927 | R3&#58; punti 3-5 fatti, mutanti uccisi; ora controlli finali e report. | — |
| T-928 | claude/t-928 | — | — |
| T-929 | claude/t-929 | Round 3&#58; correzioni e prove fatte; report, merge e controlli. | — |
| T-930 | claude/t-930 | E2E verdi (666). Commit e consegna in corso. | — |
| T-931 | claude/t-931 | — | — |
| T-932 | claude/t-932 | Modulo, unita, mutazioni e copertura verdi. Restano E2E finali, report e consegna. | — |
| T-933 | claude/t-933 | Suite E2E completa in corso. | — |
| T-934 | claude/t-934 | Spostamento fatto, confronto prima/dopo a zero differenze; controlli completi in corso. | — |
| T-935 | claude/t-935 | Difetti 1-9 corretti con prove. In corso tutti i controlli e l'E2E completa. | — |
| T-936 | claude/t-936 | Punti 1-3 fatti con prove unitaria ed E2E. In corso i controlli. | — |
| T-937 | claude/t-937 | Durata e annuncio pronti; resta la posizione della riga | — |
| T-938 | codex/t-938 | — | — |
| T-939 | claude/t-939 | lint, typecheck, build, 2816 unita verdi; ultimo giro E2E | — |
| T-940 | claude/t-940 | — | — |
| T-941 | claude/t-941 | — | — |
| T-942 | claude/t-942 | E2E collegati&#58; ultimo giro, poi commit e revisione. | — |
| T-943 | claude/t-943 | Unità 2844 verdi, mutazioni fatte. Ultimo giro E2E. | — |

## Attività per agente

| Agente | In carico | Sviluppatore | Revisore | Completati | Integrati |
| --- | --- | --- | --- | --- | --- |
| Claude | 0 | 10 | 10 | 10 | 10 |
| claude-dev-104-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-202-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-402-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-403-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-404-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-405-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-501-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-502-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-503-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-504-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-505-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-506-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-601-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-602-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-702-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-703-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-801-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-802-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-901-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-902-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-903-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-904-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-905-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-906-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-907-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-908-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-912-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-913-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-915-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-916-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-917-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-919-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-920-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-921-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-922-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-923-a | 0 | 1 | 0 | 1 | 0 |
| claude-dev-t924 | 0 | 1 | 0 | 1 | 0 |
| claude-dev-t925 | 0 | 1 | 0 | 1 | 0 |
| claude-dev-t926 | 0 | 1 | 0 | 1 | 0 |
| claude-dev-t927 | 0 | 1 | 0 | 1 | 0 |
| claude-dev-t928 | 0 | 1 | 0 | 1 | 0 |
| claude-dev-t929 | 0 | 1 | 0 | 1 | 0 |
| claude-dev-t930 | 0 | 1 | 0 | 1 | 0 |
| claude-dev-t931 | 0 | 1 | 0 | 1 | 0 |
| claude-dev-t932 | 0 | 1 | 0 | 1 | 0 |
| claude-dev-t933 | 0 | 1 | 0 | 1 | 0 |
| claude-dev-t934 | 0 | 1 | 0 | 1 | 0 |
| claude-dev-t935 | 0 | 1 | 0 | 1 | 0 |
| claude-dev-t936 | 0 | 1 | 0 | 1 | 0 |
| claude-dev-t937 | 0 | 1 | 0 | 1 | 0 |
| claude-dev-t939 | 0 | 1 | 0 | 1 | 0 |
| claude-dev-t940 | 0 | 1 | 0 | 1 | 0 |
| claude-dev-t941 | 0 | 1 | 0 | 1 | 0 |
| claude-dev-t942 | 0 | 1 | 0 | 1 | 0 |
| claude-dev-t943 | 0 | 1 | 0 | 1 | 0 |
| claude-pm | 0 | 1 | 1 | 1 | 62 |
| claude-rev-t928 | 0 | 0 | 1 | 0 | 0 |
| claude-rev-t929 | 0 | 0 | 1 | 0 | 0 |
| claude-rev-t930 | 0 | 0 | 1 | 0 | 0 |
| claude-rev-t931 | 0 | 0 | 1 | 0 | 0 |
| claude-rev-t932 | 0 | 0 | 1 | 0 | 0 |
| claude-rev-t933 | 0 | 0 | 1 | 0 | 0 |
| claude-rev-t934 | 0 | 0 | 1 | 0 | 0 |
| claude-rev-t935 | 0 | 0 | 1 | 0 | 0 |
| claude-rev-t936 | 0 | 0 | 1 | 0 | 0 |
| claude-rev-t937 | 0 | 0 | 1 | 0 | 0 |
| claude-rev-t939 | 0 | 0 | 1 | 0 | 0 |
| claude-rev-t940 | 0 | 0 | 1 | 0 | 0 |
| claude-rev-t941 | 0 | 0 | 1 | 0 | 0 |
| claude-rev-t942 | 0 | 0 | 1 | 0 | 0 |
| claude-rev-t943 | 0 | 0 | 1 | 0 | 0 |
| claude-review-104-b | 0 | 0 | 1 | 0 | 0 |
| claude-review-202-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-401-b | 0 | 0 | 1 | 0 | 0 |
| claude-review-402-b | 0 | 0 | 1 | 0 | 0 |
| claude-review-403-b | 0 | 0 | 1 | 0 | 0 |
| claude-review-404-b | 0 | 0 | 1 | 0 | 0 |
| claude-review-405-b | 0 | 0 | 1 | 0 | 0 |
| claude-review-502-b | 0 | 0 | 1 | 0 | 0 |
| claude-review-503-b | 0 | 0 | 1 | 0 | 0 |
| claude-review-504-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-505-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-506-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-601-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-602-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-702-b | 0 | 0 | 1 | 0 | 0 |
| claude-review-703-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-801-b | 0 | 0 | 1 | 0 | 0 |
| claude-review-802-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-901-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-902-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-903-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-904-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-905-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-906-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-907-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-908-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-912-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-913-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-915-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-916-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-917-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-918-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-919-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-920-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-921-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-922-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-923-a | 0 | 0 | 1 | 0 | 0 |
| claude-review-924-b | 0 | 0 | 1 | 0 | 0 |
| claude-review-925-b | 0 | 0 | 1 | 0 | 0 |
| claude-review-926-b | 0 | 0 | 1 | 0 | 0 |
| claude-review-927-c | 0 | 0 | 1 | 0 | 0 |
| codex-content-701-a | 0 | 1 | 0 | 1 | 0 |
| codex-dev-401-a | 0 | 1 | 0 | 1 | 0 |
| codex-dev-909-a | 0 | 1 | 0 | 1 | 0 |
| codex-dev-910-a | 0 | 1 | 0 | 1 | 0 |
| codex-dev-911-a | 0 | 1 | 0 | 1 | 0 |
| codex-dev-938-a | 0 | 1 | 0 | 1 | 0 |
| codex-review-701-b | 0 | 0 | 1 | 0 | 0 |
| codex-review-909-b | 0 | 0 | 1 | 0 | 0 |
| codex-review-910-b | 0 | 0 | 1 | 0 | 0 |
| codex-review-911-b | 0 | 0 | 1 | 0 | 0 |
| codex-review-938-b | 0 | 0 | 1 | 0 | 0 |
