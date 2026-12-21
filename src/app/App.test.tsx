import { render, screen } from '@testing-library/react';
import { App } from './App';

describe('App', () => {
  it('REQ-NFR-04: App mostra il titolo', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Home Workout' })).toBeInTheDocument();
    expect(screen.getByText('In costruzione')).toBeInTheDocument();
  });
});
