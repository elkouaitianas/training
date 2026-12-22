# Home Workout · Verifiche M9 e prototipo T-913

Codex · 22 dicembre 2026 · Studio preliminare. Nessuna modifica all’app o al registro dei task.

| Area | Base esaminata | Esito |
|---|---|---|
| [Movimenti](audit-anim.md) | PR [#42](https://github.com/elkouaitianas/training/pull/42) e [#43](https://github.com/elkouaitianas/training/pull/43) combinate | 47 clip, 3 correzioni prioritarie e 6 interventi mirati |
| [Interfaccia](audit-ux.md) | `4a74cd1`, prima delle correzioni di T-907 | Verificare la Home a bassa altezza e il completamento delle serie tramite tastiera |
| [Prototipo T-913](../../prototypes/livelli-m9/prototipo-T-913.html) | Studio locale con T-909, T-910, T-911 e [contenuti T-912 approvati](https://github.com/elkouaitianas/training/blob/b3e1d7fb1df3a24bac93ecfe2094572fb128cb1a/docs/T-912-PROPOSTA.md) | 36 durate controllate sul prototipo |

## Prova del prototipo

Scarica il file HTML e aprilo in un browser. Le scelte restano nel database separato `hw-demo-913-v1` quando il browser permette IndexedDB per i file locali. Usa solo dati di prova.

1. Apri **Tutti gli allenamenti**. Scegli **Corpo intero rapido**. A livello Principiante la scheda da 4 giri dura 10:40.
2. Cambia livello nei dettagli. La durata passa a 11:48 per Intermedio e 12:48 per Avanzato, senza varianti manuali.
3. Apri lo squat. Scegli una variante e controlla la nuova durata. Apri **Gambe e glutei** e verifica che la scelta segua la stessa scala.
4. Cambia livello dalla Home. Controlla che la scelta manuale prevalga anche dopo la ricarica.
5. In **Impostazioni** annulla una scelta o azzerale tutte. Verifica che il livello generale resti invariato.

## Decisioni da confermare per T-913

- Nel prototipo un cambio di livello nei dettagli ripristina le quantità della nuova versione. Mantiene i giri e i riposi. Prima dell’implementazione decidere se avvisare quando la modifica sostituisce quantità personalizzate.
- Se una variante è già presente nel blocco, il prototipo spiega il motivo del blocco. Il caso è dimostrativo nelle impostazioni perché le sequenze approvate evitano quel conflitto. Tenere l’esempio fuori dall’app finale.
- L’elenco mostra la durata del circuito con i giri previsti. La Home adatta i giri ai minuti richiesti. Le due durate possono quindi essere diverse.
- Verificare il selettore anche nelle finestre del rapporto UX. Ripetere le verifiche dopo T-907 sul branch di sviluppo aggiornato.

Questa anteprima usa un file HTML autonomo compilato per la prova. Non installa la PWA. La versione di produzione dovrà usare i dati dell’app e il contratto di T-908. Restano le prove su dispositivo fisico, con tecnologie assistive e audio. Il PM conserva la gestione delle dipendenze e del merge.
