import { useRef, useState } from 'react';
import { LEVELS } from '../../../domain/model';
import type { Catalog } from '../../../domain/model';
import type { Rhythm } from '../../../feedback';
import type { ImportResult, Settings, ThemeChoice } from '../../../storage';
import { LEVEL_NAMES, TopBar } from '../../components';
import '../Home/chips.css';
import './settings.css';

export interface SettingsScreenProps {
  settings: Settings;
  /** Per i nomi delle scelte personali. */
  catalog: Catalog;
  onChange: (patch: Partial<Settings>) => void;
  onExport: () => Promise<string>;
  onImport: (json: string) => Promise<ImportResult>;
  onBack: () => void;
}

const THEMES: [ThemeChoice, string][] = [
  ['auto', 'Automatico'],
  ['light', 'Chiaro'],
  ['dark', 'Scuro'],
];

const RHYTHM_CHOICES: [Rhythm, string, string][] = [
  ['wave', 'Onda', 'Una nota scende e sale con il corpo. La voce dice le ultime tre.'],
  ['breath', 'Respiro', 'Inspiri quando scendi, espiri quando sali. Voce sulle ultime tre.'],
  ['beat', 'Battito', 'Un colpo grave in basso, uno acuto in alto. Voce sulle ultime tre.'],
  ['count', 'Conta', 'La voce dice le ripetizioni che restano. Nessun altro suono.'],
  ['off', 'Come prima', 'Nessun ritmo: solo i segnali di sempre.'],
];

const SWITCHES = [
  ['sound', 'Suoni'],
  ['voice', 'Voce'],
  ['vibration', 'Vibrazione'],
] as const;

interface Message {
  error: boolean;
  text: string;
}

