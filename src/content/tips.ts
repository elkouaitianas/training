/* Consigli della cartolina all'inizio dell'allenamento (REQ-TIP-01, REQ-TIP-02, D-082). */
import { LEVELS } from '../domain/model';
import type { Level } from '../domain/model';
import type { Rhythm } from '../feedback/cues';

/** Le impostazioni che rendono vero o falso un consiglio. */
export interface TipSettings {
  voice: boolean;
  rhythm: Rhythm;
  level: Level;
}

export type TipArt = 'indica' | 'respira' | 'divano' | 'telecomando' | 'suda';

export interface Tip {
  text: string;
  art: TipArt;
  /** Senza: il consiglio vale sempre. */
  when?: (settings: TipSettings) => boolean;
}

const tip = (art: TipArt, text: string, when?: Tip['when']): Tip => ({
  art,
  text,
  ...(when && { when }),
});

export const USEFUL_TIPS: readonly Tip[] = [
  tip('indica', 'Serie finita prima? Tocca lo schermo e vai avanti.'),
  tip('indica', 'Riposo troppo lungo? Saltalo col tasto in basso a destra.'),
  tip('respira', 'Ti serve fiato? Metti in pausa, qui nessuno ti giudica.'),
  tip(
    'indica',
    'Non guardare lo schermo: le ultime tre te le conta la voce.',
    ({ voice, rhythm }) => voice && rhythm !== 'off',
  ),
  tip(
    'indica',
    'Vuoi sentirle contare tutte? Impostazioni, scegli "Conta".',
    ({ voice, rhythm }) => voice && rhythm !== 'count',
  ),
  tip('respira', 'Nel riposo segui il cerchio: inspira, espira.'),
  tip('indica', 'Dubbi su un esercizio? In "Vedi esercizi" trovi come si fa.'),
  tip('suda', 'Troppo duro? In "Vedi esercizi" scegli la versione più facile.'),
  tip(
    'indica',
    'Troppo facile? Alza il livello nelle Impostazioni.',
    ({ level }) => level !== LEVELS.at(-1),
  ),
  tip('indica', 'Hai poco tempo? Nella Home trascina il colore e scegli i minuti.'),
  tip('indica', 'Giri e riposi si cambiano prima di iniziare.'),
  tip('indica', "Niente internet? L'app funziona lo stesso, anche in cantina."),
];

export const FUNNY_TIPS: readonly Tip[] = [
  tip('divano', 'Il divano ti aspetta. Lascialo aspettare.'),
  tip('telecomando', 'In questo momento un pigrone sta cercando il telecomando.'),
  tip('divano', 'Il pigrone comincia lunedì. Tu hai già cominciato.'),
  tip('divano', 'Cercare le ciabatte non vale come riscaldamento.'),
  tip('telecomando', 'Sollevare il telecomando non conta come serie.'),
  tip('divano', 'Il pigrone ha appena detto "ancora cinque minuti".'),
  tip('suda', 'Il frigo non scappa. Tu, per ora, nemmeno.'),
  tip('divano', "Hai aperto l'app: il pigrone si è fermato molto prima."),
  tip('indica', 'Niente scuse: il tappetino ti ha già visto.'),
  tip('suda', "L'omino non si stanca mai. Però lui non ha i muscoli."),
  tip('suda', "Tra poco suderai. Il divano ringrazia per l'assenza."),
  tip('divano', 'Anche oggi il pigrone si allena: a sbadigliare.'),
];

/**
 * La frase per chi ha già avviato `starts` allenamenti con i consigli accesi; `null`: nessuna.
 * Nei primi 6: utile, utile, scherzosa, due volte. Poi solo ai dispari, alternando i tipi.
 */
export function tipFor(starts: number, settings: TipSettings): Tip | null {
  if (starts >= 6 && starts % 2 === 0) return null;
  let funny: boolean;
  /** Quante cartoline dello stesso tipo sono già uscite. */
  let shown: number;
  if (starts < 6) {
    funny = starts % 3 === 2;
    shown = funny ? Math.floor(starts / 3) : starts - Math.floor(starts / 3);
  } else {
    /** Posizione tra le cartoline dal settimo allenamento in poi. */
    const later = (starts - 7) / 2;
    funny = later % 2 === 1;
    // Nei primi 6 sono uscite 4 utili e 2 scherzose.
    shown = (funny ? 2 : 4) + Math.floor(later / 2);
  }
  const list = (funny ? FUNNY_TIPS : USEFUL_TIPS).filter((t) => t.when?.(settings) ?? true);
  return list[shown % list.length]!;
}
