# Semplice e invitante: primo avvio e dopo un mese

**Metodo e limiti.** Solo WebSearch: le fonti sono lette in riassunti automatici, nessuna pagina aperta (nngroup.com, ncbi.nlm.nih.gov, play.google.com, apps.apple.com bloccati dalla rete della sessione). Nessuna app provata. Le recensioni sono aneddotiche, spesso da aggregatori e di date incerte. [F] = letto in un riassunto; [D] = mia deduzione. [C] = visto nel nostro codice.
**Tocchi fino al primo esercizio: non trovati per nessuna app.** Per la nostra: 1 tocco (Inizia) più 10 s di conto alla rovescia [C].

## App guardate
| App | Avvio, livello, partenza, fine | Lodi [F] | Critiche [F] | Fonte |
|---|---|---|---|---|
| Home Workout (Leap) | livelli; avvio rapido | dimostrazioni chiare, voce, principianti contenti | pubblicità (frequenza discordante), allenamenti a pagamento, basilare per esperti, bug | A1, A2 |
| Seven | obiettivo e livello; "cuori" | breve, costanza facile | parte senza spiegare le mosse; uscendo si perdono le serie; progressi azzerati; blocco dopo 1 settimana | A3, A4 |
| FitOn | questionario lungo, poi paywall morbido | gratis senza pubblicità, coinvolgente | molto a pagamento; non chiede infortuni | A5, A6 |
| Down Dog | scelta livello, focus, durata | personalizzazione, varietà, offline | prezzo, addebiti, design più affollato dopo un aggiornamento, voce robotica | A7, A8 |
| Nike Training Club | catalogo | gratis, senza pubblicità, facile | aggiornamento che ha tolto anteprima esercizi e salta; un po' disorientante al primo accesso | A9, A10 |
| Freeletics | questionario; voto di difficoltà a fine sessione | adatta, si escludono esercizi | troppo duro per principianti, adattamento lento; ginocchio dolente | A11, A12 |
| Sworkit | tipo e durata | video chiari, semplice | principiante poco accompagnato; non si prova senza pagare | A13 |
| 30 Day Fitness | quiz (13 passi), poi paywall | piano su misura | obbliga a pagare; in una variante (QuickFit) onboarding senza pulsante per proseguire | A14, A15 |
| 7 Minute Workout | paywall dopo onboarding | recensioni in prevalenza positive | nessun blocco trovato nelle recensioni | A16 |
| Gentler Streak | proposta del giorno | chi resta mesi loda calma e design | richiami sulla serie fastidiosi; voto di sforzo impreciso | A17 |

Schermata prima della partenza e schermata finale: **poco o nulla di verificabile** oltre a quanto sopra (voto di difficoltà in Freeletics; bug sul voto in Nike).

## Che cosa fanno le migliori
- [D] Partono presto, con poche scelte (tempo, livello), e non bloccano.
- [D] Mostrano come si fa l'esercizio prima di chiederlo.
- [D] Gratis senza pubblicità è di per sé una lode ricorrente (A5, A9).
- [F] Chi continua apprezza varietà e personalizzazione (A7) e assenza di colpevolizzazione (A17).

## Errori più criticati
1. [F] Paywall che impedisce anche di provare (A3, A13, A14).
2. [F] Difficoltà iniziale troppo alta, o che non scende quando lo si dice (A11).
3. [F] Mosse non spiegate; lavoro perso uscendo (A3).
4. [F] Aggiornamenti che tolgono funzioni o complicano (A9, A7).
5. [F] Serie azzerate e pubblicità (A3, A1, A17).

## Studi e linee guida
- [F] App di attività fisica: abbandono 54-75% in 3 studi; più forte subito dopo il download. Motivi: tecnici, esperienza scadente, obiettivi cambiati (B1).
- [F] Sondaggio mHealth: mancano funzioni 18,7%, non divertente 10%, non facile 8,6% (B2; da verificare sul testo).
- [F] Serie interrotta e mostrata: meno impegno dopo; peggio se ci si sente in colpa (B3).
- [F] Saltare un giorno non compromette l'abitudine; saltarne molti sì (B4).
- [F] NN/g: evitare le presentazioni a schede; le istruzioni, se servono, al primo incontro con la funzione (B5).
- [F] Bersagli tattili 48 dp (B6): già in REQ-NFR-05.
- Non trovati: studi sull'usabilità di app a corpo libero; prove sul numero di tocchi.

