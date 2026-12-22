import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FixturePage } from '../screens/Run/fixtures';
import { Level } from './Level';

const layers = (container: HTMLElement) => ({
  empty: container.querySelector<HTMLElement>('.l-empty')!,
  full: container.querySelector<HTMLElement>('.l-full')!,
});

const marked = (container: HTMLElement) => [...container.querySelectorAll('[data-l-focus]')];

it.each([
  [0, 'inset(100% 0px 0px)'],
  [0.25, 'inset(75% 0px 0px)'],
  [0.5, 'inset(50% 0px 0px)'],
  [1, 'inset(0% 0px 0px)'],
  [-0.3, 'inset(100% 0px 0px)'],
  [1.4, 'inset(0% 0px 0px)'],
  [Number.NaN, 'inset(100% 0px 0px)'],
])('REQ-RUN-18: value %s ritaglia lo strato pieno con %s', (value, clipPath) => {
  const { container } = render(
    <Level value={value} tone="work">
      <p>20</p>
    </Level>,
  );
  expect(layers(container).full.style.clipPath).toBe(clipPath);
  expect(layers(container).empty.style.clipPath).toBe('');
});

it('REQ-RUN-18, REQ-UI-01: due strati uguali, il vuoto sotto, con lo stesso tono', () => {
  const { container, rerender } = render(
    <Level value={0.5} tone="work">
      <p>20</p>
    </Level>,
  );
  const { empty, full } = layers(container);
  expect([...empty.parentElement!.children]).toEqual([empty, full]);
  expect(empty.parentElement).toHaveClass('level');
  expect(full.innerHTML).toBe(empty.innerHTML);
  for (const tone of ['work', 'rest'] as const) {
    rerender(
      <Level value={0.5} tone={tone}>
        <p>20</p>
      </Level>,
    );
    expect(empty).toHaveAttribute('data-tone', tone);
    expect(full).toHaveAttribute('data-tone', tone);
  }
});

it('REQ-NFR-05: un solo pulsante accessibile e il clic arriva una volta', async () => {
  const click = vi.fn();
  const { container } = render(
    <Level value={1} tone="work">
      <button type="button" onClick={click}>
        Pausa
      </button>
    </Level>,
  );
  const { empty, full } = layers(container);
  expect(full).toHaveAttribute('inert');
  expect(full).toHaveAttribute('aria-hidden', 'true');
  expect(empty).not.toHaveAttribute('inert');
  expect(empty).not.toHaveAttribute('aria-hidden');
  expect(screen.getAllByRole('button')).toEqual([empty.querySelector('button')]);
  await userEvent.click(screen.getByRole('button', { name: 'Pausa' }));
  expect(click).toHaveBeenCalledTimes(1);
});

it('REQ-RUN-18: cambiare value non ridisegna né ricrea i figli', () => {
  const renders = vi.fn();
  function Child() {
    renders();
    return <p>20</p>;
  }
  const children = <Child />;
  const { container, rerender } = render(
    <Level value={1} tone="work">
      {children}
    </Level>,
  );
  const before = [...container.querySelectorAll('p')];
  renders.mockClear();
  rerender(
    <Level value={0.4} tone="work">
      {children}
    </Level>,
  );
  expect(layers(container).full.style.clipPath).toBe('inset(60% 0px 0px)');
  expect(renders).not.toHaveBeenCalled();
  const after = [...container.querySelectorAll('p')];
  expect(after).toHaveLength(2);
  after.forEach((node, i) => expect(node).toBe(before[i]));
});

const controls = (
  <>
    <h1>Squat</h1>
    <div>
      <button type="button">Pausa</button>
      <button type="button">Salta</button>
    </div>
  </>
);

it('REQ-NFR-05: il contorno del fuoco da tastiera passa al gemello, uno alla volta', async () => {
  const user = userEvent.setup();
  const { container } = render(
    <>
      <Level value={1} tone="work">
        {controls}
      </Level>
      <button type="button">Fuori</button>
    </>,
  );
  const [pause, skip] = [...layers(container).full.querySelectorAll('button')];
  expect(marked(container)).toEqual([]);
  await user.tab();
  expect(marked(container)).toEqual([pause]);
  await user.tab();
  expect(marked(container)).toEqual([skip]);
  // jsdom non salta lo strato `inert` con Tab: l'uscita si prova con focus().
  act(() => screen.getByRole('button', { name: 'Fuori' }).focus());
  expect(marked(container)).toEqual([]);
});

it('REQ-NFR-05: il fuoco dato da codice si riporta subito e sparisce quando esce', () => {
  const { container } = render(
    <>
      <Level value={1} tone="work">
        {controls}
      </Level>
      <button type="button">Fuori</button>
    </>,
  );
  act(() => screen.getByRole('button', { name: 'Salta' }).focus());
  expect(marked(container)).toEqual([layers(container).full.querySelectorAll('button')[1]]);
  act(() => screen.getByRole('button', { name: 'Fuori' }).focus());
  expect(marked(container)).toEqual([]);
});

