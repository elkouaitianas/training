import { useRef, useState } from 'react';
import type { ImportResult, Settings, ThemeChoice } from '../../../storage';
import { TopBar } from '../../components';
import '../Home/chips.css';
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
  ['auto', 'Automatico'],
  ['light', 'Chiaro'],
  ['dark', 'Scuro'],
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

/** Impostazioni nello stile "Il livello" (D-068). Il livello arriva con T-913. */
export function SettingsScreen({
  settings,
  onChange,
  onExport,
  onImport,
  onBack,
}: SettingsScreenProps) {
  return (
    <main className="l-page l-empty">
      <TopBar title="Impostazioni" onBack={onBack} />
      {settings && (
        <>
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
          <Backup onExport={onExport} onImport={onImport} />
        </>
      )}
    </main>
  );
}
