# Piano del Coach nell'app (26-12-2026)

Stato: comportamenti approvati (D-095, requisiti REQ-COA-01…06). C1-C5 fatti (T-929, T-931, T-932, T-934, T-935, T-936) e online, visibili solo con `?coach=1`. Prima prova sul telefono riuscita (28-12-2026). Mancano C6 (impostazioni, backup), il ponte e la prova finale C7. Decisioni: D-084…D-098. Bozza: `prototypes/coach-flow/`.

## Prima versione
- Interruttore "Coach" in Prima della partenza, spento all'inizio. Senza Coach l'app non cambia.
- Contati: squat, affondi, flessioni. Ponte dopo una prova superata. Tutto il resto a tempo, con scritta e voce "A tempo: non ti conto".
- Telefono in verticale e fermo per tutto l'allenamento.

## Una serie contata
1. **Posizione:** la voce dice esercizio e come mettersi. Specchio grande, guida piccola. Il lato mancante si accende.
2. **Via:** posa iniziale giusta e persona ferma, poi "tre, due, uno". Dopo 20 s senza vederla: a tempo.
3. **Serie:** numero (ripetizioni che restano), guida, sagoma piccola. Il colore mostra le ripetizioni che restano. La voce segue il conteggio, mai l'orologio.
4. **Uscita dall'inquadratura:** bordo acceso subito; dopo 1,5 s voce e specchio. Il conto resta fermo.
5. **Fine:** ripetizioni fatte, o un tocco. Dopo 8 s senza ripetizioni la voce dice quante ne mancano. Dopo 20 s la serie si chiude come incompleta.

## Requisiti cambiati (approvati con D-095)
| Requisito | Modifica, solo con Coach acceso |
|---|---|
| REQ-RUN-01, 08 | Un elemento in più: la sagoma |
| REQ-RUN-03 | La serie contata finisce con le ripetizioni, non col tempo |
| REQ-RUN-05, 07 | Fase "posizione" tra transizione ed esercizio contato |
| REQ-RUN-18 | Nelle serie contate il colore mostra le ripetizioni |
| REQ-AUD-06 | La voce dice tutte le ripetizioni contate |
| REQ-HIST-01 | La durata reale comprende attese e serie lente |
| REQ-DATA-01 | Scaricamento unico del modello (circa 20 MB) alla prima accensione, poi funziona senza rete. Nessuna immagine salvata o inviata |

Le durate mostrate prima della partenza diventano indicative ("circa").

## Ordine dei lavori
| Passo | Contenuto | Perché in questo ordine |
|---|---|---|
| C1 | Pagina di prova: sagoma vera e prova lunga (10-15 min) con calore, batteria e velocità | Se il telefono non regge o la sagoma trema, il resto cambia |
| C2 | Il conteggio passa in un modulo unico, usato da app e pagina di prova | Nessun codice doppio |
| C3 | Motore: serie senza durata fissa, attesa, passaggio a tempo, serie incompleta | Si prova senza fotocamera |
| C4 | Modello: scaricamento, uso senza rete, permesso negato, fotocamera persa | Requisito sui dati |
| C5 | Schermate e voce, come nella bozza | Usa C2-C4 |
| C6 | Interruttore, impostazioni, backup | Chiude il percorso |
| C7 | Prova finale sul telefono, poi online | Validazione |

## Rischi aperti
- Calore e batteria: prova di 15 minuti superata sull'S25 (27-12-2026). Da ripetere con le schermate dell'app.
- Un'altra persona nell'inquadratura può essere scambiata per l'utente.
- Affondi: anche i mezzi sono contati. Va detto nell'app o risolto prima.
- Flessioni sulle ginocchia (livello principiante): mai provate. Restano a tempo finché non sono provate.
- Dati di una sola persona e di un solo telefono.

## Correzioni dopo la quinta prova (26-12-2026)
Approvati con D-092: punto 1 (40 s), punto 6 e la nuova pagina di prova (T-929). Il resto del piano resta da approvare.

1. **Attesa:** 40 s al posto di 20 s, poi a tempo. Dopo due serie di fila a tempo il Coach si spegne per quell'allenamento.
2. **Via:** posa iniziale giusta e 1 s fermo. La vista si riconosce alla prima ripetizione, non prima.
3. **Ultima ripetizione:** se ne manca una e la persona è ferma da 5 s, la serie si chiude come completa. Alla fine l'app chiede se il conto era giusto.
4. **Ponte:** controllo in più per sdraiarsi e alzarsi. Entra dopo altre due serie da 10-15 in giorni diversi (ogni serie entro ±1, al massimo un errore in tutto) e 60 s di movimenti liberi con "Ponte" senza falsi.
5. **Sagoma:** riquadro largo a terra, braccia incerte nascoste, spenta a fine serie.
6. **Primo passo ridotto:** "Gambe e glutei" e "Circuito classico" (D-093, D-094), con squat, affondi e flessioni contati. Livello intermedio per primo, poi si allarga.
7. **C1 in due parti:** prova di 15 minuti subito, con la pagina attuale; poi sagoma e posizione pronta nella pagina di prova.
8. **Motore:** stato per le serie contate dentro il motore. Un orologio finto nel runner falserebbe lo storico.
9. **Modello:** circa 21 MB su disco. Non entra nel precache dell'app (limite di 2 MiB per file): cache propria alla prima accensione, con avanzamento e controllo.

## Da fare con le schermate (dalla revisione di T-931)
- Fotocamera guasta o persa: usare "rinuncia", non solo "persa". Altrimenti il Coach può restare acceso.
- Correggere `src/runner/runner.ts:147`: errore nascosto se l'ultima serie è passata a tempo. Aggiungere la prova di pausa e ripresa subito dopo la frase (`runner.ts:178`).
- Segnale al "pronto"; riepilogo che distingue le serie incomplete; tempo proprio per la figura a serie aperta.
- Ascoltare sul telefono "A tempo: non ti conto": il margine prima del numero è circa 0,5 s.

Dalla revisione di T-932:
- Dopo una messa online, un'app vecchia ancora aperta può leggere file nuovi e dare "danneggiato" fino al riavvio: dirlo con parole semplici o mettere la versione negli indirizzi.
- Manca una prova: la cache vecchia si cancella solo dopo il segno "pronto" (`store.ts:123`).
- `model()` è copiata da `tools/coach-lab`: unirla quando il conteggio passa nel modulo comune (C2).
