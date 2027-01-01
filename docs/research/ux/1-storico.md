# Storico, calendario, settimana, progressi: app simili e prototipo

Metodo: [L] = letto negli estratti di WebSearch (non ho potuto aprire le pagine: help.hevyapp.com, support.strava.com, support.apple.com e play.google.com non risolvono da questa sessione). [D] = mia deduzione. Le recensioni sono aneddoti, non un campione.

## App per app (dove / primo sguardo / tocco su un giorno / recensioni)

**Hevy** [L] Profilo > Calendar. Giorni allenati in blu, vista mese, anno o tutto; serie in SETTIMANE (almeno 1 allenamento) e giorni di riposo dall'ultimo. Tocco: apre l'allenamento di quel giorno; si può aggiungere un allenamento passato, che ripara la serie. Lodata la serie settimanale in una recensione; lamentele su calendario/serie non trovate. [guida](https://help.hevyapp.com/hc/en-us/articles/35380117933207) · [sito](https://www.hevyapp.com/features/gym-consistency/)

**Strong** [L] Sezione History (elenco, con calendario dei giorni allenati secondo una recensione del 2021); nel Profilo il widget "Workouts Per Week" con obiettivo impostabile. Tocco su un giorno: non trovato. Recensioni specifiche: non trovate. [widget](https://help.strongapp.io/article/239-profile-widgets) · [recensione](https://www.thenerdystudent.com/2021/08/strong-review/)

**Seven** [L] Calendario dell'attività dalla home; totali ore a 7 giorni, 30 giorni, sempre (fonte di terzi). 3 "cuori": saltare un giorno ne costa uno; storico completo indicato come Pro. Tocco: non trovato. Recensioni: c'è chi dice che i cuori spronano, chi ha tolto le notifiche per evitarli ma vede comunque la schermata di perdita, chi ha visto la serie di quasi 3 mesi tornare a zero, chi ha perso dati con gli aggiornamenti. [store](https://apps.apple.com/us/app/seven-7-minute-workout/id650276551) · [recensioni](https://justuseapp.com/en/app/650276551/seven-7-minute-hiit-workout/reviews)

**Nike Training Club** [L] Scheda Activity con cronologia, trofei e traguardi; si registrano anche attività esterne. Calendario e tocco su un giorno: non trovati. Critiche: allenamenti finiti che non compaiono in Activity. [store](https://apps.apple.com/us/app/-/id301521403) · [Play](https://play.google.com/store/apps/details?id=com.nike.ntc)

**Freeletics** [L] "Perfect week" = tutte le sessioni programmate nella settimana, in qualunque giorno; le settimane di fila danno badge; se ne salti una la serie si interrompe. Calendario: non trovato. Nel forum c'è chi lamenta serie non registrate e una discussione intitolata "Ban the Perfect Week Streak Badge" (letto il titolo). [guida](https://help.freeletics.com/hc/en-us/articles/10286298927122-Perfect-weeks-and-Perfect-week-streaks-explained) · [forum](https://forum.freeletics.com/t/ban-the-perfect-week-streak-badge/6146)

**Apple Fitness** [L] Riepilogo > Attività: si sceglie una data per vedere i giorni passati; Tendenze (90 giorni contro 365, dopo 180 giorni di dati); Premi per record, serie, traguardi. Da iOS 18 gli anelli si mettono in pausa fino a 90 giorni senza perdere la serie. Recensioni: premi non aggiornati o non allineati al calendario. [guida](https://support.apple.com/en-lamr/guide/iphone/iph4c34a8a95/16.0/ios) · [pausa](https://www.idownloadblog.com/2024/09/24/how-to-pause-activity-rings-apple-watch/)

**Strava** [L] Tu > Progressi: serie SETTIMANALE (basta 1 attività di 60 s, lun-dom; caricando in ritardo si ripristina); anteprima del Training Log, calendario per abbonati. Tocco: non trovato. Critiche: registro spostato o più difficile da raggiungere, messo a pagamento. [serie](https://support.strava.com/hc/en-us/articles/36553427481997-Streaks-on-Strava) · [registro](https://support.strava.com/hc/en-us/articles/206535704-Training-Log) · [recensioni](https://ca.trustpilot.com/review/strava.com?page=4)

**Google Fit / Health Connect / Google Health** [L] Health Connect è un archivio dati; le fonti trovate danno Fit in chiusura con date discordanti. Google Health: scheda Fitness con "attività recenti", giorni di esercizio e obiettivo cardio SETTIMANALE basato sulle ultime 4 settimane. Calendario: non trovato. Critiche al redesign: da miste a negative. [guida](https://support.google.com/googlehealth/answer/14237011) · [impressioni](https://www.androidcentral.com/apps-software/google-health-app-impressions)

**Fitbod** [L] Scheda Log: in alto serie attiva, obiettivo settimanale, allenamenti fatti; calendario mensile (fonte di terzi). La serie conta settimane a obiettivo e torna a 0 senza tolleranza. Tocco e recensioni: non trovati. [guida](https://help.fitbod.me/hc/en-us/articles/360013245993)

**Down Dog** [L] Scheda Activity con interruttore Dashboard / Practice History (elenco con data, filtro preferiti); serie e obiettivi giornalieri, settimanali o mensili. Calendario, tocco, recensioni sullo storico: non trovati. [FAQ](https://www.downdogapp.com/faq) · [recensione](https://www.garagegymreviews.com/down-dog-app-review)

**Home Workout (Leap)** [L] La scheda store dice che i progressi si registrano da soli; recensioni su calorie incoerenti, pubblicità, funzioni a pagamento. Struttura di storico/calendario: NON trovata, non la descrivo. [store](https://apps.apple.com/us/app/home-workout-no-equipments/id1313192037)

## Cosa emerge [D]
- La misura ricorrente è la settimana (Hevy, Strava, Fitbod, Freeletics, Strong, Google Health), adatta a chi non si allena ogni giorno.
- Il calendario serve a vedere la costanza; il dettaglio arriva dopo un tocco.
- Le critiche trovate riguardano più l'affidabilità (allenamenti mancanti, dati persi, funzioni spostate o a pagamento) che la mancanza di grafici.

## Confronto con storico.html (letto il codice, non l'ho eseguito)

**Tenere**
1. Conteggio settimanale e minuti in cima: risposta immediata alla domanda "quanto ho fatto".
2. Calendario nella stessa schermata, tocco che filtra sotto, secondo tocco o "Mostra tutti" che annulla. Più diretto di schede separate.
3. Nessuna serie, nessun premio; testo "Interrotto" scritto; stato del primo allenamento.

**Cambiare (in ordine di valore)**
1. Elenco legato al mese mostrato. Oggi, sfogliando novembre, sotto resta l'elenco completo dal più recente: calendario e lista si contraddicono. Titolo "Novembre: 9 allenamenti"; evita anche un elenco infinito.
2. Dare a ogni riga giri ed esercizi (già salvati, ora non mostrati), in seconda riga o aprendo la riga.
3. Distinguere nel calendario un giorno con soli allenamenti interrotti (cerchio vuoto) e decidere se contano nella settimana: oggi contano come i completati.
4. "Ripeti questo allenamento" dal dettaglio: trasforma lo storico in azione. Da verificare che l'app possa riavviarlo dai dati salvati.
5. A settimana vuota non mostrare "0 / 0" in grande: "Questa settimana ancora nessuno. La scorsa: 3".
6. Stato vuoto con un pulsante per iniziare un allenamento.

**Togliere**
7. I sette pallini L-D: ripetono la riga corrente del calendario subito sotto e spingono giù l'elenco. Se si tengono, almeno non servono altri indicatori settimanali.

**Non aggiungere ora**: grafici di andamento, calorie stimate, vista annuale. Con 2-4 sessioni a settimana e questi dati dicono poco di più del calendario (al massimo, più avanti, "ultime 4 settimane" in una riga).

## Scelte che spettano all'utente
| Scelta | Pro | Contro |
|---|---|---|
| Obiettivo settimanale (es. 3) | dà senso al conteggio; non punisce i giorni di riposo; diffuso | una domanda in più; settimana "fallita" se malato; va modificabile e spegnibile |
| Serie di settimane (1+ o a obiettivo) | motiva; con soglia bassa è indulgente (Hevy, Strava) | perderla pesa; serve ripararla o metterla in pausa |
| Serie di giorni | semplice da capire | sconsigliata [D]: con 2-4 sessioni si rompe quasi subito |
| Premi/traguardi | gratificano i primi passi | rumore grafico, lavoro di manutenzione; bug sui premi segnalati (Apple) |

Consiglio [D]: obiettivo facoltativo, spento di default, mostrato "2 di 3"; nessuna serie per ora.

## Prove su chi perde la serie
- Silverman e Barasch, J. of Consumer Research 2023 (7 studi): serie intatta aumenta il proseguimento rispetto a serie spezzata ed evidenziata; in un esperimento con esercizi a corpo libero circa 66% contro 58%. Peggio se ci si sente in colpa, meno se si può riparare. [sintesi](https://www.colorado.edu/business/news/2023/04/20/research-streaks-marketing-tech-barasch) · [articolo divulgativo](https://www.psychologytoday.com/us/blog/ulterior-motives/202306/how-broken-streaks-sap-motivation)
- Duolingo (dati propri, app di lingue, non fitness): poter "coprire" il weekend ha dato circa +4% di ritorno a una settimana e -5% di serie perse. [blog](https://blog.duolingo.com/how-duolingo-streak-builds-habit)
- Lally e altri 2010: saltare una singola occasione non ha inciso in modo sostanziale sulla formazione dell'abitudine; omissioni ripetute sì (fonti secondarie). [UCL](https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit)
- [D] Nessuna prova trovata che aggiungere serie migliori la costanza a lungo termine in un'app come questa. Se si mostra, non evidenziare mai la rottura.
