import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';

function Bomb(): never {
  throw new Error('boom in the editor');
}

describe('ErrorBoundary', () => {
  it('shows a readable panel instead of a blank page', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>,
    );

    expect(screen.getByText(/Something broke in the editor/i)).toBeInTheDocument();
    expect(screen.getByText(/boom in the editor/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reload the editor/i })).toBeInTheDocument();
    expect(screen.getByText(/nothing has left this device/i)).toBeInTheDocument();

    spy.mockRestore();
  });

  it('renders its children when nothing throws', () => {
    render(
      <ErrorBoundary>
        <p>all good</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText('all good')).toBeInTheDocument();
  });
});
