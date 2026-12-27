// L'interruttore "Coach" in Prima della partenza (T-935). Il Coach si carica solo quando lo si
// accende: qui ci sono solo l'interruttore e le sue frasi.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CoachFailure, CoachSession, Preparing } from '../Coach/types';

export type CoachStatus = 'off' | 'preparing' | 'ready';

/** `app`: il codice del Coach non si è caricato, di solito perché l'app è cambiata online. */
type Problem = CoachFailure | 'app';

const PROBLEMS: Record<Problem, string> = {
  denied: 'Non hai dato il permesso di usare la fotocamera. Consentilo e riprova.',
  missing: 'Non trovo una fotocamera.',
  busy: 'La fotocamera è occupata. Chiudi l’altra app e riprova.',
  camera: 'La fotocamera non parte.',
  network: 'Non riesco a scaricare il Coach. Controlla la rete e riprova.',
  quota: 'Non c’è abbastanza spazio sul dispositivo. Libera spazio e riprova.',
  damaged: 'I file del Coach non tornano. Chiudi l’app, riaprila e riprova.',
  detector: 'Il rilevamento non parte. Chiudi l’app, riaprila e riprova.',
  lost: 'La fotocamera si è chiusa. Riprova.',
  app: 'Il Coach non si carica: forse l’app è cambiata. Chiudila, riaprila e riprova.',
};

const load = () => import('../Coach');

const megabytes = (bytes: number): number => Math.round(bytes / 1e6);

export function useCoachSwitch(loadCoach: typeof load = load) {
  const [status, setStatus] = useState<CoachStatus>('off');
  const [progress, setProgress] = useState<Preparing | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const session = useRef<CoachSession | null>(null);
  /** Cresce a ogni accensione e spegnimento: una preparazione superata non conta più. */
  const attempt = useRef(0);

  /** Il Coach è passato all'allenamento: i guasti li dice lui. */
  const handedOver = useRef(false);

  const release = useCallback(() => {
    attempt.current++;
    session.current?.dispose();
    session.current = null;
  }, []);
  useEffect(() => release, [release]);

  const turnOff = useCallback(() => {
    release();
    setStatus('off');
    setProblem(null);
  }, [release]);

  // Perso dopo "pronto": lo si dice e si può riprovare.
  useEffect(() => {
    const ready = session.current;
    if (status !== 'ready' || !ready) return;
    const check = () => {
      const { failure } = ready.getView() ?? {};
      if (!failure || handedOver.current) return;
      release();
      setStatus('off');
      setProblem(failure);
    };
    const unsubscribe = ready.subscribe(check);
    check();
    return unsubscribe;
  }, [status, release]);

  const turnOn = useCallback(async () => {
    release();
    const mine = attempt.current;
    setStatus('preparing');
    setProgress(null);
    setProblem(null);
    try {
      const { createCoachSession } = await loadCoach();
      if (mine !== attempt.current) return;
      const created = createCoachSession();
      session.current = created;
      await created.prepare((step) => mine === attempt.current && setProgress(step));
      if (mine === attempt.current) setStatus('ready');
    } catch (error) {
      if (mine !== attempt.current) return;
      release();
      setStatus('off');
      setProblem((error as { kind?: CoachFailure }).kind ?? 'app');
    }
  }, [release, loadCoach]);

  return {
    status,
    progress,
    problem,
    turnOn,
    turnOff,
    /** Il Coach pronto da passare all'allenamento. */
    /** Da qui il Coach è dell'allenamento. */
    take: (): CoachSession | undefined => {
      handedOver.current = !!session.current;
      return session.current ?? undefined;
    },
  };
}

export type CoachSwitchState = ReturnType<typeof useCoachSwitch>;

/** In orizzontale l'errore nasce sotto il bordo: va portato in vista. */
const reveal = (element: HTMLElement | null) => element?.scrollIntoView?.({ block: 'nearest' });

export function CoachSwitch({ status, progress, problem, turnOn, turnOff }: CoachSwitchState) {
  const on = status !== 'off';
  let step = 'Preparo il Coach…';
  if (progress?.stage === 'camera') step = 'Consenti l’uso della fotocamera.';
  if (progress?.stage === 'load') step = 'Preparo il rilevamento…';
  if (progress?.stage === 'download') {
    step = `Scarico il Coach: ${megabytes(progress.received)} di ${megabytes(progress.total)} MB`;
  }
  return (
    <div className="pre-coach">
      <div className="pre-coach-row">
        <span id="pre-coach-label">Coach</span>
        <button
          type="button"
          role="switch"
          className="pre-switch"
          aria-checked={on}
          aria-labelledby="pre-coach-label"
          aria-describedby="pre-coach-about"
          onClick={() => (on ? turnOff() : void turnOn())}
        >
          <span />
        </button>
      </div>
      <p id="pre-coach-about">
        Conta le ripetizioni con la fotocamera. La prima volta scarica circa 21 MB. Nessuna immagine
        è salvata o inviata.
      </p>
      <div role="status">
        {status === 'preparing' && <p>{step}</p>}
        {status === 'ready' && (
          <p className="pre-coach-ready">
            Coach pronto. Conta squat, affondi e flessioni: il resto va a tempo. Tieni il telefono
            in verticale e fermo.
          </p>
        )}
      </div>
      {status === 'preparing' && (
        <div className="pre-coach-wait">
          {progress?.stage === 'download' && (
            <progress
              aria-label="Scaricamento del Coach"
              max={progress.total}
              value={progress.received}
            />
          )}
          <button type="button" className="pre-coach-action" onClick={turnOff}>
            Annulla
          </button>
        </div>
      )}
      {problem && (
        <div className="pre-coach-wait" ref={reveal}>
          <p role="alert">{PROBLEMS[problem]} Puoi iniziare senza Coach.</p>
          <button type="button" className="pre-coach-action" onClick={() => void turnOn()}>
            Riprova
          </button>
        </div>
      )}
    </div>
  );
}
