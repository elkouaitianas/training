export const WEEKDAYS = [
  'Lunedì',
  'Martedì',
  'Mercoledì',
  'Giovedì',
  'Venerdì',
  'Sabato',
  'Domenica',
] as const;

const ORDINALS = [
  'Primo',
  'Secondo',
  'Terzo',
  'Quarto',
  'Quinto',
  'Sesto',
  'Settimo',
  'Ottavo',
  'Nono',
  'Decimo',
] as const;

/** "Terzo della settimana"; oltre il decimo, "11 allenamenti questa settimana". */
export function ordinalText(count: number): string {
  const word = ORDINALS[count - 1];
  return word ? `${word} della settimana` : `${count} allenamenti questa settimana`;
}

const many = (n: number, one: string, other: string) => `${n} ${n === 1 ? one : other}`;

/** "5 giri, 20 esercizi". */
export function countsText(rounds: number, exercises: number): string {
  return `${many(rounds, 'giro', 'giri')}, ${many(exercises, 'esercizio', 'esercizi')}`;
}
