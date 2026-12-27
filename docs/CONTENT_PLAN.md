# CONTENT PLAN – esercizi e workout v1

Versione: **1.1 (piano approvato D-046/D-049; precisazioni T-701)** · Data: 2026-12-21 · Requisiti: REQ-EX-01…05, REQ-HOME-02/03 · Task: T-701 (approvazione), T-702, T-703, T-704

L’elenco dei contenuti è stato approvato in D-046 e D-049. Integra le precisazioni di T-701 prima di creare gli esercizi (REQ-EX-04).

## 1. Regole usate per scegliere
- Solo corpo libero o tappetino (REQ-EX-02). Niente sedia, muro o barra.
- Solo esercizi leggibili **di lato**: la figura attuale è disegnata di profilo. Gli esercizi che si capiscono solo di fronte (jumping jack, torsioni russe, tocchi delle spalle in plank, affondi laterali) sono esclusi dalla v1. Aggiungili dopo la v1 con una vista frontale (**LATER-08**, approvato in D-046).
- Nome italiano se esiste un termine comune. Altrimenti termine da palestra con **nome parlato** in grafia fonetica (D-028). La pronuncia finale si verifica a orecchio su Android (T-704).
- Per affondi indietro, ponte su una gamba, dead bug e bicicletta, conta una ripetizione per lato. Inizia dal lato destro. Alterna i lati a ogni ripetizione. Usa una clip con due ripetizioni per ciclo (`repsPerCycle: 2`). Con un target dispari, il lato destro ha una ripetizione in più. Tutti i target iniziali di questi esercizi sono pari.

Legenda: R = a ripetizioni (secondi stimati per ripetizione) · T = a tempo · Livello B = base, I = intermedio, A = avanzato.

## 2. Esercizi (27)

### Parte alta (4)
| # | Nome mostrato | Nome parlato | Tipo | s/rep | Livello | Attrezzatura |
|---|---|---|---|---|---|---|
| 1 | Flessioni | Flessioni | R | 2,5 | I | Nessuna |
| 2 | Flessioni sulle ginocchia | Flessioni sulle ginocchia | R | 2,5 | B | Tappetino |
| 3 | Flessioni a piramide (pike) | Flessioni a piramide | R | 3 | I | Nessuna |
| 4 | Superman | Supermèn | R | 3 | B | Tappetino |

### Parte bassa (6)
| # | Nome mostrato | Nome parlato | Tipo | s/rep | Livello | Attrezzatura |
|---|---|---|---|---|---|---|
| 5 | Squat | Scuòt | R | 2,5 | B | Nessuna |
| 6 | Affondi (indietro, alternati) | Affondi | R | 3 | B | Nessuna |
| 7 | Ponte glutei | Ponte glutei | R | 2,5 | B | Tappetino |
| 8 | Ponte su una gamba | Ponte su una gamba | R | 3 | I | Tappetino |
| 9 | Sollevamenti sui polpacci | Polpacci | R | 2 | B | Nessuna |
| 10 | Squat con salto | Scuòt con salto | R | 3 | A | Nessuna |

### Core (6)
| # | Nome mostrato | Nome parlato | Tipo | s/rep | Livello | Attrezzatura |
|---|---|---|---|---|---|---|
| 11 | Plank | Plènk | T | — | B | Tappetino |
| 12 | Crunch | Crànch | R | 2 | B | Tappetino |
| 13 | Sollevamento gambe | Sollevamento gambe | R | 3 | I | Tappetino |
| 14 | Dead bug | Dèd bag | R | 3 | B | Tappetino |
| 15 | Barchetta (hollow hold) | Barchetta | T | — | I | Tappetino |
| 16 | Bicicletta | Bicicletta | R | 2 | I | Tappetino |

### Cardio (5)
| # | Nome mostrato | Nome parlato | Tipo | s/rep | Livello | Attrezzatura |
|---|---|---|---|---|---|---|
| 17 | Skip alto | Skip alto | T | — | B | Nessuna |
| 18 | Calciata ai glutei | Calciata ai glutei | T | — | B | Nessuna |
| 19 | Scalatore (mountain climber) | Scalatore | T | — | I | Tappetino |
| 20 | Burpee | Bèrpi | R | 4 | A | Nessuna |
| 21 | Bruco (inchworm) | Bruco | R | 5 | I | Nessuna |

### Mobilità (6)
| # | Nome mostrato | Nome parlato | Tipo | s/rep | Livello | Attrezzatura |
|---|---|---|---|---|---|---|
| 22 | Gatto e mucca | Gatto e mucca | T | — | B | Tappetino |
| 23 | Posizione del bambino | Posizione del bambino | T | — | B | Tappetino |
| 24 | Cane a testa in giù | Cane a testa in giù | T | — | B | Tappetino |
| 25 | Cobra | Cobra | T | — | B | Tappetino |
| 26 | Affondo basso (allungamento anca, lati alternati) | Affondo basso | T | — | B | Tappetino |
| 27 | Cerchi con le braccia | Cerchi con le braccia | T | — | B | Nessuna |

