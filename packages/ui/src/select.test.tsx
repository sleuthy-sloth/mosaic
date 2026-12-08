import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { getRoles } from '@testing-library/dom';
import { screen } from '@testing-library/react';
import { Field } from './Field';
import { Select } from './Select';
import { expectAccessible, renderFixture } from './test/ui';

const fontOptions = [
  { value: 'sans', label: 'System sans' },
  { value: 'serif', label: 'System serif' },
  { value: 'mono', label: 'Geist Mono' },
  { value: 'custom', label: 'Custom', disabled: true },
];

function renderSelect(props = {}) {
  return renderFixture(
    <Field id="font" label="Typeface" description="Used in module content." required>
      <Select options={fontOptions} placeholder="Choose a typeface" {...props} />
    </Field>,
  );
}

describe('Select fixtures (docs/04 §13 item 5: a fixture per state)', () => {
  it('renders placeholder, selected and disabled-trigger states, and passes axe', async () => {
    const view = renderFixture(
      <div>
        <Field label="Typeface">
          <Select options={fontOptions} placeholder="Choose a typeface" />
        </Field>
        <Field label="Typeface">
          <Select options={fontOptions} value="sans" />
        </Field>
        <Field label="Typeface">
          <Select options={fontOptions} placeholder="Choose a typeface" disabled />
        </Field>
      </div>,
    );

    expect(getRoles(view.container)).toMatchObject({ combobox: expect.any(Array) });
    await expectAccessible(view.container);
  });
});

describe('Select wiring inside a Field', () => {
  it('labels the trigger with the Field label and carries the describedby chain', () => {
    const view = renderSelect();
    const trigger = view.getByRole('combobox');
    expect(trigger).toHaveAttribute('aria-label', 'Typeface');
    expect(trigger.getAttribute('aria-describedby')).toContain('font-description');
    expect(trigger).toHaveAttribute('aria-required', 'true');
  });

  it('shows the placeholder and announces the chosen value in the trigger name', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const view = renderSelect({ value: undefined, onValueChange });
    const trigger = view.getByRole('combobox');
    expect(trigger.textContent).toContain('Choose a typeface');

    await user.click(trigger);
    // The open content renders in a portal, so open-state queries go to
    // the document: Radix marks everything outside it aria-hidden.
    const listbox = screen.getByRole('listbox');
    expect(listbox).toBeInTheDocument();
    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(4);
    expect(options[3]).toHaveAttribute('aria-disabled', 'true');

    await user.click(screen.getByRole('option', { name: 'Geist Mono' }));
    expect(onValueChange).toHaveBeenCalledWith('mono');
    // No focus loss: the trigger keeps focus after choosing.
    expect(trigger).toHaveFocus();
    expect(trigger.textContent).toContain('Geist Mono');
    // The accessible name composes the Field label and the chosen value.
    expect(trigger).toHaveAccessibleName('Typeface: Geist Mono');
  });
});

describe('Select keyboard behaviour (docs/03 §9.2: every control keyboard-operable)', () => {
  it('opens with Enter and moves the highlight with the arrow keys', async () => {
    const user = userEvent.setup();
    const view = renderSelect();
    const trigger = view.getByRole('combobox');
    trigger.focus();
    await user.keyboard('{Enter}');

    // Opening highlights the first option; arrows move it, roving the
    // highlight while focus stays on the trigger.
    const highlighted = () =>
      document.querySelector('[data-radix-popper-content-wrapper] [data-highlighted]');
    expect(highlighted()!.textContent).toContain('System sans');

    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(highlighted()!.textContent).toContain('Geist Mono');

    // Choosing with Enter keeps focus on the trigger.
    await user.keyboard('{Enter}');
    expect(trigger).toHaveFocus();
    expect(trigger.textContent).toContain('Geist Mono');
  });

  it('jumps with typeahead and closes with Escape without choosing', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const view = renderSelect({ onValueChange });
    const trigger = view.getByRole('combobox');
    await user.click(trigger);

    await user.keyboard('g');
    const highlighted = document.querySelector('[data-radix-popper-content-wrapper] [data-highlighted]');
    expect(highlighted!.textContent).toContain('Geist Mono');

    await user.keyboard('{Escape}');
    expect(view.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();
    expect(trigger.textContent).toContain('Choose a typeface');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('disabled options are announced as disabled and cannot be chosen', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const view = renderSelect({ onValueChange });
    await user.click(view.getByRole('combobox'));
    const custom = screen.getByRole('option', { name: 'Custom' });
    expect(custom).toHaveAttribute('aria-disabled', 'true');
    await user.click(custom);
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
