# App di allenamento belle senza essere complicate (ricerca, 1/1/2027)

Legenda: **[P]** pagina aperta e letta; **[R]** solo riassunto del motore di ricerca (da verificare prima di citarlo); **[D]** mia deduzione.
Non ripete palestra.md, casa.md, figure.md. Nessuna app provata né vista. Come ritengo accattivante la nostra: un segno solo (colore, numero, figura) usato anche nei momenti che oggi sono solo testo.

## Esempi: cosa funziona e perché
- **Gentler Streak** (Apple Design Award 2024, impatto sociale): linguaggio grafico "sottile e coerente", tono incoraggiante invece di promemoria insistenti [P A1]. Il team: "guidava ma non spingeva"; le statistiche senza spiegazione "sono solo numeri"; mascotte astratta che parla con frasi brevi [P A3]. Stati malato/infortunio/pausa [R].
- **Crouton** (ADA 2024, interazione; ricette, non fitness): tutto dove serve, si guarda il piano di lavoro e non lo schermo [P A1]. Stesso problema nostro: telefono a terra.
- **Train Fitness** (ADA 2025, finalista inclusività): registra senza toccare lo schermo; modalità per carrozzina e differenze agli arti [P A2].
- **CapWords** (ADA 2025, Delight and Fun; lingue): un'idea semplice, una sola animazione, un suono reale a ogni passaggio [P A2].
- **(Not Boring) Habits** (Apple "Behind the Design"): la soddisfazione è concentrata su un gesto, spuntare, con vibrazione, suono e 3D [R A4]. Lezione [D]: curare un solo momento, non ogni tocco. Il loro 3D non ci serve.
- **Any Distance** (ADA 2023, grafica): statistiche come oggetti visivi [R; già in palestra.md].
- **Duolingo** (ADA 2023, Delight and Fun): animazioni ai traguardi; i numeri sulla loro efficacia vengono da siti terzi, non verificabili [R]. Non li uso.
- **Google Play**: non ho trovato un vincitore fitness delle categorie principali 2025 [R]. Solo un premio regionale per orologi (Flo). I vincitori Apple 2026 non li ho verificati.

## Che cosa aiuta a tornare
- Conta il piacere **durante** l'esercizio più di quello dopo: la revisione Rhodes-Kates (24 studi) lega la risposta affettiva durante lo sforzo moderato all'attività futura, non quella dopo [R E1]. Quindi la festa finale da sola non basta [D].
- Finire in calando può lasciare un ricordo migliore (regola picco-fine): studi del gruppo Zenko, risultati misti altrove [R E2].
- Saltare una volta non compromette l'abitudine (Lally 2010, campione piccolo) [R E3].
- Serie interrotte mostrate in evidenza: meno impegno successivo, di più se ci si sente in colpa, meno se si può riparare (Silverman-Barasch 2023, sette studi, serie brevi) [R E4].
- Obiettivi con margine (giorni "di scorta") aiutano a continuare dopo uno sbaglio (Sharif-Shu); una piccola replica non l'ha confermato [R E5].
- Nuova settimana o mese = spinta a ricominciare (Dai et al. 2014, visite in palestra) [R E6].
- Musica: effetti positivi ma in genere piccoli (139 studi) [R E7].

## Che cosa stanca o fa sentire in colpa
- Vergogna, irritazione per le notifiche, delusione per obiettivi dell'algoritmo: analisi di post su Twitter, soprattutto app di calorie; non dimostra cause [R E8].
- Troppa vibrazione infastidisce e porta a spegnerla; usare effetti brevi, coerenti, sincronizzati con suono e immagine [P B1].
- L'animazione dà piacere "di superficie" e non ripara un percorso confuso: prima l'usabilità (NN/g) [R B2].
- Non ho trovato studi su coriandoli, animazioni finali lunghe, stati vuoti o tono delle frasi in app fitness.

## 10 idee, in ordine di rapporto effetto/costo [tutte D]
Costo: B = mezza giornata, M = 1-2 giorni. Senza rete né nuove librerie (SVG, CSS, Web Audio già presenti).

