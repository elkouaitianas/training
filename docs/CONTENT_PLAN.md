# CONTENT PLAN – esercizi e workout v1

Versione: **1.0 (APPROVATO, D-046)** · Data: 2026-12-21 · Requisiti: REQ-EX-01…05, REQ-HOME-02/03 · Task: T-701 (approvazione), T-702, T-703, T-704

Da approvare **prima** di creare gli esercizi (REQ-EX-04).

## 1. Regole usate per scegliere
- Solo corpo libero o tappetino (REQ-EX-02). Niente sedia, muro o barra.
- Solo esercizi leggibili **di lato**: la figura attuale è disegnata di profilo. Gli esercizi che si capiscono solo di fronte (jumping jack, torsioni russe, tocchi delle spalle in plank, affondi laterali) sono esclusi dalla v1. Propongo di aggiungerli dopo la v1 con una vista frontale (nuovo **LATER-08**, da approvare).
- Nome italiano se esiste un termine comune. Altrimenti termine da palestra con **nome parlato** in grafia fonetica (D-028). La pronuncia finale si verifica a orecchio su Android (T-704).
- Gli esercizi "per lato" (es. ponte su una gamba) alternano il lato a ogni ripetizione: così restano un solo passo nel workout.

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

Gli esercizi a tempo (s/rep "—") hanno comunque un `secondsPerRep` nei dati: è la durata di un ciclo di animazione (REQ-ANI-04), non entra nel calcolo della durata. Il valore si sceglie in T-702.

Gli esercizi a tempo di sola tenuta (plank, barchetta, posizione del bambino, cobra) hanno un'animazione lenta di respiro sulla posa, così la figura non sembra ferma per errore.

Ogni esercizio avrà anche descrizione, muscoli, istruzioni, errori comuni e varianti (REQ-EX-01). Questi testi saranno scritti in T-702 e mostrati solo prima della partenza. Il Reviewer li controlla.

## 3. Workout (12, 2 per categoria)

Valori comuni salvo indicazione: preparazione 3 s, transizione 5 s, riposo tra esercizi 0 s, riposo tra giri 30 s. Le durate sono **stime**: il valore esatto lo calcola il compilatore. In T-703 i giri si regolano perché ogni workout resti nel suo filtro (10–15 o 20–30 min, REQ-HOME-03).

| # | Nome | Categoria | Livello | Struttura | Durata stimata |
|---|---|---|---|---|---|
| W1 | Full Body Express | Full Body | B | 4 giri: Squat 12 · Flessioni sulle ginocchia 8 · Ponte glutei 12 · Scalatore 30 s · Plank 20 s | ~12 min |
| W2 | Full Body 20 | Full Body | I | A, 3 giri: Squat con salto 10 · Flessioni 12 · Affondi 12 · Bruco 6 · Burpee 8 · Barchetta 30 s — B, 3 giri: Scalatore 40 s · Ponte su una gamba 20 · Plank 40 s · Superman 12 | ~22 min |
| W3 | Braccia e spalle base | Parte alta | B | 5 giri: Flessioni sulle ginocchia 10 · Superman 12 · Flessioni a piramide 6 · Plank 30 s | ~13 min |
| W4 | Parte alta forza | Parte alta | I | 6 giri: Flessioni 12 · Flessioni a piramide 8 · Superman 15 · Bruco 6 · Plank 40 s — riposo tra giri 45 s | ~23 min |
| W5 | Gambe base | Parte bassa | B | 4 giri: Squat 15 · Affondi 12 · Ponte glutei 15 · Polpacci 20 | ~13 min |
| W6 | Gambe di fuoco | Parte bassa | A | 5 giri: Squat 20 · Affondi 16 · Squat con salto 10 · Ponte su una gamba 12 · Polpacci 25 — riposo tra giri 45 s | ~23 min |
| W7 | Core 10 | Core | B | 4 giri: Crunch 15 · Sollevamento gambe 12 · Dead bug 12 · Plank 30 s · Barchetta 20 s | ~13 min |
| W8 | Core avanzato | Core | A | 5 giri: Bicicletta 20 · Sollevamento gambe 15 · Barchetta 40 s · Plank 45 s · Scalatore 30 s · Dead bug 16 | ~25 min |
| W9 | Cardio base | Cardio | B | 5 giri: Skip alto 30 s · Calciata ai glutei 30 s · Squat 12 · Scalatore 20 s | ~13 min |
| W10 | Cardio HIIT | Cardio | A | 6 giri: Burpee 8 · Skip alto 30 s · Squat con salto 12 · Scalatore 30 s · Calciata ai glutei 30 s — riposo tra giri 40 s | ~22 min |
| W11 | Risveglio mobilità | Mobilità | B | 3 giri: Gatto e mucca 45 s · Cobra 30 s · Posizione del bambino 45 s · Cane a testa in giù 30 s · Affondo basso 60 s · Cerchi con le braccia 30 s — riposo tra giri 15 s | ~14 min |
| W12 | Allungamento completo | Mobilità | B | 3 giri: Cerchi con le braccia 45 s · Gatto e mucca 60 s · Cane a testa in giù 45 s · Cobra 45 s · Affondo basso 120 s · Posizione del bambino 60 s — riposo tra giri 20 s | ~21 min |

Ogni esercizio della lista è usato in almeno un workout.

## 4. Cosa devi approvare
1. L'elenco dei 27 esercizi (togliere, aggiungere o rinominare).
2. I nomi parlati (verranno comunque ascoltati sul telefono in T-704).
3. I 12 workout.
4. Il nuovo LATER-08 (vista frontale dopo la v1).
