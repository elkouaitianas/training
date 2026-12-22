# Revisione M9a (PR 47), round 1 – Esito: FAIL

Commit: `a5e0dc5008c461a97b182e10e0a4b568e95aad0b` verso `main` `78b6d83`. Revisore: `claude-review-m9a`. Data: 2026-12-22.

| Criterio | Verifica eseguita | Esito | Note |
|---|---|---|---|
| CI | `check-runs` sul commit | PASS | `verifica`: success. Suite non rieseguita qui |
| Percorsi completi | Script su build della PR: 30 passi (Home, conto, pausa, fine, dettagli con modifica, elenco, Storico, Impostazioni, pannello, Indietro) a 360×640 e 640×360, due temi | PASS | Nessun errore in console, nessun testo o pulsante oltre i bordi laterali. Indietro torna sempre alla schermata attesa |
| Stile uniforme | Schermate dei percorsi guardate a occhio; ricerca di token, carattere e componenti vecchi | PASS | Nessun residuo |
| Aggiornamento da `main` | Stesso profilo e stessa origine: `main` installato, dati creati, build sostituita dalla PR | PASS | Durante la sessione la versione nuova resta in attesa, anche dopo un ricaricamento. Al riavvio parte la nuova, senza errori. Font e icone vecchi fuori dalla cache. Offline funziona |
| Dati e backup | IndexedDB letto prima e dopo; backup esportato da `main` e importato nella PR | PASS | Versione del database, impostazioni e storico uguali. `src/storage` non cambia |
| Requisiti v1.3 e decisioni | Confronto di schermate e codice con D-064…D-073 | **FAIL** | Correzione 1 |
| Qualità del diff | `package.json`, contenuto di `dist`, classi CSS, dati personali, identificativi di modello, licenza del font | PASS | Nessuna dipendenza nuova. Licenza OFL inclusa. Gli identificativi di modello sono solo nei trailer dei commit |
| Test rispetto a `main` | Conteggio per requisito, test tolti, `skip` | PASS con riserva | Più test di prima. Il test dei sette campi è sparito senza un sostituto nei dettagli (correzione 1) |

## Correzioni richieste
1. **Descrizione, muscoli e attrezzatura non si vedono più in nessuna schermata.** In `main` erano nelle schede della Home (REQ-HOME-04, sette campi). D-067 e REQ-HOME-04 v1.3 dicono che "il resto sta nei dettagli", ma `PreStartScreen.tsx` non li mostra. Prova: aperti tutti i 12 allenamenti e tutti gli esercizi, "con tappetino" e i nomi dei muscoli cercati non compaiono mai; in `main` compaiono. Nessuna decisione li toglie. Neppure il prototipo li mostra: il contrasto è tra prototipo e requisito.
   Due soluzioni: (a) mostrarli nei dettagli, con un test REQ-HOME-04 / REQ-PRE-01; (b) una decisione dell'utente, registrata, che li toglie, con REQ-HOME-04 aggiornato.
   In entrambi i casi correggere la frase "Funzioni e dati invariati" nella descrizione della PR.

## Regressioni trovate
- Quella della correzione 1.

## Osservazioni (non bloccanti)
- Livello dell'allenamento: visibile solo per esercizio. Già tracciato come parziale (REQ-PRE-01, T-913).
- `docs/REQUIREMENTS_TRACEABILITY.md`: REQ-HOME-04 risulta APPROVATO in v1.3; va rivisto con la correzione 1. REQ-UI-02 cita ancora le bozze D-062.
- `home.css` contiene solo il testo per lettori di schermo: si può unire a un altro foglio.
- Dopo Indietro dal pannello della categoria, "Avanti" del browser lo riapre. Coerente con la cronologia.

## Limiti
- Non provati: telefono reale, cambio dell'icona installata, audio, fluidità.
- La fine dell'allenamento è stata raggiunta con Salta, non aspettando i tempi reali.

## Differenze rispetto al report dello sviluppatore
- `docs/reports/T-907.md` indica `ListScreen.test.tsx` e `HomeScreen.test.tsx` come copertura di REQ-HOME-04: coprono figura, nome e durata, non la parte "il resto sta nei dettagli".

## Aggiornamento dopo T-918
Blocco 1 **chiuso** nel commit `f44c98e` (`docs/reviews/T-918-r1.md`, PASS). Milestone M9a: **PASS**, a condizione che T-918 sia unito alla PR 47 e che la CI sia verde sul nuovo commit. La descrizione della PR non contiene più "Funzioni e dati invariati".
