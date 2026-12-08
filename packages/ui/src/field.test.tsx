import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { getRoles } from '@testing-library/dom';
import { Field } from './Field';
import { TextInput } from './TextInput';
import { expectAccessible, renderFixture } from './test/ui';

describe('Field fixtures (docs/04 §13 item 5: a fixture per state)', () => {
  it('renders plain, described, required and erroring fields, and passes axe', async () => {
    const view = renderFixture(
      <div>
        <Field label="Workspace name">
          <TextInput />
        </Field>
        <Field label="Feed URL" description="Articles are fetched from this address every 15 minutes.">
          <TextInput />
        </Field>
        <Field label="Feed URL" required>
          <TextInput />
        </Field>
        <Field
          label="Feed URL"
          required
          description="Articles are fetched from this address every 15 minutes."
          error="That address is not reachable. Check the scheme and try again."
        >
          <TextInput />
        </Field>
        <Field label="Notes" error="Notes cannot be longer than 500 characters.">
          <TextInput />
        </Field>
      </div>,
    );

    expect(getRoles(view.container)).toMatchObject({ textbox: expect.any(Array), alert: expect.any(Array) });
    await expectAccessible(view.container);
  });
});

describe('Field wiring (docs/03 §5.1)', () => {
  it('labels its control through htmlFor and gives the control the describedby chain', () => {
    const view = renderFixture(
      <Field id="feed-url" label="Feed URL" description="Fetched every 15 minutes." error="Not reachable.">
        <TextInput />
      </Field>,
    );

    const input = view.getByRole('textbox');
    const label = view.container.querySelector('label')!;
    expect(label).toHaveAttribute('for', 'feed-url');
    expect(input).toHaveAttribute('id', 'feed-url');
    const describedBy = input.getAttribute('aria-describedby')!.split(' ');
    expect(describedBy).toHaveLength(2);
    for (const id of describedBy) {
      const el = document.getElementById(id);
      expect(el).not.toBeNull();
      expect(['Fetched every 15 minutes.', 'Not reachable.']).toContain(el!.textContent);
    }
  });

  it('announces the error through role="alert"', () => {
    const view = renderFixture(
      <Field label="Feed URL" error="Not reachable.">
        <TextInput />
      </Field>,
    );
    const alert = view.getByRole('alert');
    expect(alert.textContent).toBe('Not reachable.');
    expect(view.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
  });

  it('marks required with a glyph and aria-required, never colour alone', () => {
    const view = renderFixture(
      <Field id="name" label="Workspace name" required>
        <TextInput />
      </Field>,
    );
    const input = view.getByRole('textbox');
    expect(input).toHaveAttribute('required');
    // The asterisk glyph is decorative; the programmatic signal is required.
    const asterisk = label_asterisk(view.container);
    expect(asterisk).toHaveAttribute('aria-hidden', 'true');
  });

  it('does not mark an optional field invalid or required', () => {
    const view = renderFixture(
      <Field label="Workspace name">
        <TextInput />
      </Field>,
    );
    const input = view.getByRole('textbox');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).not.toHaveAttribute('required');
  });
});

describe('TextInput behaviour', () => {
  it('types like an input and keeps the Field wiring when the caller passes props', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const view = renderFixture(
      <Field id="title" label="Title" description="Shown on the frame header." required>
        <TextInput value="" onChange={onChange} placeholder="Q1 launch" />
      </Field>,
    );
    const input = view.getByRole('textbox');
    expect(input).toHaveAttribute('placeholder', 'Q1 launch');
    await user.type(input, 'a');
    expect(onChange).toHaveBeenCalled();
    // Caller-supplied props must not silently drop the Field wiring.
    expect(input).toHaveAttribute('aria-describedby');
  });

  it('works outside a Field as a plain input (fixture: standalone)', async () => {
    const user = userEvent.setup();
    const view = renderFixture(
      <label>
        Query
        <TextInput aria-label="Query" />
      </label>,
    );
    const input = view.getByRole('textbox');
    await user.type(input, 'hello');
    expect(input).toHaveValue('hello');
    expect(input).not.toHaveAttribute('aria-describedby');
    await expectAccessible(view.container);
  });
});

function label_asterisk(container: HTMLElement): HTMLElement {
  const asterisk = container.querySelector('label [aria-hidden="true"]');
  if (!asterisk) throw new Error('no required indicator rendered');
  return asterisk as HTMLElement;
}
