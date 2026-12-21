# Editor di pose (solo sviluppo)

Strumento per creare le pose di un esercizio trascinando le articolazioni, senza calcoli a mano (REQ-ANI-05). **Non fa parte dell'app**: vive in `tools/`, non è raggiungibile da `index.html` della radice e `npm run build` non lo include.

## Avvio

```
npm run pose-editor
```

Avvia Vite con radice `tools/pose-editor` (porta 5174, o la prima libera) e importa il motore da `src/animation` e i tipi da `src/domain/model`. Nessuna dipendenza aggiuntiva.

## Uso

1. Trascina le maniglie arancioni sulla figura (mouse o touch):
   - anca: sposta la figura (le estremità `ik` restano ferme, quelle `fk` seguono);
   - spalla: inclina il busto; testa: orienta la testa;
   - polso/caviglia: bersaglio `ik` (arto `ik`) oppure posizione raggiunta con la IK a 2 ossa e salvata come `fk`;
   - gomito/ginocchio: primo angolo (arto `fk`) oppure lato del piegamento `bend` (arto `ik`);
   - punta del piede: angolo del piede.
2. Gestisci le pose (aggiungi, duplica, elimina, nome, etichetta) e il ciclo (ordine, `hold`, ripetizioni, tappetino, muscoli).
3. Per ogni arto scegli `ik`/`fk` (si applica a tutte le pose, conservando la geometria), `bend` e `arc`.
4. Controlla l'anteprima animata (play/pausa, secondi per ripetizione). Gli errori di validazione dell'animazione (`validateExercise`) sono mostrati in tempo reale.
5. «Esporta JSON» scrive la clip nell'area di testo (coordinate e angoli a 0,1; `hold` a 0,01); «Copia negli appunti» la copia. Incolla il JSON nel campo `animation` dell'esercizio in `src/content`. «Importa JSON» ricarica una clip.

La logica pura (trascinamento, cambio ik/fk, JSON) è in `editing.ts` ed è testata in `editing.test.ts` (`npm test`).
