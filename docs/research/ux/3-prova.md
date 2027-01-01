# Prova d'uso dell'app, schermata per schermata

Versione provata: commit `d9e9b76`, build di produzione, Chromium con Playwright. Misure: 412x915 e 360x640, tema chiaro e scuro.
L'allenamento intero è stato fatto con l'orologio accelerato. Non ho provato voce, suoni e vibrazione all'ascolto, né un telefono vero.
Immagini in `shots/`. Prefissi: nessuno = 412 chiaro, `d412-` = 412 scuro, `s360-` = 360 scuro, `l360-` = 360 chiaro. Riassunto: `foglio.png`.
È una valutazione di un esperto, non una prova con utenti. I costi sono stime.

## Giudizio in breve

L'app si capisce: una frase, un numero, un pulsante giallo. Si parte con **un tocco**.
I punti deboli sono tre: le proposte si ripetono, il traguardo finale è freddo, i dettagli mostrano i comandi prima degli esercizi.

## Percorsi e tocchi

| Compito | Tocchi | Esito |
|---|---|---|
| Prima apertura e partenza | 1 | Chiaro. Nessuna introduzione, ed è un bene |
| Cambiare minuti | 1 ogni 5 minuti, o un trascinamento | Chiaro. Il trascinamento funziona bene |
| Cambiare categoria | 2 | Si trova solo se si capisce che la parola sottolineata si tocca |
| Cambiare livello | 2 | Chiaro |
| Cambiare le volte di un esercizio | 3, più scorrimento a 360x640 | Comandi chiari, pagina lunga |
| Pausa e ripresa | 2 | Chiaro |
| Ritrovare l'allenamento | 2 dalla fine (Fine, Storico) | Chiaro. Manca un passaggio diretto |
| Spegnere la voce | 2 | Chiaro |
| Esportare il backup | 2, più scorrimento | Nessuna conferma nell'app |
| Scegliere dall'elenco e partire | 3, più scorrimento | Chiaro, ma i minuti scelti nella Home non contano |
| Accendere il Coach | 2 per trovarlo, 1 per accenderlo, solo a livello intermedio | Da principiante non compare e niente lo dice |

## Osservazioni

### Gravità alta

1. **La Home propone sempre lo stesso allenamento.** `01-home`, `32-dopo-fine`
   - A parità di minuti, categoria e livello la proposta non cambia mai. Da principiante, con "allenarmi", i cinque valori di minuti danno solo 4 allenamenti su 13.
   - Dopo la fine, la Home ripropone l'allenamento appena concluso.
   - Correzione: tra quelli entro ± 2 minuti scegliere quello fatto meno di recente. Costo medio. **Cambia REQ-SUG-01** (oggi "il più vicino").
2. **Con molti minuti la proposta è monotona.** `07b-dettagli-30`
   - 30 minuti da principiante: "Corpo intero rapido", **11 giri** degli stessi 5 esercizi. 25 minuti: "Cardio rapido", 9 giri. Il nome "rapido" e la descrizione "Un circuito breve" contraddicono i 30 minuti.
   - Correzione: limite di circa 6 giri quando esiste un'alternativa entro la tolleranza. Costo medio. **Cambia REQ-SUG-01** (D-026, D-064).
   - In alcune categorie l'alternativa manca: servono allenamenti lunghi nuovi. Costo grande. **Cambia REQ-EX-04**.
3. **La fine non premia.** `31-riepilogo`, `31b-riepilogo-interrotto`, `33-storico-uno`
   - Dopo 10 minuti di fatica: titolo, durata, due righe, e mezzo schermo vuoto. Spariscono la figura e il movimento. Il nome dell'allenamento non c'è.
   - "Completato" e "interrotto" hanno lo stesso aspetto.
   - Correzione: figura in posa di vittoria, colore che si riempie una volta, nome dell'allenamento e "3° allenamento della settimana". Costo medio. REQ-RUN-15 resta. Il conteggio settimanale **anticipa LATER-02**.
4. **Dettagli: prima i comandi, poi gli esercizi.** `07-dettagli`, `s360-07-dettagli`
   - "Vedi esercizi" mostra prima livello, descrizione e tre righe − / +. A 412x915 il primo esercizio inizia a 407 punti dall'alto; a 360x640 se ne vede uno intero.
   - Correzione: subito l'elenco, e giri e riposi in una riga chiusa "Giri e riposi". Costo medio. REQ-PRE-01 e REQ-PRE-03 restano validi.

### Gravità media

