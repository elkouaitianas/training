import { useRef, useState } from 'react';
import type { ImportResult, Settings, ThemeChoice } from '../../../storage';
import { BackButton } from '../Home';
import './settings.css';

export interface SettingsScreenProps {
  /** `null` finché le impostazioni salvate non sono lette. */
  settings: Settings | null;
  onChange: (patch: Partial<Settings>) => void;
  onExport: () => Promise<string>;
  onImport: (json: string) => Promise<ImportResult>;
  onBack: () => void;
}

const THEMES: [ThemeChoice, string][] = [
  ['dark', 'Scuro'],
  ['light', 'Chiaro'],
  ['auto', 'Automatico'],
];

const SWITCHES: [Exclude<keyof Settings, 'theme'>, string][] = [
  ['sound', 'Suoni'],
  ['voice', 'Voce'],
  ['vibration', 'Vibrazione'],
];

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
    setFile(null);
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
        <button type="button" className="second" onClick={exportFile}>
          Esporta backup
        </button>
        <button type="button" className="second" onClick={() => input.current!.click()}>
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
            <button type="button" className="second" autoFocus onClick={() => setFile(null)}>
              Annulla
            </button>
            <button type="button" className="second strong" onClick={() => importFile(file)}>
              Sì, importa
            </button>
          </div>
        </div>
      )}
      {message && <p role={message.error ? 'alert' : 'status'}>{message.text}</p>}
    </section>
  );
}

/** Impostazioni della bozza approvata (D-062). */
export function SettingsScreen({
  settings,
  onChange,
  onExport,
  onImport,
  onBack,
}: SettingsScreenProps) {
  return (
    <main className="home">
      <div className="ask-bar">
        <BackButton onClick={onBack} />
        <h1 className="ask-title">Impostazioni</h1>
      </div>
      {settings && (
        <div className="settings">
          <section className="theme-choice">
            <h2 className="set-title">Tema</h2>
            <div className="segment" role="group" aria-label="Tema">
              {THEMES.map(([value, name]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={value === settings.theme}
                  onClick={() => onChange({ theme: value })}
                >
                  {name}
                </button>
              ))}
            </div>
          </section>
          <div className="switches">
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
          </div>
          <Backup onExport={onExport} onImport={onImport} />
        </div>
      )}
    </main>
  );
}
