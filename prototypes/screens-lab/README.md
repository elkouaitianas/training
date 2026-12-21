# Bozze delle schermate di navigazione (T-501)

Pagina usa e getta, senza build. Non fa parte dell'app.

## Apertura

- Da file: apri `index.html`.
- Con `vite preview`, dalla radice del repository: `npx vite preview --outDir .`, poi apri `/training/prototypes/screens-lab/index.html`.

La barra in basso cambia tema e schermata.

## Schermate e varianti

| Schermata | Variante A | Variante B |
|---|---|---|
| Home | Elenco compatto. Filtri a pulsanti. Azioni in alto | Schede con figura sul tappetino. Due menu a tendina. Azioni in basso |
| Prima della partenza | Elenco di righe che si aprono. Giri e riposi in un riquadro | Figura grande. Numeri 1–5 per l'esercizio. Schede Istruzioni, Errori, Modifica |

Impostazioni, storico e "Ho X minuti" hanno una sola variante.

## Parametri dell'indirizzo

`?screen=home|pre|settings|history|minutes&home=a|b&pre=a|b&theme=dark|light|auto&open=0&params=1&tab=howto|errors|edit&shot=1`

`shot=1` nasconde la barra del laboratorio e ferma le animazioni.

## Limiti delle bozze

- "Prima della partenza" mostra sempre "Corpo intero rapido". Ogni scheda apre quella.
- Il pulsante Inizia mostra solo il conto alla rovescia 3-2-1.
- Lo storico è un esempio. Le impostazioni non restano dopo la chiusura.
- Descrizioni brevi, gruppi muscolari, istruzioni ed errori sono testi provvisori. I testi veri vengono da T-702.
- Le pose di flessioni sulle ginocchia, ponte glutei e plank sono provvisorie.
