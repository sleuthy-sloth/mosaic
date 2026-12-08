import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { getRoles } from '@testing-library/dom';
import { Button } from './Button';
import { expectAccessible, renderFixture } from './test/ui';

describe('Button fixtures (docs/04 §13 item 5: a fixture per state)', () => {
  it('renders every variant, size, loading and disabled state, and passes axe', async () => {
    const view = renderFixture(
      <div>
        <Button variant="primary">Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="destructive">Delete</Button>
        <Button size="sm">Small</Button>
        <Button size="md">Medium</Button>
        <Button size="lg">Large</Button>
        <Button loading>Saving</Button>
        <Button disabled>Disabled</Button>
        <Button asChild>
          <a href="/somewhere">Link button</a>
        </Button>
      </div>,
    );

    expect(getRoles(view.container)).toMatchObject({
      button: expect.any(Array),
      link: expect.any(Array),
    });
    await expectAccessible(view.container);
  });

  it('primary uses the accent fill with the on-accent label colour', () => {
    const view = renderFixture(<Button variant="primary">Primary</Button>);
    const button = view.getByRole('button');
    expect(button.className).toContain('bg-accent');
    expect(button.className).toContain('text-on-accent');
  });

  it('destructive uses the error-strong fill with the on-status-error label', () => {
    const view = renderFixture(<Button variant="destructive">Delete</Button>);
    const button = view.getByRole('button');
    expect(button.className).toContain('bg-status-error-strong');
    expect(button.className).toContain('text-on-status-error');
  });

  it('destructive activates on Enter and Space like the other variants', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const view = renderFixture(
      <Button variant="destructive" onClick={onClick}>
        Delete
      </Button>,
    );
    const button = view.getByRole('button');
    button.focus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('loading shows a spinner, sets aria-busy and blocks activation', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const view = renderFixture(
      <Button loading onClick={onClick}>
        Saving
      </Button>,
    );
    const button = view.getByRole('button');
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeDisabled();
    const spinner = button.querySelector('.mosaic-spinner');
    expect(spinner).not.toBeNull();
    expect(spinner).toHaveAttribute('aria-hidden', 'true');
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('disabled buttons do not activate', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const view = renderFixture(
      <Button disabled onClick={onClick}>
        Disabled
      </Button>,
    );
    await user.click(view.getByRole('button'));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Button keyboard behaviour', () => {
  it('activates on Enter and on Space', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const view = renderFixture(<Button onClick={onClick}>Save</Button>);
    const button = view.getByRole('button');
    button.focus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('is keyboard reachable and receives focus', async () => {
    const user = userEvent.setup();
    const view = renderFixture(
      <div>
        <Button>First</Button>
        <Button>Second</Button>
      </div>,
    );
    await user.tab();
    expect(view.getAllByRole('button')[0]).toHaveFocus();
    await user.tab();
    expect(view.getAllByRole('button')[1]).toHaveFocus();
  });
});