## 10 indicazioni (ordine: valore alto e costo basso prima)
| # | Cosa fare | Valore/costo | Fonte | Requisiti |
|---|---|---|---|---|
| 1 | Tenere com'è: niente onboarding, account, quiz, pubblicità, blocchi; un tocco per partire. Non aggiungere tour | alto / zero | B5, A3, A13, A14 | coerente con REQ-HOME-01 |
| 2 | Variare la proposta: oggi a parità di minuti è sempre lo stesso allenamento [C: `suggest` non guarda lo storico]. Ruotare tra quelli entro ±2 min, o un tasto "Un altro" | alto / basso | A7; [D] per "un mese" | **la rotazione cambia REQ-SUG-01** ("il più vicino") |
| 3 | Solo al primo allenamento: riga discreta in Home, "Prima volta? Guarda Vedi esercizi", che poi sparisce | alto / basso | A3, B5 | compatibile con REQ-HOME-01 (nessuna schermata) |
| 4 | Più tempo per prepararsi nei primi allenamenti (es. transizione 10 s invece di 5), con figura e nome | alto / basso | A3; casa.md (Bodyweight Fitness) | **cambia il default di REQ-WK-04** |
| 5 | A fine sessione, un tocco facoltativo "Facile / Giusto / Duro"; se "Duro", proporre (mai imporre) il livello più facile o "più facile" | alto / medio | A11, A12 | **adattare da soli contraddice LATER-04 e D-070**; la sola proposta richiede comunque approvazione |
| 6 | Schermata finale positiva anche se interrotta: "Hai fatto X minuti", senza parole di fallimento | medio / basso | B3, B4 | compatibile con REQ-RUN-15; il titolo "interrotto" è da valutare [D] |
| 7 | Nelle statistiche niente serie consecutive né azzeramenti: totale della settimana, i giorni saltati non si evidenziano | alto / medio | B3, B4, A17 | **statistiche e settimana: LATER-02 (D-020)** |
| 8 | Rendere visibile la promessa "Senza account, senza pubblicità, funziona senza rete" nella pagina o messaggio con cui si condivide l'app, non come schermata | medio / zero | A5, A9 | compatibile |
| 9 | Regola per gli aggiornamenti: non togliere né spostare comandi noti; novità discrete, mai popup | medio / zero | A9, A7 | compatibile |
| 10 | "Solo per oggi: senza salti / ginocchia da risparmiare", senza promesse mediche | medio / alto | A11, A12 | funzione nuova: richiede approvazione (vicina a LATER-04/05) |

Rischi [D]: la 2 può sembrare casuale (dire il nome e lasciare l'elenco a un tocco); la 4 rallenta gli esperti (solo primi allenamenti o livello Principiante); la 5 pesa poco se le risposte sono poche.

## Fonti
- A1 https://play.google.com/store/apps/details?id=homeworkout.homeworkouts.noequipment
- A2 https://appgrooves.com/app/home-workout-no-equipments-by-abishkking-limited
- A3 https://justuseapp.com/en/app/650276551/seven-7-minute-hiit-workout/reviews
- A4 https://play.google.com/store/apps/details?id=se.perigee.android.seven
- A5 https://www.trustpilot.com/review/fiton.app
- A6 https://screensdesign.com/showcase/fiton-workouts-fitness-plans
- A7 https://liveyogateachers.com/online-yoga/downdog-app
- A8 https://ie.trustpilot.com/review/downdogapp.com
- A9 https://justuseapp.com/en/app/301521403/nike-training-club/reviews
- A10 https://www.garagegymreviews.com/nike-training-club-review
- A11 https://forum.freeletics.com/t/beginner-workouts/17242
- A12 https://www.herdailyfit.com/programs/freeletics/
- A13 https://apps.apple.com/gb/app/sworkit-fitness-wellness-app/id527219710
- A14 https://screensdesign.com/apps/30-day-fitness-at-home/
- A15 https://apps.apple.com/us/app/6744751294?see-all=reviews
- A16 https://applica.agency/case-studies/7-minute-workout
- A17 https://www.producthunt.com/products/gentler-streak/reviews
- B1 Kidman et al., JMIR 2024 https://www.jmir.org/2024/1/e56897
- B2 https://doi.org/10.3390/healthcare10020221
- B3 Silverman e Barasch, J. Consumer Research 2023 https://udspace.udel.edu/items/42ce576b-8e1f-429a-8541-e29e48dbcfbb
- B4 Lally et al. 2010, sintesi UCL https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit
- B5 https://www.nngroup.com/articles/mobile-app-onboarding/
- B6 https://support.google.com/accessibility/android/answer/7101858
