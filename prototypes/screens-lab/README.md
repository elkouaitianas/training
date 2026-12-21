# Bozze delle schermate di navigazione (T-501)

Pagina usa e getta, senza build. Non fa parte dell'app.

## Apertura

- Da file: apri `index.html`.
- Con `vite preview`, dalla radice del repository: `npx vite preview --outDir .`, poi apri `/training/prototypes/screens-lab/index.html`.

La barra in basso cambia tema e schermata.

## Disegno

Metodo: skill `frontend-design`.

- Colore: token di `tokens.css`. Menta = lavoro, pesca = cambio, lavanda = riposo, come nella schermata di allenamento.
- Carattere: Big Shoulders, con scala per titolo, numero e testo. Testo allineato a sinistra.
- Elemento distintivo: la striscia sul tappetino. La lunghezza è la durata. I tratti sono esercizi, cambi e riposi. Nello storico si ferma dove ti sei fermato.
- Nessun riquadro uguale per ogni voce, nessun punto centrale, nessuna etichetta in maiuscolo.

```
Ho 20 minuti        (storico) (impostazioni)
[10] [15] [20] [25] [30]
Braccia e spalle base              20:05
▮▮▮▮▮ ▮▮▮▮▮ ▮▮▮▮▮ ▮▮▮▮▮
[Categoria]                     [Inizia]
```

## Schermate e varianti

| Schermata | Variante A | Variante B |
|---|---|---|
| Home | **C**: "Ho X minuti" in alto, poi filtri ed elenco nella stessa pagina (rispetta REQ-HOME-01) | **D**: solo "Ho X minuti" e la freccia "Vedi tutti gli allenamenti". L'elenco è una seconda schermata (modifica REQ-HOME-01) |
| Prima della partenza | Durata grande, striscia, elenco in ordine con righe che si aprono | Figura grande. Le 5 figure in ordine per scegliere. Schede Istruzioni, Errori, Modifica |

Impostazioni, storico e "Ho X minuti" hanno una sola variante.

## Parametri dell'indirizzo

`?screen=home|all|pre|settings|history|minutes&home=c|d&pre=a|b&theme=dark|light|auto&open=0&params=1&tab=howto|errors|edit&shot=1`

`shot=1` nasconde la barra del laboratorio e ferma le animazioni.

## Limiti delle bozze

- "Prima della partenza" mostra sempre "Corpo intero rapido". Ogni scheda apre quella.
- Il pulsante Inizia mostra solo il conto alla rovescia 3-2-1. Nella home parte senza la schermata "prima della partenza".
- Lo storico è un esempio. Le impostazioni non restano dopo la chiusura.
- Descrizioni brevi, gruppi muscolari, istruzioni ed errori sono testi provvisori. I testi veri vengono da T-702.
- Le pose di flessioni sulle ginocchia, ponte glutei e plank sono provvisorie.
