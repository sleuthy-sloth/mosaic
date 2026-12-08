import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { getRoles } from '@testing-library/dom';
import { SegmentedControl } from './SegmentedControl';
import { expectAccessible, renderFixture } from './test/ui';

const densities = [
  { value: 'comfortable', label: 'Comfortable' },
  { value: 'compact', label: 'Compact' },
  { value: 'system', label: 'System' },
  { value: 'off', label: 'Off', disabled: true },
];

describe('SegmentedControl fixtures (docs/04 §13 item 5: a fixture per state)', () => {
  it('renders unchecked, checked and disabled options, and passes axe', async () => {
    const view = renderFixture(
      <SegmentedControl options={densities} value="compact" aria-label="Density" />,
    );

    expect(getRoles(view.container)).toMatchObject({ radiogroup: expect.any(Array) });
    const group = view.getByRole('radiogroup');
    expect(group).toHaveAccessibleName('Density');
    const radios = view.getAllByRole('radio');
    expect(radios).toHaveLength(4);
    expect(radios[1]).toHaveAttribute('aria-checked', 'true');
    expect(radios[3]).toHaveAttribute('aria-checked', 'false');
    expect(radios[3]).toBeDisabled();
    await expectAccessible(view.container);
  });
});

describe('SegmentedControl behaviour (docs/03 §5.1: ≤ 4 options)', () => {
  it('activates on click and reports aria-checked', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const view = renderFixture(
      <SegmentedControl options={densities} onValueChange={onValueChange} aria-label="Density" />,
    );
    await user.click(view.getByRole('radio', { name: 'Comfortable' }));
    expect(onValueChange).toHaveBeenLastCalledWith('comfortable');
    expect(view.getByRole('radio', { name: 'Comfortable' })).toHaveAttribute('aria-checked', 'true');
  });

  it('roves focus with the arrows (selection does not follow focus) and activates on Space', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const view = renderFixture(
      <SegmentedControl options={densities} onValueChange={onValueChange} aria-label="Density" />,
    );
    const radios = view.getAllByRole('radio');
    radios[0].focus();
    expect(radios[0]).toHaveFocus();

    // Radix RadioGroup 1.x decouples focus from activation: the arrow
    // moves focus only; Space (or Enter) activates the focused option.
    await user.keyboard('{ArrowRight}');
    expect(radios[1]).toHaveFocus();
    expect(radios[1]).toHaveAttribute('aria-checked', 'false');

    await user.keyboard(' ');
    expect(onValueChange).toHaveBeenLastCalledWith('compact');
    expect(radios[1]).toHaveAttribute('aria-checked', 'true');

    await user.keyboard('{ArrowLeft}');
    expect(radios[0]).toHaveFocus();
    await user.keyboard(' ');
    expect(onValueChange).toHaveBeenLastCalledWith('comfortable');
  });

  it('wraps focus around the ends of the group', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const view = renderFixture(
      <SegmentedControl options={densities} onValueChange={onValueChange} aria-label="Density" />,
    );
    const radios = view.getAllByRole('radio');
    radios[0].focus();
    await user.keyboard('{ArrowLeft}');
    // Wraps backwards past nothing to the last enabled option.
    expect(radios[2]).toHaveFocus();
    await user.keyboard(' ');
    expect(onValueChange).toHaveBeenLastCalledWith('system');
  });

  it('disabled options keep focus moving but never activate', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const view = renderFixture(
      <SegmentedControl options={densities} onValueChange={onValueChange} aria-label="Density" />,
    );
    const radios = view.getAllByRole('radio');
    radios[2].focus();
    await user.keyboard('{ArrowRight}');
    // The disabled option is skipped, not focused.
    expect(radios[3]).not.toHaveFocus();
    expect(onValueChange).not.toHaveBeenLastCalledWith('off');
    await user.click(radios[3]);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('warns in development when more than 4 options are given', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const options = Array.from({ length: 5 }, (_, i) => ({ value: String(i), label: `Option ${i}` }));
    renderFixture(<SegmentedControl options={options} aria-label="Too many" />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('4-option cap'));
    warn.mockRestore();
  });
});
