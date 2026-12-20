import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErrorBoundary } from './ErrorBoundary';

function ThrowIfFlagged({ shouldThrow }: { shouldThrow: () => boolean }) {
  if (shouldThrow()) {
    throw new Error('Boom from child view');
  }
  return <div>Recovered view content</div>;
}

describe('ErrorBoundary', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders inline Alert fallback and recovers when Try again is clicked', async () => {
    const user = userEvent.setup();
    let shouldThrow = true;

    render(
      <ErrorBoundary fallbackTitle="View crashed">
        <ThrowIfFlagged shouldThrow={() => shouldThrow} />
      </ErrorBoundary>
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('View crashed')).toBeInTheDocument();
    expect(screen.getByText('Boom from child view')).toBeInTheDocument();

    shouldThrow = false;
    await user.click(screen.getByRole('button', { name: /Try again/i }));

    expect(screen.getByText('Recovered view content')).toBeInTheDocument();
  });

  it('renders overlay AlertDialog fallback and invokes onDismiss on Close', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();

    render(
      <ErrorBoundary overlay fallbackTitle="Modal crashed" onDismiss={onDismiss}>
        <ThrowIfFlagged shouldThrow={() => true} />
      </ErrorBoundary>
    );

    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByText('Modal crashed')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Close/i }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
