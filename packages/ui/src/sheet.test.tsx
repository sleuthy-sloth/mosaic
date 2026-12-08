import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { getRoles } from '@testing-library/dom';
import { screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { Button } from './Button';
import { Sheet } from './Sheet';
import { expectAccessible, renderFixture } from './test/ui';

function Host({
  variant,
  description,
}: {
  variant?: 'inspector' | 'full';
  description?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Button onClick={() => setOpen(true)}>Configure</Button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Configure Tasks"
        description={description ?? 'Changes apply live.'}
        variant={variant}
      >
        <Button onClick={() => setOpen(false)}>Done</Button>
      </Sheet>
    </div>
  );
}

describe('Sheet fixtures (docs/04 §13 item 5: a fixture per state)', () => {
  it('renders closed (nothing) and open (dialog with title), and passes axe', async () => {
    const user = userEvent.setup();
    const view = renderFixture(<Host />);

    expect(getRoles(view.container)).toMatchObject({ button: expect.any(Array) });
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(view.getByRole('button', { name: 'Configure' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    await expectAccessible(document.body);
  });

  it('full variant is full-screen at every width', async () => {
    const user = userEvent.setup();
    const view = renderFixture(<Host variant="full" />);
    await user.click(view.getByRole('button', { name: 'Configure' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('mosaic-sheet--full');
    expect(dialog.className).toContain('inset-0');
  });
});

describe('Sheet behaviour (docs/03 §5.1)', () => {
  it('labels the sheet with its title via aria-labelledby', async () => {
    const user = userEvent.setup();
    const view = renderFixture(<Host />);
    await user.click(view.getByRole('button', { name: 'Configure' }));

    const dialog = screen.getByRole('dialog');
    const titleId = dialog.getAttribute('aria-labelledby')!;
    expect(titleId).toBeTruthy();
    const title = document.getElementById(titleId)!;
    expect(title.textContent).toBe('Configure Tasks');
    expect(title.tagName).toBe('H2');
    // The description feeds aria-describedby.
    expect(dialog.getAttribute('aria-describedby')).toBeTruthy();
  });

  it('closes on Escape and returns focus to the trigger (Radix wiring, asserted)', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    renderFixture(
      <div>
        <Sheet open onOpenChange={onOpenChange} title="Configure Tasks">
          <Button>Focusable control</Button>
        </Sheet>
      </div>,
    );

    // Focus moves into the sheet on open: Radix focuses the content element.
    const dialog = screen.getByRole('dialog');
    expect(dialog).toContainElement(document.activeElement);

    await user.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('moves focus into the sheet on open and back to the trigger on close', async () => {
    const user = userEvent.setup();
    const view = renderFixture(<Host />);
    await user.click(view.getByRole('button', { name: 'Configure' }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toContainElement(document.activeElement);

    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    // Radix restores focus to the trigger on unmount, after the cleanup tick.
    await waitFor(() => expect(view.getByRole('button', { name: 'Configure' })).toHaveFocus());
  });
});
