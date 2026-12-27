// Il Coach non è ancora per tutti (T-935): si scopre con `?coach=1` e la scelta resta su questo
// dispositivo, fuori dal backup. `?coach=0` la toglie.
const KEY = 'coach';

export function readCoachFlag(
  search: string = location.search,
  storage: () => Storage = () => localStorage,
): boolean {
  const asked = new URLSearchParams(search).get('coach');
  try {
    if (asked === '1') storage().setItem(KEY, '1');
    if (asked === '0') storage().removeItem(KEY);
    return storage().getItem(KEY) === '1';
  } catch {
    // Senza salvataggio vale solo l'indirizzo.
    return asked === '1';
  }
}
