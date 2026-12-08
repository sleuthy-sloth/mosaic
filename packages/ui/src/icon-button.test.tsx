import { describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import userEvent from '@testing-library/user-event';
import { Plus, X } from 'lucide-react';
import { IconButton } from './IconButton';
import { expectAccessible, renderFixture } from './test/ui';

describe('IconButton fixtures', () => {
  it('renders both variants and sizes with the accessible name, and passes axe', async () => {
    const view = renderFixture(
      <div>
        <IconButton aria-label="Add module" variant="ghost">
          <Plus />
        </IconButton>
        <IconButton aria-label="Add module" variant="secondary" size="sm">
          <Plus />
        </IconButton>
        <IconButton aria-label="Close" variant="ghost" size="md">
          <X />
        </IconButton>
      </div>,
    );
    const buttons = view.getAllByRole('button');
    expect(buttons[0]).toHaveAttribute('aria-label', 'Add module');
    await expectAccessible(view.container);
  });

  it('hides the icon from assistive technology; the name carries the meaning', () => {
    const view = renderFixture(
      <IconButton aria-label="Close">
        <X />
      </IconButton>,
    );
    const button = view.getByRole('button');
    const wrapper = button.querySelector('span[aria-hidden="true"]');
    expect(wrapper).not.toBeNull();
    expect(wrapper?.querySelector('svg')).not.toBeNull();
  });

  it('omitting the accessible name is a type error and an axe violation', async () => {
    const view = renderFixture(
      // @ts-expect-error — IconButton requires aria-label or aria-labelledby.
      <IconButton>
        <X />
      </IconButton>,
    );
    const results = await axe.run(view.container);
    const buttonName = results.violations.find((v) => v.id === 'button-name');
    expect(buttonName).toBeDefined();
    expect(['serious', 'critical']).toContain(buttonName?.impact);
  });
});

describe('IconButton keyboard behaviour', () => {
  it('activates on Enter and on Space', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const view = renderFixture(
      <IconButton aria-label="Add module" onClick={onClick}>
        <Plus />
      </IconButton>,
    );
    const button = view.getByRole('button');
    button.focus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('is keyboard reachable', async () => {
    const user = userEvent.setup();
    const view = renderFixture(
      <IconButton aria-label="Add module">
        <Plus />
      </IconButton>,
    );
    await user.tab();
    expect(view.getByRole('button')).toHaveFocus();
  });
});
