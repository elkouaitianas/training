import { birdDog } from './bird-dog';
import { plankToccoSpalle } from './plank-tocco-spalle';
import { barchettaRaccolta } from './barchetta-raccolta';
import { vUpRaccolto } from './v-up-raccolto';
import { vUp } from './v-up';
import { marciaGinocchiaAlte } from './marcia-ginocchia-alte';
import { scalatoreAPassi } from './scalatore-a-passi';
import { burpeeAPassi } from './burpee-a-passi';
import { mezzaSpaccata } from './mezza-spaccata';
import { guerrieroIii } from './guerriero-iii';
import type { Exercise } from '../../domain/model/types';
import { flessioni } from './flessioni';
import { flessioniSulleGinocchia } from './flessioni-sulle-ginocchia';
import { flessioniAPiramide } from './flessioni-a-piramide';
import { superman } from './superman';
import { squat } from './squat';
import { affondi } from './affondi';
import { ponteGlutei } from './ponte-glutei';
import { ponteSuUnaGamba } from './ponte-su-una-gamba';
import { sollevamentiSuiPolpacci } from './sollevamenti-sui-polpacci';
import { squatConSalto } from './squat-con-salto';
import { flessioniLenteInDiscesa } from './flessioni-lente-in-discesa';
import { flessioniInAvanti } from './flessioni-in-avanti';
import { nuotoDaProni } from './nuoto-da-proni';
import { plankInverso } from './plank-inverso';
import { affondiSulPosto } from './affondi-sul-posto';
import { affondiSaltati } from './affondi-saltati';
import { squatDelGambero } from './squat-del-gambero';
import { staccoSuUnaGamba } from './stacco-su-una-gamba';
import { camminataDeiTalloni } from './camminata-dei-talloni';
import { polpacciSuUnaGamba } from './polpacci-su-una-gamba';
import { plank } from './plank';
import { crunch } from './crunch';
import { sollevamentoGambe } from './sollevamento-gambe';
import { deadBug } from './dead-bug';
import { barchetta } from './barchetta';
import { bicicletta } from './bicicletta';
import { skipAlto } from './skip-alto';
import { calciataAiGlutei } from './calciata-ai-glutei';
import { scalatore } from './scalatore';
import { burpee } from './burpee';
import { bruco } from './bruco';
import { gattoEMucca } from './gatto-e-mucca';
import { posizioneDelBambino } from './posizione-del-bambino';
import { caneATestaInGiu } from './cane-a-testa-in-giu';
import { cobra } from './cobra';
import { affondoBasso } from './affondo-basso';
import { cerchiConLeBraccia } from './cerchi-con-le-braccia';

/** Esercizi della v1 e aggiunte di M9 (REQ-EX-04). */
export const EXERCISES: readonly Exercise[] = [
  flessioni,
  flessioniSulleGinocchia,
  flessioniAPiramide,
  superman,
  squat,
  affondi,
  ponteGlutei,
  ponteSuUnaGamba,
  sollevamentiSuiPolpacci,
  squatConSalto,
  flessioniLenteInDiscesa,
  flessioniInAvanti,
  nuotoDaProni,
  plankInverso,
  affondiSulPosto,
  affondiSaltati,
  squatDelGambero,
  staccoSuUnaGamba,
  camminataDeiTalloni,
  polpacciSuUnaGamba,
  plank,
  crunch,
  sollevamentoGambe,
  deadBug,
  barchetta,
  bicicletta,
  skipAlto,
  calciataAiGlutei,
  scalatore,
  burpee,
  bruco,
  gattoEMucca,
  posizioneDelBambino,
  caneATestaInGiu,
  cobra,
  affondoBasso,
  cerchiConLeBraccia,
  birdDog,
  plankToccoSpalle,
  barchettaRaccolta,
  vUpRaccolto,
  vUp,
  marciaGinocchiaAlte,
  scalatoreAPassi,
  burpeeAPassi,
  mezzaSpaccata,
  guerrieroIii,
];

const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]));

/** L'esercizio con questo id, o `undefined`. */
export function exerciseById(id: string): Exercise | undefined {
  return BY_ID.get(id);
}
