import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { getRoles } from '@testing-library/dom';
import { act, screen } from '@testing-library/react';
import { Tooltip } from './Tooltip';
import { expectAccessible, renderFixture } from './test/ui';

function renderTooltip() {
  return renderFixture(
    <Tooltip content="Week of 9 Dec">
      <button type="button" aria-label="Following context">
        Status
      </button>
    </Tooltip>,
  );
}

describe('Tooltip fixtures (docs/04 §13 item 5: a fixture per state)', () => {
  it('renders the trigger; the tooltip content lives in a portal on open', async () => {
    const user = userEvent.setup();
    const view = renderTooltip();
    expect(getRoles(view.container)).toMatchObject({ button: expect.any(Array) });

    const trigger = view.getByRole('button');
    trigger.focus();
    // Radix opens on keyboard focus...
    await waitForTooltip();
    expect(screen.getByRole('tooltip')).toHaveTextContent('Week of 9 Dec');
    // ...and the trigger carries a describedby link to it.
    const describedBy = trigger.getAttribute('aria-describedby')!;
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy)).toBe(screen.getByRole('tooltip'));

    await user.tab(); // blur closes it
    expect(screen.queryByRole('tooltip')).toBeNull();
    await expectAccessible(view.container);
  });
});

describe('Tooltip behaviour (docs/03 §9: never the only source)', () => {
  it('keeps the trigger accessible name: the tooltip is not the source', () => {
    const view = renderTooltip();
    const trigger = view.getByRole('button');
    expect(trigger).toHaveAccessibleName('Following context');
    // The trigger also keeps its own visible text; the tooltip only adds it.
    expect(trigger.textContent).toBe('Status');
  });

  it('opens on focus and closes on Escape', async () => {
    const user = userEvent.setup();
    const view = renderTooltip();
    const trigger = view.getByRole('button');
    trigger.focus();
    await waitForTooltip();
    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('honours the delay prop: delay 0 opens on focus without waiting', async () => {
    renderFixture(
      <Tooltip content="Instant" delay={0}>
        <button type="button">Now</button>
      </Tooltip>,
    );
    // Focus-driven opens are synchronous state updates; one tick flushes.
    const trigger = screen.getByRole('button');
    trigger.focus();
    await Promise.resolve();
    expect(screen.queryByRole('tooltip')).not.toBeNull();
  });
});

async function waitForTooltip(): Promise<void> {
  // Focus-driven opens are synchronous state updates; a tick is enough.
  await Promise.resolve();
}
