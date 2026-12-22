# Figure per gli esercizi: ricerca e proposta

Legenda: [F] = letto in una fonte (solo riassunto della ricerca, pagine non aperte); [D] = mia deduzione. H = altezza della figura in piedi.

## 1. Leggibilità
- [F] Aicher: griglia modulare a 45°/90°; la revisione di Holt cerca stacchi uniformi e teste in posizioni coerenti. [1]
- [F] La leggibilità dipende da dimensione, dettaglio, contesto e posizione di chi guarda. [2]
- [F] Guida per display in auto (non app): icone ottimali a 85 arcmin, minimo 41. [3]
- [F] Scompigliare le posizioni dei punti luminosi disturba molto il riconoscimento della forma: la struttura degli arti conta. [4]
- [D] A 2 m, 85 arcmin sono circa 5 cm: la figura deve occupare quasi tutta la larghezza del telefono. Il plank va scalato sulla lunghezza.
- [D] Misure: testa Ø 0,15 H, staccata di 0,025 H; busto da 0,13 a 0,11 H; coscia 0,11, ginocchio 0,075, caviglia 0,05; braccio 0,07, polso 0,045; stacco tra arti 0,015-0,02 H.
- [D] A 60 px: arti di almeno 4 px, stacco di almeno 1,5 px, niente mani né dettagli.
- [D, soglia WCAG ricordata e non verificata] Arto vicino almeno 7:1 sullo sfondo, lontano almeno 3:1. Colori pieni, non opacità (le sovrapposizioni creano macchie).

## 2. Famiglie di stile
Costo [D]: basso = circa mezza giornata, medio = 1-2 giorni, alto = più giorni, prova sui 27 esercizi compresa.

**A. Tratto pieno.** `line`/`polyline` con `stroke-linecap="round"`; arti 0,07 H, busto 0,12 H, testa `circle`. Pro: semplicissimo, regge a 60 px. Contro: poco carattere, aspetto "omino". Costo basso.

**B. Capsule rastremate.** Ogni segmento è un `path`: due cerchi (r1, r2) uniti dalle tangenti; lo stesso raggio al giunto rende la piega continua. Due gruppi (lontano, vicino), più busto e testa. Stacco: prima tutto il gruppo con contorno del colore di sfondo (0,03 H), poi il riempimento sopra, così non si taglia il giunto. Pro: corpo credibile, profondità chiara. Contro: piegamenti stretti da controllare. Costo medio. Capsule con raggio decrescente: [F] [5].

**C. Manichino a pezzi.** Le capsule di B accorciate, con stacco di 0,015 H a ogni giunto. Pro: articolazioni evidenti, identità forte. Contro: a 60 px si sbriciola; plank meno "linea unica". Costo medio.

**D. Silhouette da segnaletica.** Spessore quasi costante (0,10 gambe, 0,075 braccia, busto 0,15), estremità tonde, un solo tono, alone solo dove un arto ne incrocia un altro. Pro: massima leggibilità in miniatura. Contro: gli arti sovrapposti si confondono. Costo basso-medio.

**E. Nastro fluido.** Una curva Bézier per arto (spalla-gomito-polso), riempita con larghezza variabile. Pro: elegante, dinamico. Contro: ginocchio e gomito ambigui, poco preciso per insegnare la tecnica, artefatti in animazione. Costo alto.

**F. Contorno (line art).** Sagoma di B vuota, tratto 0,02 H. Pro: leggera, muscolo acceso ben visibile. Contro: debole a 2 m e a 60 px; serve unire i contorni. Costo medio-alto.

Scartata: punti luminosi, perché da fermi la forma non si legge [D].

## 3. Aiuti al movimento
- [F] Per abilità motorie l'animazione batte le immagini ferme (meta-analisi, d = 1,06). [6]
- [F] Uno studio del 1973 non trovò vantaggi dalle frecce di movimento. [7] Le frecce possono essere poco precise per cambiamenti piccoli e rapidi, e la velocità eccessiva ostacola. [8]
- [F] I pittogrammi cinetici di Tokyo 2020 alternano comparsa, posa ferma e uscita. [9]
- [F] Una convenzione sui muscoli: rosso i principali, rosa i sinergici. [10]
- [D] Utili: breve pausa nelle posizioni estreme; linea del suolo; una posa fantasma (solo quella finale, piena e tenue); un muscolo acceso sull'arto vicino o sul busto; nel plank una linea di allineamento spalla-anca-caviglia.
- [D] Distraggono: scie multiple, frecce sempre visibili, sfumature, aloni, più colori. Nelle miniature una sola posa caratteristica; con movimento ridotto, due pose ferme.
- Sulle scie e sulle pose fantasma non ho trovato studi.

## 4. Raccomandazione [D]
**B, capsule rastremate**, in due toni, testa staccata, muscolo acceso facoltativo. In miniatura usare **D**, ricavata dallo stesso codice (raggi più uniformi, niente muscolo). Prototipo su squat, plank, burpee e ponte, poi prova reale a 2 m e a 60 px in chiaro e scuro.

## Limiti
Il fetch delle pagine è fallito (domini fuori dalla rete consentita: eyemagazine.com, cdn.standards.iteh.ai, www.muscleandmotion.com, www.ui-skills.com). Ho usato solo i riassunti della ricerca. Nessuna fonte dà proporzioni o spessori per figure di esercizi.

## Fonti
1. https://eyemagazine.com/blog/post/this-sporting-myth
2. https://cdn.standards.iteh.ai/samples/13884/a02db5022e034fc0b7893267a21588e5/ISO-TR-7239-1984.pdf
3. https://www.fhwa.dot.gov/publications/research/safety/98057/ch03.cfm
4. https://en.wikipedia.org/wiki/Biological_motion_perception
5. https://www.ui-skills.com/skills/mengto/illustration-bold-pop
6. https://wikicap.ulb.be/images/e/ef/Hoffler_Leutner_2007.pdf
7. https://link.springer.com/article/10.1007/BF02769866
8. https://link.springer.com/article/10.1007/s10648-009-9098-7
9. https://www.itsnicethat.com/news/tokyo-2020-olympic-paralympic-kinetic-sport-pictograms-animation-260220
10. https://www.muscleandmotion.com/docs/color-coding/
