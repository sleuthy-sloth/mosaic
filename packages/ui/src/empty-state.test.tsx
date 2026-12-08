import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { Inbox } from 'lucide-react';
import { Button } from './Button';
import { EmptyState } from './EmptyState';
import { expectAccessible, renderFixture } from './test/ui';

describe('EmptyState fixture (docs/04 §9.4)', () => {
  it('renders icon, message and one primary action, and passes axe', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    const view = renderFixture(
      <EmptyState
        icon={<Inbox />}
        message="No tasks yet. Add one, or drop a task here from another module."
        action={
          <Button variant="primary" onClick={onAdd}>
            Add task
          </Button>
        }
      />,
    );

    expect(view.getByText('No tasks yet. Add one, or drop a task here from another module.')).toBeDefined();
    const icon = view.container.querySelector('span[aria-hidden="true"] svg');
    expect(icon).not.toBeNull();
    await user.click(view.getByRole('button', { name: 'Add task' }));
    expect(onAdd).toHaveBeenCalledTimes(1);
    await expectAccessible(view.container);
  });

  it('renders without an action', async () => {
    const view = renderFixture(<EmptyState icon={<Inbox />} message="Nothing here yet." />);
    expect(view.queryByRole('button')).toBeNull();
    await expectAccessible(view.container);
  });
});
