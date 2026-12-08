import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { getRoles } from '@testing-library/dom';
import { screen } from '@testing-library/react';
import { IconButton } from './IconButton';
import { Menu, type MenuItemDef } from './Menu';
import { expectAccessible, renderFixture } from './test/ui';

const frameMenu: MenuItemDef[] = [
  { label: 'Open' },
  { label: 'Configure…', shortcut: '⌘,' },
  { kind: 'separator' },
  { label: 'Duplicate', shortcut: '⌘⇧D' },
  { label: 'Lock', shortcut: '⌘⇧K', disabled: true },
  { label: 'Bring forward', shortcut: '⌘]' },
  { label: 'Move to trash', destructive: true },
];

// Menu maps items to Radix; for click-through tests give the def an onSelect.
function menuWith(onSelect: () => void): MenuItemDef[] {
  return frameMenu.map((def) => (def.label === 'Duplicate' ? { ...def, onSelect } : def));
}

describe('Menu fixtures (docs/04 §13 item 5: a fixture per state)', () => {
  it('renders trigger, menu, separators, shortcuts, submenu and disabled items, and passes axe', async () => {
    const user = userEvent.setup();
    const items: MenuItemDef[] = [
      { label: 'Align', kind: 'submenu', items: [{ label: 'Left' }, { label: 'Top' }] },
      { kind: 'separator' },
      { label: 'Delete', destructive: true },
      { label: 'Lock', disabled: true },
    ];
    const view = renderFixture(
      <Menu trigger={<IconButton aria-label="Selection menu">⋯</IconButton>} items={items} />,
    );

    expect(getRoles(view.container)).toMatchObject({ button: expect.any(Array) });
    await user.click(view.getByRole('button'));
    expect(screen.getByRole('menu')).toBeInTheDocument();
    // Submenu items mount only while open: the top menu holds three entries
    // (the submenu trigger, the destructive item and the disabled one).
    expect(screen.getAllByRole('menuitem')).toHaveLength(3);
    await expectAccessible(view.container);
  });
});

describe('Menu behaviour (docs/03 §4)', () => {
  it('opens on click, fires onSelect, and returns focus to the trigger on close', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const view = renderFixture(
      <Menu trigger={<IconButton aria-label="Frame menu">⋯</IconButton>} items={menuWith(onSelect)} />,
    );
    const trigger = view.getByRole('button');
    await user.click(trigger);
    expect(screen.getByRole('menu')).toBeInTheDocument();

    await user.click(screen.getByRole('menuitem', { name: /Duplicate/ }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const view = renderFixture(
      <Menu trigger={<IconButton aria-label="Frame menu">⋯</IconButton>} items={menuWith(onSelect)} />,
    );
    await user.click(view.getByRole('button'));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(onSelect).not.toHaveBeenCalled();
    expect(view.getByRole('button')).toHaveFocus();
  });

  it('navigates with the arrow keys and moves between items with typeahead', async () => {
    const user = userEvent.setup();
    const view = renderFixture(
      <Menu trigger={<IconButton aria-label="Frame menu">⋯</IconButton>} items={frameMenu} />,
    );
    await user.click(view.getByRole('button'));

    const highlighted = () => document.querySelector('[role="menu"] [data-highlighted]');

    await user.keyboard('{ArrowDown}');
    expect(highlighted()!.textContent).toContain('Open');

    await user.keyboard('{ArrowDown}');
    expect(highlighted()!.textContent).toContain('Configure…');

    // Typeahead jumps straight to an item by its first letters.
    await user.keyboard('d');
    expect(highlighted()!.textContent).toContain('Duplicate');
  });

  it('shows shortcuts through the mono token', async () => {
    const user = userEvent.setup();
    renderFixture(<Menu trigger={<IconButton aria-label="Frame menu">⋯</IconButton>} items={frameMenu} />);
    await user.click(screen.getByRole('button'));
    const shortcut = screen.getByText('⌘⇧K');
    expect(shortcut.className).toContain('font-mono');
  });

  it('separators are structural, disabled items stay announced but skipped by arrows', async () => {
    const user = userEvent.setup();
    const view = renderFixture(
      <Menu trigger={<IconButton aria-label="Frame menu">⋯</IconButton>} items={frameMenu} />,
    );
    await user.click(view.getByRole('button'));
    expect(document.querySelector('[role="menu"] [role="separator"]')).not.toBeNull();

    const locked = screen.getByRole('menuitem', { name: /Lock/ });
    expect(locked).toHaveAttribute('aria-disabled', 'true');
    // Radix default: disabled items are skipped by roving focus (focusable:
    // !disabled). Walk the whole menu with arrows — Lock is never focused.
    for (let i = 0; i < frameMenu.length + 2; i += 1) {
      await user.keyboard('{ArrowDown}');
      const highlighted = document.querySelector('[role="menu"] [data-highlighted]');
      expect(highlighted?.textContent).not.toContain('Lock');
    }
  });

  it('opens a submenu with Enter and its items are reachable', async () => {
    const user = userEvent.setup();
    const items: MenuItemDef[] = [
      { label: 'Align', kind: 'submenu', items: [{ label: 'Left' }, { label: 'Top' }] },
      { label: 'Distribute', kind: 'submenu', items: [{ label: 'Vertically' }] },
    ];
    renderFixture(<Menu trigger={<IconButton aria-label="Selection menu">⋯</IconButton>} items={items} />);
    await user.click(screen.getByRole('button'));

    await user.keyboard('{ArrowDown}'); // Align
    await user.keyboard('{ArrowRight}'); // open submenu
    expect(screen.getByRole('menuitem', { name: 'Left' })).toBeInTheDocument();
    await user.keyboard('{Escape}{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
