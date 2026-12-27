# Prototipi (usa e getta)

Pagine HTML autonome, senza dipendenze, usate **solo per prendere decisioni**. Non fanno parte dell'app.

| Cartella | Scopo | Decisione collegata |
|---|---|---|
| `shared/figure.js` | Figura SVG parametrica condivisa dai prototipi | D-013 |
| `animation-spike/` | Animazioni degli esercizi | D-013 (approvata) |
| `sound-lab/` | 4 set di suoni generati + voce italiana con nomi fonetici | REQ-AUD-05 (scelto set A) |
| `layout-lab/` | Prima tornata di layout (A, B, C) | Respinti (D-029) |
| `layout-lab-2/` | Seconda tornata con skill frontend-design: 3 direzioni, piano in `DESIGN_PLAN.md` | Scelta la direzione 2 (D-031) |
| `layout-lab-3/` | Direzione 2 · Tappetino: tema scuro/chiaro, numeri pieni, fascia di avanzamento, 5 proposte per il riposo | REQ-RUN-14…17, REQ-UI-01 |
| `shared/fonts/` | Font OFL per i prototipi di layout | — |
| `rhythm-lab/` | Quattro modi di sentire il ritmo senza guardare lo schermo: Onda, Respiro, Conta, Battito. `node prototypes/rhythm-lab/build.mjs` ricrea `index.html` | D-080 (scelta Onda) |
| `coach-flow/` | Il Coach nell’app: specchio prima del via, poi sagoma, video piccolo o solo segnale. Persona e fotocamera simulate. `node prototypes/coach-flow/build.mjs` ricrea `index.html` | D-090, D-091 (scelta: sagoma) |
| `screens-lab/` | Bozze di home, prima della partenza, impostazioni, storico e "Ho X minuti" nello stile Tappetino | REQ-UI-02 (da approvare) |

Parametri utili di `layout-lab`: `?layout=A|B|C&screen=work|prep|rest&shot=1&still=0.45`.