5. **Nella Home il colore taglia la frase a 20 minuti, cioè alla prima apertura.** `01-home`, `d412-01-home`
   - A 412x915 il bordo passa sulla parte alta di "minuti per allenarmi": i puntini restano scuri sul chiaro, le lettere sono bianche sul blu. Sembra un difetto. A 360x640 taglia la base del 20, con un effetto voluto.
   - Correzione: spostare di circa 2 punti percentuali le altezze (`LOW` e `HIGH` in `HomeScreen.tsx`), così il bordo cade tra il numero e la frase. Costo piccolo, da provare su più altezze. D-068 non cambia.
6. **Ripetizioni o secondi? Durante l'esercizio non si sa.** `24-esercizio-meta`, `24b-esercizio-a-tempo`
   - "9" di Squat sono volte, "28" di Marcia sono secondi. L'aspetto è uguale e non c'è unità. Anche il tocco cambia effetto: chiude solo le serie a ripetizioni.
   - Correzione: "volte" o "secondi" in piccolo sotto il nome. Costo piccolo. **Cambia REQ-RUN-01** (D-014, solo l'essenziale).
7. **Tra due esercizi manca la quantità.** `28-dopo-salta`
   - Il conto iniziale e il riposo dicono "Dopo: Squat, 12 volte". La transizione dice solo "Preparati".
   - Correzione: "Preparati: 8 volte". Costo piccolo. Nessuna decisione cambia.
8. **Dopo "Riprendi" il tempo riparte subito.** `25-pausa`, `27b-ripresa-subito`
   - Chi ha il telefono a terra deve tornare in posizione mentre le ripetizioni scendono.
   - Correzione: 3 secondi di conto prima di riprendere. Costo medio. Precisa REQ-RUN-09, da approvare.
9. **Elenco: le figure non distinguono.** `11d-elenco-principiante`, `11b-elenco-fondo`
   - Su 13 righe, 4 hanno quasi lo stesso squat e 5 una persona in piedi. L'immagine è sempre il primo esercizio a metà movimento.
   - Correzione: una figura scelta a mano per ogni allenamento, con la zona che lavora accesa. Costo piccolo. REQ-HOME-04 resta valido.
10. **Elenco e Home danno durate diverse.** `01-home`, `11d-elenco-principiante`
    - "Gambe e glutei" è 19:46 nella Home e 11 minuti nell'elenco. Chi ha scelto 20 minuti e apre l'elenco perde la scelta.
    - Correzione minima: in testa all'elenco "Durate di base: puoi cambiare i giri". Costo piccolo. Adattare l'elenco ai minuti costa medio e **tocca REQ-HOME-03 e REQ-HOME-04**.
11. **I minuti si perdono alla riapertura.** Prova: scelti 25, ricaricata la pagina, tornati 20. Il livello invece resta.
    - Correzione: ricordare minuti e categoria. Costo piccolo. REQ-HOME-05 dice "all'inizio 20": da precisare come primo avvio.
12. **Un avvio per sbaglio entra nello Storico.** `33b-storico-interrotto`
    - Un allenamento terminato dopo 1 secondo diventa "Interrotto, 00:01". Nel nuovo Storico colorerebbe un giorno.
    - Correzione: non salvare sotto 1 minuto senza esercizi completati. Costo piccolo. **Cambia REQ-HIST-01** ("ogni workout avviato crea una voce").
13. **Coach: da principiante non c'è traccia.** `41-coach-spento`, `43-coach-pronto`
    - Con `?coach=1` e il livello iniziale non appare nulla in nessun allenamento. Compare solo a livello intermedio, in due allenamenti (scelta voluta, D-093).
    - Il testo finale cita gli affondi, che nel Circuito classico non ci sono. Dice "telefono in verticale e fermo", ma non dove e a che distanza.
    - Correzione: una riga "Il Coach funziona a livello intermedio", nomi degli esercizi presi dall'allenamento, un disegno del telefono a terra. Costo piccolo, medio per il disegno.
14. **Impostazioni: "Conto delle ripetizioni" è la parte più oscura.** `13b-impostazioni-fondo`
    - "Come prima" ha senso solo per chi usava la versione vecchia. Tre pulsanti e tre frasi occupano un terzo dello schermo.
    - Correzione: "Solo suoni" al posto di "Come prima", e tre righe con un segno di scelta. Costo piccolo. **Cambia un nome di D-081 e REQ-AUD-06**.

### Gravità bassa

15. **"Full Body" e "Corpo intero" insieme.** `03-categoria`, `11-elenco`. Usare "Corpo intero". Costo piccolo. **Cambia REQ-HOME-02** (D-018).
16. **"o trascina il colore" è sempre lì.** `01-home`. Serve una volta. Toglierlo dopo il primo trascinamento. Costo piccolo.
17. **"Ho" è quasi attaccato al pulsante del livello.** `01-home`. Circa 7 punti di distacco. Portarli a 16. Costo piccolo.
18. **Il pulsante "Inizia" cambia colore.** Giallo nella Home, blu notte o bianco nei dettagli: `01-home`, `07-dettagli`, `d412-07-dettagli`. Giallo ovunque, con contrasto da verificare sul chiaro. Costo piccolo.
19. **Esporta backup non conferma.** `13c-dopo-esporta`. L'importazione lo fa. Aggiungere "Backup salvato nei download". Costo piccolo.
20. **Storico vuoto senza invito.** `14-storico-vuoto`. Una frase su una pagina vuota. Aggiungere la figura e "Inizia". Costo piccolo.
21. **"Annulla" accanto a "V-up".** `13-impostazioni`. Non dice che si torna alla scelta del livello. Usare "Ripristina". Costo piccolo.
22. **Il livello ripetuto su ogni riga dei dettagli.** `07-dettagli`. "12 volte, principiante" ripete ciò che è già in alto. Mostrarlo solo se diverso. Costo piccolo.
23. **Avviso medico dentro "Come si fa", al punto 5.** `08b-esercizio-aperto`. Non è un passo e si perde. Staccarlo in una riga propria. Costo piccolo.
24. **A 360x640 la figura della Home è minuscola.** `s360-01-home`. Spazio preso dalla frase su due righe. Ridurre numero o margini. Costo medio. Riguarda pochi telefoni.

## Parole oscure

- Per un principiante: "Giri", "Core", "V-up raccolto", "Dead bug", "Barchetta (hollow hold)". I nomi in inglese sono ammessi da REQ-EX-05; l'animazione li spiega.
- Da cambiare: "Come prima", "Full Body", "Annulla" nelle scelte personali. "Volte" è ottimo: semplice e italiano.

## Che cosa è di troppo

- Home: il suggerimento sul trascinamento, dopo la prima volta.
- Dettagli: "Riposo tra esercizi, secondi: 0" sempre aperto; il livello su ogni riga; l'elenco finale dei muscoli.
- Esercizio, riposo, pausa: niente. Sono le schermate migliori.
- Impostazioni: il livello, già presente nella Home e nei dettagli. **REQ-SET-01 e REQ-LEV-01 lo chiedono**: tenerlo, ma più in basso.

## Il prototipo dello Storico

Immagini: `50-proto-storico`, `d-50-proto-storico`, `51-proto-Primo`, `51-proto-Nessun`. Fuori dai requisiti v1 (LATER-02), sviluppo non ancora approvato (D-099, D-100).

- **Coerente:** stessi colori, carattere, titolo e righe dell'app. La fascia blu con i numeri gialli è la cosa più viva tra le pagine secondarie e dà la ricompensa che oggi manca.
- **Da migliorare (media):** il calendario è grande e a inizio mese quasi vuoto. L'elenco inizia a circa due terzi dello schermo. Mostrare le ultime 4 o 5 settimane invece del mese. Costo piccolo nel prototipo.
- **Da decidere (media):** un allenamento interrotto vale come uno completato, sia nel totale sia nel giorno giallo. Proposta: giorno con solo il bordo.
- **Ambiguo (bassa):** "Tutti gli allenamenti" è anche il titolo dell'elenco da scegliere. Usare "Allenamenti fatti".
- **Dati finti (bassa):** "Corpo libero" non esiste nell'app.
- Il primo allenamento è già gratificante (`51-proto-Primo`). Lo Storico vuoto resta spoglio come oggi.

## Da tenere assolutamente

1. **La frase con il numero enorme e "Inizia" a un tocco.** Nessuna registrazione, nessuna domanda.
2. **Il colore che si svuota e si riempie, blu per il lavoro e arancio per il riposo.** Si capisce da lontano senza leggere.
3. **La figura con la zona che lavora accesa**, durante l'esercizio e nei dettagli.

Anche: respiro guidato nel riposo, pausa automatica con il tasto Indietro, conferma prima di terminare, tema scuro curato quanto il chiaro.

## Ordine consigliato

1. Subito, costi piccoli e nessuna decisione da cambiare: 5, 7, 9, 16, 17, 19, 22, 23.
2. Da approvare e poi fare, grande effetto: 1, 3 e lo Storico nuovo. Insieme danno varietà, traguardo e memoria.
3. Poi: 4, 6, 8, 11, 12.
