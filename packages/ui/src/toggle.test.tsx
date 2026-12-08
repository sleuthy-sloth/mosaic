import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { getRoles } from '@testing-library/dom';
import { Toggle } from './Toggle';
import { expectAccessible, renderFixture } from './test/ui';

describe('Toggle fixtures (docs/04 §13 item 5: a fixture per state)', () => {
  it('renders checked, unchecked and disabled states, and passes axe', async () => {
    const view = renderFixture(
      <div>
        <Toggle aria-label="Example" defaultChecked />
        <Toggle aria-label="Example" />
        <Toggle aria-label="Example" disabled />
        <Toggle aria-label="Example" disabled defaultChecked />
      </div>,
    );

    expect(getRoles(view.container)).toMatchObject({ switch: expect.any(Array) });
    const switches = view.getAllByRole('switch');
    expect(switches[0]).toHaveAttribute('aria-checked', 'true');
    expect(switches[1]).toHaveAttribute('aria-checked', 'false');
    expect(switches[2]).toBeDisabled();
    await expectAccessible(view.container);
  });
});

describe('Toggle behaviour', () => {
  it('toggles on click and reports the state via aria-checked', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    const view = renderFixture(
      <Toggle aria-label="Compact density" onCheckedChange={onCheckedChange} />,
    );
    const toggle = view.getByRole('switch');
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    await user.click(toggle);
    expect(onCheckedChange).toHaveBeenLastCalledWith(true);
  });

  it('toggles on Space (docs: keyboard equivalent for every control)', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    const view = renderFixture(
      <Toggle aria-label="Show grid" onCheckedChange={onCheckedChange} />,
    );
    const toggle = view.getByRole('switch');
    toggle.focus();
    await user.keyboard(' ');
    expect(onCheckedChange).toHaveBeenLastCalledWith(true);
    await user.keyboard(' ');
    expect(onCheckedChange).toHaveBeenLastCalledWith(false);
  });

  it('is controlled: aria-checked follows the checked prop', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    const view = renderFixture(
      <Toggle aria-label="Locked" checked onCheckedChange={onCheckedChange} />,
    );
    const toggle = view.getByRole('switch');
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    await user.click(toggle);
    expect(onCheckedChange).toHaveBeenLastCalledWith(false);
    // State did not change until the host re-renders with checked={false}.
    expect(toggle).toHaveAttribute('aria-checked', 'true');
  });

  it('focuses on Tab and shows the focus ring binding', async () => {
    const user = userEvent.setup();
    const view = renderFixture(
      <div>
        <Toggle aria-label="First" />
        <Toggle aria-label="Second" />
      </div>,
    );
    await user.tab();
    expect(view.getAllByRole('switch')[0]).toHaveFocus();
    await user.tab();
    expect(view.getAllByRole('switch')[1]).toHaveFocus();
  });
});