it('REQ-NFR-05: senza :focus-visible niente contorno; un tasto lo fa comparire', () => {
  const { container } = render(
    <Level value={1} tone="work">
      {controls}
    </Level>,
  );
  const pause = screen.getByRole<HTMLButtonElement>('button', { name: 'Pausa' });
  let visible = false;
  const matches = pause.matches.bind(pause);
  pause.matches = ((selector: string) =>
    selector === ':focus-visible' ? visible : matches(selector)) as typeof pause.matches;
  act(() => pause.focus());
  expect(marked(container)).toEqual([]);
  visible = true;
  fireEvent.keyUp(pause, { key: 'Shift' });
  expect(marked(container)).toEqual([layers(container).full.querySelector('button')]);
});

it('REQ-NFR-05: se i figli cambiano con il fuoco fermo, il contorno resta sull’elemento', async () => {
  const view = (first: boolean) => (
    <Level value={1} tone="work">
      {first && (
        <button key="nuovo" type="button">
          Nuovo
        </button>
      )}
      <button key="pausa" type="button">
        Pausa
      </button>
    </Level>
  );
  const { container, rerender } = render(view(false));
  await userEvent.tab();
  rerender(view(true));
  expect(marked(container).map((el) => el.textContent)).toEqual(['Pausa']);
  expect(marked(container)[0]!.closest('.l-full')).not.toBeNull();
});

it.each(['pointerUp', 'pointerCancel'] as const)(
  'REQ-NFR-05: la pressione passa al gemello e finisce con %s',
  (end) => {
    const { container } = render(
      <Level value={1} tone="work">
        {controls}
      </Level>,
    );
    const pressed = () => [...container.querySelectorAll('[data-l-press]')];
    const twin = layers(container).full.querySelectorAll('button')[1]!;
    const skip = screen.getByRole('button', { name: 'Salta' });
    fireEvent.pointerDown(skip);
    expect(pressed()).toEqual([twin]);
    // Il rilascio può arrivare ovunque.
    fireEvent[end](document.body);
    expect(pressed()).toEqual([]);
    fireEvent.pointerDown(skip);
    expect(pressed()).toEqual([twin]);
  },
);

it('REQ-NFR-05: il rilascio conta anche se qualcuno ferma l’evento, e toglie gli ascoltatori', () => {
  const abort = vi.spyOn(AbortController.prototype, 'abort');
  const { container } = render(
    <>
      <Level value={1} tone="work">
        {controls}
      </Level>
      <p>Fuori</p>
    </>,
  );
  const outside = screen.getByText('Fuori');
  outside.addEventListener('pointerup', (event) => event.stopPropagation());
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Salta' }));
  fireEvent.pointerUp(outside);
  expect(container.querySelector('[data-l-press]')).toBeNull();
  expect(abort).toHaveBeenCalled();
  abort.mockRestore();
});

it('REQ-NFR-05: il tocco su un’icona segna il pulsante; fuori dai pulsanti niente', () => {
  const { container } = render(
    <Level value={1} tone="work">
      <div>
        <h1>Squat</h1>
        <button type="button" aria-label="Pausa">
          <svg>
            <rect />
          </svg>
        </button>
      </div>
    </Level>,
  );
  const { empty, full } = layers(container);
  fireEvent.pointerDown(empty.querySelector('h1')!);
  expect(container.querySelector('[data-l-press]')).toBeNull();
  fireEvent.pointerDown(empty.querySelector('rect')!);
  expect(container.querySelector('[data-l-press]')).toBe(full.querySelector('button'));
});

it('REQ-RUN-18: la pagina di prova passa value e tono al Livello, e conta i tocchi', async () => {
  history.replaceState(null, '', '?fixture=level&value=0.8&tone=rest');
  const { container, unmount } = render(<FixturePage name="level" />);
  expect(layers(container).full.style.clipPath).toMatch(
    /^inset\(19\.9+\d*% 0px 0px\)$|^inset\(20% 0px 0px\)$/,
  );
  expect(layers(container).empty).toHaveAttribute('data-tone', 'rest');
  await userEvent.click(screen.getByRole('button', { name: 'Pausa' }));
  expect(container.querySelector('output')).toHaveTextContent('Tocchi: 1');
  unmount();
});

it('REQ-RUN-18: con animate la pagina di prova cambia value a ogni fotogramma', () => {
  history.replaceState(null, '', '?fixture=level&animate');
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (step: FrameRequestCallback) => frames.push(step));
  const cancel = vi.fn();
  vi.stubGlobal('cancelAnimationFrame', cancel);
  const { container, unmount } = render(<FixturePage name="level" />);
  const { full, empty } = layers(container);
  expect(empty).toHaveAttribute('data-tone', 'work');
  expect(full.style.clipPath).toBe('inset(50% 0px 0px)');
  act(() => frames.at(-1)!(1000));
  expect(full.style.clipPath).toBe('inset(75% 0px 0px)');
  act(() => frames.at(-1)!(7000));
  expect(full.style.clipPath).toBe('inset(25% 0px 0px)');
  unmount();
  expect(cancel).toHaveBeenCalled();
  vi.unstubAllGlobals();
  history.replaceState(null, '', '/');
});
