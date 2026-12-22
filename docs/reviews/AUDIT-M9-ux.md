# Home Workout · Audit UX di M9a

**Revisione 4a74cd1 · anteprima locale di produzione · Chromium 158**  
La partenza diretta funziona. Prima della prova su telefono correggerei l’accesso alla chiusura anticipata di una serie e allargherei la verifica della Home agli schermi bassi. Non ho trovato blocchi nel percorso tattile provato. Le priorità qui sotto sono proposte per ordinare gli interventi.

## P1 · Chi usa la tastiera non può concludere prima una serie

**Prova.** In un profilo vuoto, lasciare 20 minuti, scegliere Inizia e, dopo il primo secondo, Salta preparazione. Durante Bicicletta toccare il numero 20, quindi Pausa → Termina allenamento → Sì, termina. Il riepilogo conta **1 esercizio completato**. Ripetendo con Salta esercizio al posto del tocco, il risultato è **0**. Tab raggiunge solo Pausa e Salta esercizio. Anche nell’albero di accessibilità compaiono solo questi due pulsanti. Rimane possibile attendere il passaggio automatico.

**Intervento proposto.** Per le sole serie a ripetizioni, rendere il numero esistente azionabile con Invio e Spazio e assegnargli un nome come «20 ripetizioni, completa la serie». Conservare il tocco diffuso, con una sola attivazione, e i due comandi visibili previsti da REQ-RUN-08. Verificare che il riepilogo coincida fra tastiera e tocco e che il comando manchi nei segmenti a tempo. In `RunScreen.tsx` oggi il completamento è affidato al clic su `main`. È una proposta aggiuntiva rispetto a T-907, da concordare con chi cura il runner.

## P1 · La Home perde contenuto su schermi bassi

Misure in pixel CSS, a 20 minuti, senza zoom. L’altezza indica lo spazio riservato da `.home-stage`, non l’altezza anatomica della figura.

| Finestra | Categoria | Risultato osservato |
|---|---|---|
| 360 × 640 | Tutte | 59 px per la figura |
| 360 × 600 | Tutte | 29 px |
| 360 × 560 | Tutte | 0 px, la figura scompare |
| 320 × 568 | Tutte → Mobilità | Da 12 a 0 px quando il titolo va su due righe |
| 560 × 320 | Parte bassa | I pulsanti − e + occupano y=280…328. Solo 40 dei 48 px sono visibili |
| 640 × 360 | Parte bassa | I pulsanti terminano a y=348 e sono interamente visibili |

**Intervento proposto.** In `level-home.css` ridurre prima il numero dei minuti e gli spazi verticali per riservare spazio alla figura. Il contenitore oggi può ridursi a zero. In orizzontale estendere la verifica di T-907 anche a **320 px esatti** e ai testi su due righe. Misurare i bordi dei comandi e la loro raggiungibilità, oltre alle dimensioni CSS. Ripetere nei due temi prima di aggiungere il selettore di livello di T-913. Un eventuale scorrimento deve coesistere con il trascinamento dei minuti.

## P2 · Ingrandimento e ritorno del fuoco

- **Zoom.** A 360 × 640, allargando due dita simulate da Chromium intorno a y=280, la scala di `visualViewport` resta 1 sulla Home. Con lo stesso gesto in Vedi esercizi arriva a 5. La Home applica `touch-action: none`. Provare `pinch-zoom`, annullando il trascinamento all’arrivo del secondo dito. Verificare che l’ingrandimento non cambi minuti e non avvii la sessione. Confermare su dispositivo.
- **Pausa.** Con la tastiera, attivare Termina allenamento e poi Annulla. Il fuoco passa al corpo del documento e il Tab successivo raggiunge Riprendi. Ripristinare il fuoco su Termina allenamento. È un caso distinto dal ritorno a Importa backup di T-907.
- **Durata.** Con 20 minuti la Home propone Core avanzato da 19:52, quattro giri. L’elenco mostra lo stesso nome con 25 minuti. È coerente con l’adattamento previsto da REQ-SUG-01. Per evitare dubbi, valutare nei dettagli una breve indicazione «Giri adattati ai tuoi 20 minuti» solo quando cambia la proposta.

## Cosa resta a Claude

T-907 assegna già a Claude la protezione dal doppio tocco dopo il pannello, la riapertura durante la chiusura, i pulsanti tagliati a 640 × 300, il filtro fuori vista al ritorno e il fuoco dopo l’importazione. **Filtro riprodotto** a 360 × 640 con Tutti gli allenamenti → Mobilità → Allungamento completo → Indietro. Le due righe corrette rimangono in elenco ma la categoria attiva non è visibile. Non ho validato le modifiche successive a questa revisione. Pulizia e test di regressione sono già nella parte B. Varianti, livello e nuovi nomi appartengono a M9b.

## Copertura e prova sul telefono

Ho aperto Home, elenco, dettagli e impostazioni in chiaro e scuro a 320 × 568, 360 × 640, 390 × 780, 640 × 300, 640 × 360 e 1920 × 1080 con movimento ridotto. Ho controllato altre altezze sulla Home, l’albero di accessibilità, il fuoco e una sessione interrotta fino a Fine → Storico. L’interruzione è registrata con durata e stato coerenti. I due strati grafici della Home espongono una sola serie di controlli. Le schermate di `ux-prove.png` sono catture dell’app, ridimensionate per il confronto.

Le prove Playwright usano tocco emulato e profili locali di test. Non coprono una sessione completa a tempo reale, la fluidità, l’ascolto o la verifica assistiva su telefono. Per la prova M9a prima di M9b suggerisco di controllare nell’ordine seguente.

1. In browser e installata, ruotare il telefono con barre di navigazione visibili. Cambiare categoria, provare zoom, trascinamento e doppio tocco. Usare Indietro di Android nel pannello.
2. Con TalkBack o VoiceOver regolare i minuti, iniziare e concludere una serie. Verificare annunci unici, unità del numero e ritorno del fuoco.
3. A due metri osservare il bordo del colore su numero e nome nei due temi. Confrontare ripetizioni e secondi. Controllare suoni, voce, vibrazione, ripresa e uso offline in T-803. L’ascolto dei nuovi nomi resta in T-704 e T-914.

Le prove visive sono nel ramo `codex/audit-m9-prototipo` (commit `07a9780`).
