import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createSettingsRepo,
  DEFAULT_SETTINGS,
  openDatabase,
  type ImportResult,
  type Settings,
} from '../../../storage';
import { CATALOG } from '../../../content';
import { SettingsScreen, type SettingsScreenProps } from './SettingsScreen';

const repo = createSettingsRepo(openDatabase('settings-screen'));
const blobs: Blob[] = [];
const downloads: [string, string][] = [];

beforeEach(async () => {
  await repo.update(DEFAULT_SETTINGS);
  blobs.length = 0;
  downloads.length = 0;
  URL.createObjectURL = vi.fn((blob) => `blob:${blobs.push(blob as Blob)}`);
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push([this.download, this.getAttribute('href')!]);
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function show(props: Partial<SettingsScreenProps> = {}) {
  const all: SettingsScreenProps = {
    settings: DEFAULT_SETTINGS,
    catalog: CATALOG.exercises,
    onChange: vi.fn(),
    onExport: vi.fn(() => Promise.resolve('{}')),
    onImport: vi.fn((): Promise<ImportResult> => Promise.resolve({ ok: true, historyCount: 0 })),
    onBack: vi.fn(),
    ...props,
  };
  render(<SettingsScreen {...all} />);
  return all;
}
const button = (name: string) => screen.getByRole('button', { name });
const toggle = (name: string) => screen.getByRole('switch', { name });
const input = () => screen.getByLabelText<HTMLInputElement>('File di backup');
const file = (text = '{"a":1}') => new File([text], 'dati.json', { type: 'application/json' });
const choose = (chosen: File = file()) =>
  fireEvent.change(input(), { target: { files: [chosen] } });
const confirm = () =>
  act(async () => {
    fireEvent.click(button('Sì, importa'));
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

describe('Impostazioni', () => {
  it('REQ-SET-01 / REQ-AUD-04 / REQ-UI-01: ogni scelta si applica subito e viene salvata', async () => {
    let saved = Promise.resolve<Settings>(DEFAULT_SETTINGS);
    function Saved() {
      const [settings, setSettings] = useState(DEFAULT_SETTINGS);
      return (
        <SettingsScreen
          settings={settings}
          catalog={CATALOG.exercises}
          onChange={(patch) => {
            setSettings({ ...settings, ...patch });
            saved = repo.update(patch);
          }}
          onExport={vi.fn()}
          onImport={vi.fn()}
          onBack={vi.fn()}
        />
      );
    }
    render(<Saved />);
    for (const [name, key] of [
      ['Suoni', 'sound'],
      ['Voce', 'voice'],
      ['Vibrazione', 'vibration'],
      ['Consigli', 'tips'],
    ] as const) {
      expect(toggle(name)).toHaveAttribute('aria-checked', 'true');
      for (const on of [false, true, false]) {
        fireEvent.click(toggle(name));
        expect(toggle(name)).toHaveAttribute('aria-checked', String(on));
        expect((await saved)[key]).toBe(on);
      }
    }
    expect(button('Automatico')).toHaveAttribute('aria-pressed', 'true');
    for (const [name, theme] of [
      ['Scuro', 'dark'],
      ['Chiaro', 'light'],
      ['Automatico', 'auto'],
    ] as const) {
      fireEvent.click(button(name));
      expect(button(name)).toHaveAttribute('aria-pressed', 'true');
      // Un livello, un tema e un conto.
      expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(3);
      expect((await saved).theme).toBe(theme);
    }
    expect(await repo.get()).toEqual({
      level: 'principiante',
      chosen: [],
      theme: 'auto',
      sound: false,
      voice: false,
      vibration: false,
      rhythm: 'last',
      tips: false,
      tipStarts: 0,
    });
  });

  it('REQ-UI-02 / REQ-SET-01: Livello, Tema, Durante l’allenamento, Backup', () => {
    show();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Livello',
      'Tema',
      'Durante l’allenamento',
      'Conto delle ripetizioni',
      'Backup',
    ]);
    const theme = screen.getByRole('group', { name: 'Tema' });
    expect([...theme.querySelectorAll('button')].map((b) => b.textContent)).toEqual([
      'Automatico',
      'Chiaro',
      'Scuro',
    ]);
    // Senza scelte la parte delle scelte non compare.
    expect(screen.queryByText(/scelte personali|annulla/i)).toBeNull();
  });

  it('REQ-AUD-06 / REQ-SET-01: tre modi di contare con spiegazione, uno solo scelto', () => {
    const { onChange } = show();
    const group = screen.getByRole('group', { name: 'Conto delle ripetizioni' });
    const choices = [...group.querySelectorAll('button')];
    expect(choices.map((b) => b.textContent)).toEqual(['Ultime tre', 'Conta', 'Come prima']);
    expect(choices.map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
    for (const [i, text] of [
      'La voce dice tre, due, ultima.',
      'La voce dice tutte le ripetizioni.',
      'Tre colpi alla fine, senza voce.',
    ].entries()) {
      expect(choices[i]).toHaveAccessibleDescription(text);
    }
    for (const [name, rhythm] of [
      ['Conta', 'count'],
      ['Come prima', 'off'],
      ['Ultime tre', 'last'],
    ] as const) {
      fireEvent.click(button(name));
      expect(onChange).toHaveBeenLastCalledWith({ rhythm });
    }
  });

  it('REQ-SET-01: Indietro funziona', () => {
    const { onBack } = show();
    fireEvent.click(button('Indietro'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('REQ-DATA-02: Esporta scarica il file JSON', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-22T10:00:00Z'));
    show();
    await act(async () => fireEvent.click(button('Esporta backup')));
    expect(downloads).toEqual([['home-workout-backup-2026-12-22.json', 'blob:1']]);
    expect(blobs[0]!.type).toBe('application/json');
    expect(await blobs[0]!.text()).toBe('{}');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:1');
  });

  it('REQ-DATA-02: un errore di esportazione si vede e sparisce al tentativo dopo', async () => {
    const onExport = vi.fn().mockRejectedValueOnce(new Error('no')).mockResolvedValue('{}');
    show({ onExport });
    await act(async () => fireEvent.click(button('Esporta backup')));
    expect(screen.getByRole('alert')).toHaveTextContent('Esportazione non riuscita.');
    await act(async () => fireEvent.click(button('Esporta backup')));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('REQ-DATA-02: Importa apre la scelta del file e chiede conferma', async () => {
    const { onImport } = show();
    const open = vi.spyOn(input(), 'click');
    fireEvent.click(button('Importa backup'));
    expect(open).toHaveBeenCalledTimes(1);
    expect(input().accept).toContain('.json');
    // Il campo si svuota: lo stesso file si può scegliere di nuovo.
    const emptied = vi.fn();
    Object.defineProperty(input(), 'value', { get: () => '', set: emptied });
    choose();
    expect(emptied).toHaveBeenCalledWith('');
    expect(screen.getByText(/sostituisce tutti i dati.*dati\.json/)).toBeInTheDocument();
    expect(button('Annulla')).toHaveFocus();
    expect(onImport).not.toHaveBeenCalled();
    fireEvent.click(button('Annulla'));
    expect(screen.queryByRole('button', { name: 'Sì, importa' })).toBeNull();
    expect(onImport).not.toHaveBeenCalled();
    expect(button('Importa backup')).toHaveFocus();

    choose();
    await confirm();
    expect(onImport).toHaveBeenCalledExactlyOnceWith('{"a":1}');
    expect(button('Importa backup')).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('Backup importato.');
    expect(screen.queryByRole('button', { name: 'Sì, importa' })).toBeNull();
    // Un nuovo file toglie il messaggio precedente.
    choose();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('REQ-DATA-02: scelta del file annullata non chiede conferma', () => {
    show();
    fireEvent.change(input(), { target: { files: [] } });
    expect(screen.queryByRole('button', { name: 'Sì, importa' })).toBeNull();
  });

  it.each([
    [
      () => Promise.resolve<ImportResult>({ ok: false, error: 'Il file non è un JSON valido.' }),
      'Il file non è un JSON valido.',
    ],
    [() => Promise.reject(new Error('no')), 'Importazione non riuscita.'],
  ])("REQ-DATA-02: mostra l'errore dell'import (%#)", async (onImport, text) => {
    show({ onImport });
    choose();
    await confirm();
    expect(screen.getByRole('alert')).toHaveTextContent(text);
    expect(screen.queryByRole('status')).toBeNull();
    await act(async () => fireEvent.click(button('Esporta backup')));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('REQ-DATA-02: Esporta annulla la conferma aperta', async () => {
    show();
    choose();
    await act(async () => fireEvent.click(button('Esporta backup')));
    expect(screen.queryByRole('button', { name: 'Sì, importa' })).toBeNull();
  });
});

describe('Impostazioni: livello e scelte', () => {
  function Stateful({ initial }: { initial: Settings }) {
    const [settings, setSettings] = useState(initial);
    return (
      <>
        <output data-testid="saved">
          {settings.level}:{settings.chosen.join(',')}
        </output>
        <SettingsScreen
          settings={settings}
          catalog={CATALOG.exercises}
          onChange={(patch) => setSettings({ ...settings, ...patch })}
          onExport={vi.fn()}
          onImport={vi.fn()}
          onBack={vi.fn()}
        />
      </>
    );
  }
  const saved = () => screen.getByTestId('saved').textContent;
  const chosen = ['squat-con-salto', 'sconosciuto', 'plank', 'crunch'];
  const open = () => render(<Stateful initial={{ ...DEFAULT_SETTINGS, chosen }} />);
  const names = () =>
    [...document.querySelectorAll('.set-choice span')].map((el) => el.textContent);

  it('REQ-SET-01 / REQ-LEV-01: i tre livelli, con quello salvato; il cambio si applica', () => {
    render(<Stateful initial={DEFAULT_SETTINGS} />);
    const group = screen.getByRole('group', { name: 'Livello' });
    expect(
      [...group.querySelectorAll('button')].map((b) => [b.textContent, b.ariaPressed]),
    ).toEqual([
      ['Principiante', 'true'],
      ['Intermedio', 'false'],
      ['Avanzato', 'false'],
    ]);
    fireEvent.click(button('Avanzato'));
    expect(saved()).toBe('avanzato:');
    expect(button('Avanzato')).toHaveAttribute('aria-pressed', 'true');
  });

  it('REQ-SET-01: lo stesso livello non salva nulla', () => {
    const { onChange } = show();
    fireEvent.click(button('Principiante'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('REQ-LEV-02: elenca le scelte per nome e ignora gli id sconosciuti', () => {
    open();
    expect(names()).toEqual(['Squat con salto', 'Plank', 'Crunch']);
  });

  it('REQ-LEV-02: "Annulla" toglie una scelta; il fuoco va sulla vicina', () => {
    open();
    fireEvent.click(button('Annulla Plank'));
    expect(saved()).toBe('principiante:squat-con-salto,sconosciuto,crunch');
    expect(button('Annulla Crunch')).toHaveFocus();
    // Ultima della lista: la precedente.
    fireEvent.click(button('Annulla Crunch'));
    expect(button('Annulla Squat con salto')).toHaveFocus();
    fireEvent.click(button('Annulla Squat con salto'));
    expect(saved()).toBe('principiante:sconosciuto');
    expect(button('Principiante')).toHaveFocus();
    expect(screen.queryByText('Scelte personali')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Annulla tutte' })).toBeNull();
  });

  it('REQ-LEV-02: "Annulla tutte" toglie le scelte note; il fuoco va sul livello', () => {
    open();
    fireEvent.click(button('Annulla tutte'));
    expect(saved()).toBe('principiante:sconosciuto');
    expect(button('Principiante')).toHaveFocus();
  });
});
