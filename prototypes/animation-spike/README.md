# Spike animazioni – figura SVG parametrica (D-011)

**Prototipo usa e getta.** Serve solo a decidere se l'opzione T7-1 (figura SVG parametrica) è accettabile.
Non fa parte dell'app e non sarà riutilizzato così com'è: se approvato, il concetto sarà reimplementato in TypeScript con test.

## Come aprirlo

Aprire `index.html` in un browser (nessuna installazione, nessuna dipendenza).
Parametri URL per test: `?ex=squat&u=0.5&still=1` (esercizio, punto del ciclo 0–1, fermo).

## Cosa dimostra

| Aspetto | Risultato |
|---|---|
| Esercizi | Push-up, Squat, Leg raise (sostituto core dell'ab wheel), Mountain climber |
| Dati per esercizio | 2 pose chiave, ~0,5 KB JSON non compresso |
| Mani/piedi fermi a terra | Cinematica inversa a 2 ossa (`ik`) |
| Arti liberi | Angoli assoluti interpolati (`fk`) |
| Piede che si stacca | Parametro `arc` (sollevamento a metà traiettoria) |
| Posizione iniziale/finale | Figura "fantasma" della posa iniziale + etichetta della fase |
| Ritmo | Regolabile; si cambia senza saltare di fase |
| Muscoli | Segmenti coinvolti evidenziati in arancione |
| Inquadratura | Automatica per esercizio (bounding box del ciclo) |
| Fluidità | ~60 fps (Chromium headless, emulazione Pixel 7) |
| Dipendenze | Nessuna |

## Limiti emersi

1. **Vista solo laterale**: esercizi come jumping jack o affondi laterali richiedono una vista frontale (rig frontale da aggiungere).
2. **Movimenti veloci a 4 arti** (mountain climber): nei fotogrammi intermedi le gambe si sovrappongono; in movimento è leggibile, da fermo meno.
3. **Ginocchio vicino al suolo** nel mountain climber: coerente con le proporzioni reali, ma va curato.
4. **Scrittura delle pose a mano**: richiede calcoli geometrici. Per scalare serve un piccolo **editor di pose** (strumento di sviluppo) o l'estrazione da video.
5. **Evidenziazione muscoli** per segmento intero (es. tutto il braccio), non per singolo muscolo.

## Come aggiungere un esercizio

Aggiungere un oggetto a `EXERCISES` con `poses` (2–6 pose chiave) e `cycle` (ordine e pause). Nessun altro codice.
