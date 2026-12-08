import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ErrorState } from './ErrorState';
import { expectAccessible, renderFixture } from './test/ui';

const DETAILS = <p>Category: network. Time: 14:20. Log ID: e4f2.</p>;

describe('ErrorState fixtures (docs/04 §9.6)', () => {
  it('renders the default message with retry and view-details, and passes axe', async () => {
    const view = renderFixture(<ErrorState onRetry={() => {}} details={DETAILS} />);
    expect(view.getByRole('alert')).toHaveTextContent('This module couldn’t load its data.');
    expect(view.getByRole('button', { name: 'Retry' })).toBeDefined();
    expect(view.getByRole('button', { name: 'View details' })).toBeDefined();
    // No stack traces in the default view.
    expect(view.queryByText(/at /)).toBeNull();
    await expectAccessible(view.container);
  });

  it('accepts a plain custom message', async () => {
    const view = renderFixture(<ErrorState message="The server did not respond." onRetry={() => {}} />);
    expect(view.getByRole('alert')).toHaveTextContent('The server did not respond.');
    await expectAccessible(view.container);
  });
});

describe('ErrorState behaviour', () => {
  it('retry calls onRetry', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const view = renderFixture(<ErrorState onRetry={onRetry} details={DETAILS} />);
    await user.click(view.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('view details toggles the inline details open and closed', async () => {
    const user = userEvent.setup();
    const view = renderFixture(<ErrorState onRetry={() => {}} details={DETAILS} />);
    expect(view.queryByText('Category: network. Time: 14:20. Log ID: e4f2.')).toBeNull();
    await user.click(view.getByRole('button', { name: 'View details' }));
    expect(view.getByText('Category: network. Time: 14:20. Log ID: e4f2.')).toBeDefined();
    expect(view.getByRole('button', { name: 'View details' })).toHaveAttribute('aria-expanded', 'true');
    await user.click(view.getByRole('button', { name: 'View details' }));
    expect(view.queryByText('Category: network. Time: 14:20. Log ID: e4f2.')).toBeNull();
  });

  it('onViewDetails hands the details action to the host', async () => {
    const user = userEvent.setup();
    const onViewDetails = vi.fn();
    const view = renderFixture(
      <ErrorState onRetry={() => {}} details={DETAILS} onViewDetails={onViewDetails} />,
    );
    await user.click(view.getByRole('button', { name: 'View details' }));
    expect(onViewDetails).toHaveBeenCalledTimes(1);
  });

  it('details view is clean for axe', async () => {
    const user = userEvent.setup();
    const view = renderFixture(<ErrorState onRetry={() => {}} details={DETAILS} />);
    await user.click(view.getByRole('button', { name: 'View details' }));
    await expectAccessible(view.container);
  });
});
