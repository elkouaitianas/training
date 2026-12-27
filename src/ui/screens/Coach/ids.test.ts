import { describe, expect, it } from 'vitest';
import { CATALOG } from '../../../content';
import { coachIdOf, coachOffered, COUNTED, COUNTED_IDS } from './ids';

describe('tabella del Coach (T-935)', () => {
  it('solo squat, flessioni e gli affondi provati', () => {
    expect(COUNTED).toEqual({
      squat: 'squat',
      flessioni: 'flessioni',
      affondi: 'affondi',
      'affondi-sul-posto': 'affondi',
    });
    expect(COUNTED_IDS).toEqual(Object.keys(COUNTED));
    for (const id of COUNTED_IDS) expect(CATALOG.exercises[id]).toBeDefined();
  });

  it.each(['affondi-saltati', 'ponte-glutei', 'flessioni-sulle-ginocchia', 'toString', 'x'])(
    '%s non è mai contato',
    (id) => expect(coachIdOf(id)).toBeUndefined(),
  );

  it.each(['gambe-base', 'circuito-classico'])('%s solo a livello intermedio', (id) => {
    const workout = CATALOG.workouts.find((w) => w.id === id)!;
    expect(coachOffered({ ...workout, level: 'intermedio' })).toBe(true);
    expect(coachOffered({ ...workout, level: 'principiante' })).toBe(false);
    expect(coachOffered({ ...workout, level: 'avanzato' })).toBe(false);
    expect(coachOffered({ ...workout, id: 'altro', level: 'intermedio' })).toBe(false);
  });
});