function download(json: string): void {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `home-workout-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

/** Esporta e importa il backup. L'importazione chiede conferma. */
function Backup({ onExport, onImport }: Pick<SettingsScreenProps, 'onExport' | 'onImport'>) {
  const input = useRef<HTMLInputElement>(null);
  /** File scelto, in attesa di conferma. */
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const importButton = useRef<HTMLButtonElement>(null);
  /** Chiude la conferma: il fuoco torna dove è partita. */
  const dismiss = () => {
    setFile(null);
    importButton.current!.focus();
  };

  const exportFile = async () => {
    setFile(null);
    setMessage(null);
    try {
      download(await onExport());
    } catch {
      setMessage({ error: true, text: 'Esportazione non riuscita.' });
    }
  };

  const importFile = async (chosen: File) => {
    dismiss();
    try {
      const result = await onImport(await chosen.text());
      setMessage(
        result.ok
          ? { error: false, text: 'Backup importato.' }
          : { error: true, text: result.error },
      );
    } catch {
      setMessage({ error: true, text: 'Importazione non riuscita.' });
    }
  };

  return (
    <section className="backup" aria-label="Backup">
      <h2 className="set-title">Backup</h2>
      <div className="backup-actions">
        <button type="button" className="level-chip" onClick={exportFile}>
          Esporta backup
        </button>
        <button
          type="button"
          ref={importButton}
          className="level-chip"
          onClick={() => input.current!.click()}
        >
          Importa backup
        </button>
      </div>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        aria-label="File di backup"
        hidden
        onChange={(event) => {
          setMessage(null);
          setFile(event.target.files?.[0] ?? null);
          // Lo stesso file si può scegliere di nuovo.
          event.target.value = '';
        }}
      />
      {file && (
        <div className="confirm" role="group" aria-label="Conferma importazione">
          <p>L'importazione sostituisce tutti i dati. Importare «{file.name}»?</p>
          <div className="backup-actions">
            <button type="button" className="level-chip" autoFocus onClick={dismiss}>
              Annulla
            </button>
            <button
              type="button"
              className="level-chip backup-yes"
              onClick={() => importFile(file)}
            >
              Sì, importa
            </button>
          </div>
        </div>
      )}
      {message && <p role={message.error ? 'alert' : 'status'}>{message.text}</p>}
    </section>
  );
}

/** Livello generale e scelte personali, ciascuna annullabile (REQ-SET-01, REQ-LEV-02). */
function Levels({
  settings,
  catalog,
  onChange,
}: {
  settings: Settings;
  catalog: Catalog;
  onChange: SettingsScreenProps['onChange'];
}) {
  const section = useRef<HTMLElement>(null);
  // Gli id di altre versioni del catalogo non si mostrano e non si cancellano.
  const known = settings.chosen.filter((id) => Object.hasOwn(catalog, id));
  /** Toglie `ids`; il fuoco va sull'annulla vicino, altrimenti sul livello. */
  const undo = (ids: readonly string[], index: number) => {
    const buttons = [...section.current!.querySelectorAll<HTMLElement>('.set-undo')];
    // "Annulla tutte" passa -2: nessun vicino.
    const near = buttons[index + 1] ?? buttons[index - 1];
    (near ?? section.current!.querySelector<HTMLElement>('[aria-pressed="true"]')!).focus();
    onChange({ chosen: settings.chosen.filter((id) => !ids.includes(id)) });
  };
  return (
    <section ref={section}>
      <h2 className="set-title">Livello</h2>
      <div className="set-chips" role="group" aria-label="Livello">
        {LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            className="level-chip"
            aria-pressed={level === settings.level}
            onClick={() => level !== settings.level && onChange({ level })}
          >
            {LEVEL_NAMES[level]}
          </button>
        ))}
      </div>
      {known.length > 0 && (
        <>
          <h3 className="set-sub">Scelte personali</h3>
          <ul>
            {known.map((id, index) => (
              <li key={id} className="set-choice">
                <span>{catalog[id]!.name}</span>
                <button
                  type="button"
                  className="level-chip set-undo"
                  aria-label={`Annulla ${catalog[id]!.name}`}
                  onClick={() => undo([id], index)}
                >
                  Annulla
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="level-chip set-all" onClick={() => undo(known, -2)}>
            Annulla tutte
          </button>
        </>
      )}
    </section>
  );
}

/** Impostazioni nello stile "Il livello" (D-068). */
export function SettingsScreen({
  settings,
  catalog,
  onChange,
  onExport,
  onImport,
  onBack,
}: SettingsScreenProps) {
  return (
    <main className="l-page l-empty">
      <TopBar title="Impostazioni" onBack={onBack} />
      <Levels settings={settings} catalog={catalog} onChange={onChange} />
      <section>
        <h2 className="set-title">Tema</h2>
        <div className="set-chips" role="group" aria-label="Tema">
          {THEMES.map(([value, name]) => (
            <button
              key={value}
              type="button"
              className="level-chip"
              aria-pressed={value === settings.theme}
              onClick={() => onChange({ theme: value })}
            >
              {name}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h2 className="set-title">Durante l’allenamento</h2>
        {SWITCHES.map(([key, name]) => (
          <button
            key={key}
            type="button"
            className="switch"
            role="switch"
            aria-checked={settings[key]}
            onClick={() => onChange({ [key]: !settings[key] })}
          >
            {name}
            <i aria-hidden="true" />
          </button>
        ))}
      </section>
      <section>
        <h2 className="set-title">Ritmo delle ripetizioni</h2>
        <div role="group" aria-label="Ritmo delle ripetizioni">
          {RHYTHM_CHOICES.map(([value, name, text]) => (
            <div key={value} className="set-rhythm">
              <button
                type="button"
                className="level-chip"
                aria-pressed={value === settings.rhythm}
                aria-describedby={`rhythm-${value}`}
                onClick={() => onChange({ rhythm: value })}
              >
                {name}
              </button>
              <p id={`rhythm-${value}`}>{text}</p>
            </div>
          ))}
        </div>
      </section>
      <Backup onExport={onExport} onImport={onImport} />
    </main>
  );
}