Gli esercizi a tempo (s/rep "—") hanno comunque un `secondsPerRep` nei dati: è la durata di una ripetizione dell’animazione (REQ-ANI-04). La durata del ciclo è `secondsPerRep × repsPerCycle`. Il valore non entra nel calcolo della durata del passo a tempo. Il valore si sceglie in T-702, salvo il caso dell’affondo basso descritto di seguito.

Per l’affondo basso (#26), alterna il lato ogni 10 s, incluso il cambio. Parti dal lato destro. Usa `secondsPerRep: 10` e `repsPerCycle: 2` per un ciclo di 20 s. Mostra il cambio nella clip e nelle istruzioni. In ogni giro, W11 prevede tre cicli, per 30 s totali per lato. In ogni giro, W12 prevede sei cicli, per 60 s totali per lato. Se l’utente modifica la durata, il timer può interrompere un ciclo prima del cambio di lato. Conserva un solo passo e il timer esistente.

Gli esercizi a tempo di sola tenuta (plank, barchetta, posizione del bambino, cobra) hanno un'animazione lenta di respiro sulla posa, così la figura non sembra ferma per errore.

Ogni esercizio avrà anche descrizione, muscoli, istruzioni, errori comuni e varianti (REQ-EX-01). Questi testi saranno scritti in T-702 e mostrati solo prima della partenza. Il Reviewer li controlla.

## 3. Workout (13, almeno 2 per categoria, ai tre livelli)

Nomi, sequenze, quantità, giri, riposi e durate delle 36 versioni sono in [T-912-PROPOSTA.md](T-912-PROPOSTA.md), approvata dall’utente il 22 dicembre 2026. Le tabelle non sono copiate qui.

Il tredicesimo è **Circuito classico** (D-093, D-094, D-095), in fondo all’elenco, categoria Full Body, 5 giri. Descrizione: “Squat, flessioni, schiena e addome.”

| Passo | Principiante | Intermedio | Avanzato |
|---|---|---|---|
| 1 | Squat 12 | Squat 15 | Squat 20 |
| 2 | Flessioni sulle ginocchia 8 | Flessioni 10 | Flessioni 15 |
| 3 | Superman 8 | Superman 10 | Superman 15 |
| 4 | Crunch 12 | Crunch 15 | Bicicletta 20 |
| Riposo tra i giri | 45 s | 45 s | 30 s |
| Durata | 12:35 | 14:37 | 17:47 |

I suoi esercizi restano quelli scritti: il livello non li cambia. Cambiano solo con “più facile” o “più difficile”. La versione avanzata non sta in nessuna fascia di durata e compare con “Tutti”.

Valori comuni: preparazione 10 s, transizione 5 s. Ogni workout ha un solo blocco. Solo W10 ha un riposo tra esercizi (10 s). Le durate sono calcolate dal compilatore sui valori iniziali (REQ-HOME-03). Imposta l’attrezzatura di ogni scheda su Tappetino.

L’app parte dalle versioni Principiante, il livello iniziale (REQ-LEV-01). L’utente cambia livello da Home, dettagli e Impostazioni (T-913).

Ogni esercizio della lista è usato in almeno una delle 39 versioni.

### Varianti facilitate

Queste istruzioni degli esercizi descrivono una variante facilitata. La variante non aggiunge passi o elementi al catalogo.

| Esercizio | Variante facilitata |
|---|---|
| Scalatore | Porta un ginocchio avanti alla volta, lentamente. |
| Flessioni a piramide | Riduci l’ampiezza della discesa. |
| Sollevamento gambe | Piega le ginocchia. |
| Barchetta | Tieni le ginocchia piegate. |
| Squat con salto | Esegui lo squat senza salto. |
| Burpee | Porta indietro un piede alla volta, poi riporta avanti un piede alla volta. Alzati senza salto e senza flessione. |

## 4. Approvazione e controlli successivi

- D-046 e D-049 registrano l’approvazione del piano dei contenuti v1 e di LATER-08.
- L’utente ha approvato le correzioni di T-701. T-701 precisa il conteggio dei lati, l’affondo basso, le varianti facilitate, i nomi dei workout e le durate.
- T-702 implementa e verifica i dati e le clip. T-703 verifica i dati dei workout.
- T-704 verifica i nomi parlati su Android. Mantieni LATER-08 dopo la v1.
- Il PM chiude T-701 dopo la revisione e l’integrazione.
