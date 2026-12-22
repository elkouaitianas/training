import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TopBar } from './TopBar';

afterEach(cleanup);

describe('TopBar', () => {
  it('REQ-UI-02 / REQ-NFR-05: titolo di primo livello e Indietro con etichetta', () => {
    const onBack = vi.fn();
    render(<TopBar title="Storico" onBack={onBack} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Storico');
    fireEvent.click(screen.getByRole('button', { name: 'Indietro' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