| # | Idea | Effetto | Costo | Appoggio |
|---|---|---|---|---|
| 1 | **Finale "pieno"**: il blu arriva in cima, la figura si raddrizza e respira, numero enorme = minuti fatti, zone lavorate in giallo. Circa 1 secondo, Fine subito toccabile, fermo con movimento ridotto | alto | B-M | CapWords, Not Boring, B2 |
| 2 | **Una frase vera** sotto il numero: "Prima volta con Gambe e glutei" / "Seconda questa settimana" / "2 ripetizioni più dell'ultima volta". Solo confronti con sé stessi, mai in negativo; se non c'è niente da dire, niente | alto | B | A3, E4 |
| 3 | **Settimana senza serie**: sette segni nello storico e nel finale, si riempiono di giallo; lunedì riparte pulita, i giorni vuoti restano neutri | alto | B | E3, E4, E6 |
| 4 | **"Com'è andata?"** Leggera / Giusta / Dura, facoltativa; la volta dopo lo dice: "Un giro in meno, l'ultima era dura". Con il Coach, una sola domanda per schermata | alto | M | casa.md, E1 |
| 5 | **Ultimo minuto in calando**: chiudere con un movimento facile o respiro guidato dalla figura, annunciato ("Ultimo, piano") | medio-alto | B-M | E1, E2 |
| 6 | **Bentornato**: dopo una pausa lunga propone 10 minuti, "Ripartiamo da 10?", senza contare i giorni persi | medio-alto | B | E4, E5 |
| 7 | **Un solo momento suono+vibrazione+immagine**: l'accordo finale già esistente suona quando il colore arriva in cima, con una vibrazione breve. Nient'altro di nuovo; rispetta le impostazioni | medio | B | B1 |
| 8 | **Home più leggera**: "o trascina il colore" sparisce dopo il primo uso; "19:46" accanto a "20" diventa "4 esercizi, 4 giri"; l'avviso "Nuova versione" non deve spingere "Ho" (succede nella schermata r933) | medio | B | B2 |
| 9 | **Storico vuoto invitante**: figura ferma sulla linea, "Qui va il primo." e pulsante "Inizia 10 minuti". Oggi c'è solo testo | medio-basso | B | A3 |
| 10 | **"Solo per oggi"**: un unico interruttore per volta accanto al livello (senza salti / silenzioso); non cambia le preferenze | medio | M | casa.md |

Tono [D]: frasi brevi, in seconda persona o neutre, con un fatto ("20 minuti fatti"), senza esclamazioni ripetute né "Bravissimo!" automatico. Anche "Allenamento interrotto" può dire "Fatti 7 minuti.".
Icone e illustrazioni [D]: l'unica illustrazione è la figura; poche icone dello stesso tratto, con parola se ambigue (orologio e cursori in alto).
Personalizzazione [D]: minuti, livello, voce bastano. Dalla risposta all'idea 4 l'app si adatta senza questionari.
Da provare prima: 1+2+7 sono lo stesso schermo e si possono fare insieme.

## Da evitare
- Contatore di giorni consecutivi, fiammella, "hai perso la serie", vite (E4).
- Notifiche di rimprovero; obiettivi calcolati dall'app e mostrati come mancati (E8).
- Coriandoli, medaglie, punti, livelli da gioco, classifiche: rompono "essenziale e precisa" [D].
- Animazioni finali lunghe o che bloccano il tasto; vibrazione a ogni tocco (B1, B2).
- Calorie stimate e peso: senza sensori sarebbero inventate e possono generare vergogna [D, E8].
- Mascotte con faccia ed emozioni (triste se salti) [D]. Mosse finali faticose "a sorpresa" (E1, E2).
- Musica inclusa: effetto piccolo (E7), file pesanti, copre la voce e la musica dell'utente [D].

## Limiti e fonti
Bloccati dalla rete: www.apple.com, www.ucl.ac.uk, blog.duolingo.com (per leggerli vanno aggiunti ai domini consentiti).
- A1 https://developer.apple.com/design/awards/2024/
- A2 https://developer.apple.com/design/awards/2025/
- A3 https://developer.apple.com/news/?id=3m0ht22s
- A4 https://developer.apple.com/news/?id=9ab1g4r3
- B1 https://developer.android.com/develop/ui/views/haptics/haptics-principles
- B2 https://www.nngroup.com/articles/theory-user-delight/
- E1 https://link.springer.com/10.1007/s12160-015-9704-5
- E2 https://raider.pressbooks.pub/essentialsofexercisepsychology/?p=542
- E3 https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit
- E4 https://udspace.udel.edu/items/42ce576b-8e1f-429a-8541-e29e48dbcfbb
- E5 https://anderson-review.ucla.edu/emergency-reserves/
- E6 https://faculty.wharton.upenn.edu/wp-content/uploads/2014/06/Dai_Fresh_Start_2014_Mgmt_Sci.pdf
- E7 https://research.usq.edu.au/item/q57x6/effects-of-music-in-exercise-and-sport-a-meta-analytic-review
- E8 https://www.ucl.ac.uk/news/2025/oct/emotional-strain-fitness-and-calorie-counting-apps-revealed
