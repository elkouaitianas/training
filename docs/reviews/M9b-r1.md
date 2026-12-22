# Revisione M9b (PR 53), round 1 – Esito: PASS

Commit: `6836fb5e902ee7521eab69c4671dc994f0b0e94e` verso `main`. Revisore: `claude-review-m9b`. Data: 2026-12-22.
Condizione per l'unione: CI verde su questo commit. Al momento del verbale `verifica` era ancora in corso.

| Criterio | Verifica eseguita | Esito | Note |
|---|---|---|---|
| Aggiornamento da `main` | Stesso profilo e stessa origine: `main` installato, tema, voce e tre voci di storico creati, build sostituita durante un allenamento | PASS | La versione nuova resta in attesa durante l'allenamento e parte al riavvio. Storico e impostazioni identici in IndexedDB. Stessa versione del database: nessuna migrazione. Livello iniziale Principiante. Nessun errore |
| Offline dopo l'aggiornamento | Rete tolta: ricarica, storico, cambio di livello, variante, avvio | PASS | Al server arrivano solo le richieste di `sw.js` e del suo modulo |
| Backup | Backup di `main` importato nella PR; backup della PR esportato e reimportato | PASS | Vecchio: storico e impostazioni uguali, livello Principiante, nessuna scelta. Nuovo: livello, scelte, impostazioni e storico uguali |
| Storico con nomi vecchi | "Cardio HIIT", "Parte alta forza", "Core avanzato" | PASS | Leggibili |
| Percorsi completi | Cinque allenamenti di un giro fino al riepilogo, con orologio simulato: Avanzato (Burpee, Bruco), Avanzato con variante, Intermedio con variante, Principiante (Gatto e mucca) | PASS | Durata reale uguale alla prevista. Ripetizioni e tempo avanzano da soli |
| "Ho X minuti" | 10, 15, 20, 25, 30 minuti ai tre livelli, "Qualsiasi"; confronto Home e dettagli | PASS | Stesso nome e stessa durata. Scarto massimo 40 s |
| Indietro | Pannello in Home e nei dettagli, dettagli, elenco, conto, pausa, conferma, riepilogo, impostazioni; Avanti dopo la fine | PASS | Sempre la schermata attesa. Le voci di cronologia non crescono |
| Voce e conto iniziale | Testi passati a `speechSynthesis` nelle cinque sessioni | PASS | Ogni nome una sola volta, nella grafia parlata ("Bèrpi a passi", "Plènk inverso", "Bèrd dog"). Dopo una variante si sente solo il nome nuovo. Conto da 10 a 1 |
| Requisiti v1.3, confronto con `main` | Otto schermate affiancate, 360×640 chiaro e 640×360 scuro; lettura del diff | PASS | Nessuna funzione sparita. Nessuna funzione non richiesta. La × del pannello è già confermata dal PM |
| Qualità del diff | Dipendenze, file di build, dati personali, identificativi di modello | PASS | `package.json` invariato. Nessuna pagina di prova nuova (il file `fixtures` c'è anche in `main`). JS 404 → 443 kB (gzip 126 → 135), precache 748 → 789 KiB |
| Prestazioni, CPU 4× | Fotogrammi in Home, trascinamento, elenco, dettagli con Burpee e Gatto e mucca, sessione; tempo dei tocchi | PASS | 60 fps, massimo 17 ms, come `main`. Cambio di livello 3–4 ms, minuti ≤ 1 ms |
| Telefono reale, TalkBack, ascolto della voce | – | NON VERIFICABILE QUI | T-704, T-803, T-914 |

## Correzioni richieste
Nessuna.

## Regressioni trovate
Nessuna.

## Osservazioni (non bloccanti)
1. **"Più facile" può dare una serie molto più lunga** (`src/domain/levels/levels.ts`, `withVariant`). La quantità resta uguale se la misura è la stessa (regola 7 di T-908), ma i ritmi degli esercizi nuovi sono diversi. Esempi: Flessioni 12 (30 s) → Flessioni lente in discesa 12 (84 s), mentre la versione Principiante ne prevede 4; Ponte su una gamba 14 (42 s) → Camminata dei talloni 14 (112 s), contro le 4 previste altrove nel catalogo. In questi casi la scelta "più facile" può stancare di più. L'utente può ridurre le ripetizioni, ma solo per quella volta. La regola è approvata e REQ-LEV-02 è rispettato. Non risulta nei report e nei verbali dei task: il PM lo aggiunga ai limiti della PR e proponga all'utente un task, per esempio conservare la durata o usare la quantità prevista per quella variante.
2. `docs/CONTENT_PLAN.md:78` dice ancora che la scelta del livello "è prevista in T-913" e che l'app usa le versioni Principiante. Non è più vero.
3. `docs/TECHNICAL_ARCHITECTURE.md:271`: la riga `settings` non cita livello e scelte. `docs/REQUIREMENTS_TRACEABILITY.md:69`: REQ-DATA-02 non cita T-909, che lo estende a livello e scelte.
4. Testo della PR: non dice che chi aggiorna riparte da Principiante, quindi trova allenamenti in parte più facili di quelli attuali.

## Limiti
- Suite, typecheck e lint non rieseguiti: spettano alla CI.
- Fotogrammi misurati in Chromium senza schermo: indicano l'assenza di blocchi, non la fluidità su un telefono.
- Sessioni complete provate con un giro solo.

## Differenze rispetto ai report degli sviluppatori
Nessuna sui valori rimisurati. L'osservazione 1 non compare nei report letti (T-908, T-913).
