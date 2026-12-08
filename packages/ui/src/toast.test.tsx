import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { getRoles } from '@testing-library/dom';
import { screen, waitFor } from '@testing-library/react';
import { ToastStack, type ToastItem } from './Toast';
import { expectAccessible, renderFixture } from './test/ui';

function item(overrides: Partial<ToastItem> & { id: string }): ToastItem {
  return { title: 'Workspace saved', ...overrides };
}

const base: ToastItem[] = [
  item({ id: '1' }),
  item({ id: '2', title: 'Feed refreshed' }),
];

describe('Toast fixtures (docs/04 §13 item 5: a fixture per state)', () => {
  it('renders a polite toast with title and description, and passes axe', async () => {
    const view = renderFixture(
      <ToastStack items={[item({ id: '1', description: '3 changes synced' })]} />,
    );

    expect(getRoles(view.container)).toMatchObject({}); // content is portalled
    const region = screen.getByRole('region', { name: 'Notifications' });
    expect(region).toBeInTheDocument();
    expect(screen.getByText('Workspace saved')).toBeInTheDocument();
    expect(screen.getByText('3 changes synced')).toBeInTheDocument();
    await expectAccessible(document.body);
  });

  it('assertive toasts announce through the assertive live region', async () => {
    renderFixture(
      <ToastStack items={[item({ id: '1', tone: 'assertive', title: 'Moved to trash' })]} />,
    );
    // Radix's announcement region carries the politeness and fills shortly
    // after mount (a scheduled copy of the toast content).
    await waitFor(() => {
      const assertive = document.querySelector('[aria-live="assertive"]');
      expect(assertive).not.toBeNull();
      expect(assertive!.textContent).toContain('Moved to trash');
    });
  });

  it('polite by default: the announcement region is polite', () => {
    renderFixture(<ToastStack items={base} />);
    expect(document.querySelector('[aria-live="assertive"]')).toBeNull();
    expect(document.querySelector('[aria-live="polite"]')).not.toBeNull();
  });

  it('stacks at most 3, keeping the newest', () => {
    const items = ['1', '2', '3', '4', '5'].map((id) => item({ id, title: `Toast ${id}` }));
    renderFixture(<ToastStack items={items} />);
    const toasts = screen.getAllByText(/^Toast [0-9]$/);
    expect(toasts.map((t) => t.textContent)).toEqual(['Toast 3', 'Toast 4', 'Toast 5']);
  });
});

describe('Toast behaviour', () => {
  it('calls onDismiss when closed by the dismiss button', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    renderFixture(<ToastStack items={[item({ id: '1', onDismiss })]} />);

    await user.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('auto-dismisses after its duration (5 s default, >= 5 s floor)', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    renderFixture(<ToastStack items={[item({ id: '1', onDismiss })]} />);

    vi.advanceTimersByTime(4999);
    expect(onDismiss).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('is keyboard dismissible: the close button is focusable', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    renderFixture(<ToastStack items={[item({ id: '1', onDismiss })]} />);

    await user.tab(); // the toast itself is focusable (Radix: li tabIndex=0)
    expect(document.activeElement).toBe(screen.getByRole('listitem'));
    await user.tab(); // then the close button
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Dismiss notification' }));
    await user.keyboard('{Enter}');
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('removes the toast once the host drops the item', () => {
    const onDismiss = vi.fn();
    const view = renderFixture(<ToastStack items={[item({ id: '1', onDismiss })]} />);
    expect(screen.getByText('Workspace saved')).toBeInTheDocument();
    view.rerender(<ToastStack items={[]} />);
    expect(screen.queryByText('Workspace saved')).toBeNull();
  });
});
