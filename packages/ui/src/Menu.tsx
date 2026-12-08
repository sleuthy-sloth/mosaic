import type { ReactElement } from 'react';
import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';
import { ChevronRight } from 'lucide-react';
import { cn } from './cn';

/**
 * Menu — context menus (docs/03 §4): short, consistent, never more than
 * 9 items before a submenu. Built on Radix DropdownMenu, which provides
 * the full keyboard model: typeahead, arrow navigation, Escape, and
 * focus that stays inside the menu while it is open. Disabled items keep
 * their place with aria-disabled but are skipped by roving focus —
 * that is the Radix default (focusable: !disabled), and it matches the
 * menu convention of not stopping on inert entries.
 *
 * Shortcuts display through the mono token (docs/04 §6.2: mono for
 * keyboard hints, never prose). Separators are structural. Destructive
 * items keep the error colour; the label stays readable (batch-1 rule:
 * the status red is an indicator, not a text colour).
 */

export interface MenuItemDef {
  kind?: 'item' | 'separator' | 'submenu';
  label?: string;
  /** Keyboard hint shown after the label, e.g. "⌘⇧K". */
  shortcut?: string;
  destructive?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
  /** Submenu children when kind="submenu". */
  items?: MenuItemDef[];
}

export interface MenuProps {
  /** The trigger element, rendered as-is (Radix asChild). */
  trigger: ReactElement;
  items: MenuItemDef[];
  align?: 'start' | 'center' | 'end';
  className?: string;
}

const content =
  'z-50 min-w-[10rem] max-w-[16rem] rounded-control border border-surface-border-hairline ' +
  'bg-surface-tile-raised p-1 text-body text-text-primary';

const itemBase =
  'flex h-9 cursor-default select-none items-center gap-2 rounded-control px-3 outline-none ' +
  'data-[highlighted]:bg-surface-tile data-[disabled]:pointer-events-none ' +
  'data-[disabled]:text-surface-disabled';

const label =
  'flex h-7 select-none items-center px-3 text-small font-medium text-text-secondary';

const separator = 'mx-1 my-1 h-px border-t border-surface-border-hairline';

const shortcutClass = 'ml-auto pl-4 font-mono text-micro text-text-secondary';

function Item({ def }: { def: MenuItemDef }) {
  return (
    <DropdownMenuPrimitive.Item
      disabled={def.disabled}
      onSelect={def.onSelect}
      className={cn(itemBase, def.destructive && 'text-text-primary data-[highlighted]:text-text-primary')}
    >
      {def.label}
      {def.shortcut ? <span className={shortcutClass}>{def.shortcut}</span> : null}
    </DropdownMenuPrimitive.Item>
  );
}

function SubMenu({ def }: { def: MenuItemDef }) {
  return (
    <DropdownMenuPrimitive.Sub>
      <DropdownMenuPrimitive.SubTrigger className={itemBase}>
        {def.label}
        <ChevronRight aria-hidden="true" className="ml-auto size-4 text-text-secondary" />
      </DropdownMenuPrimitive.SubTrigger>
      <DropdownMenuPrimitive.Portal>
        <DropdownMenuPrimitive.SubContent sideOffset={4} className={content}>
          <MenuItems items={def.items ?? []} />
        </DropdownMenuPrimitive.SubContent>
      </DropdownMenuPrimitive.Portal>
    </DropdownMenuPrimitive.Sub>
  );
}

function MenuItems({ items }: { items: MenuItemDef[] }) {
  return (
    <>
      {items.map((def, index) => {
        if (def.kind === 'separator') {
          return <DropdownMenuPrimitive.Separator key={index} className={separator} />;
        }
        if (def.kind === 'submenu') {
          return <SubMenu key={index} def={def} />;
        }
        return <Item key={index} def={def} />;
      })}
    </>
  );
}

export function Menu({ trigger, items, align = 'start', className }: MenuProps) {
  return (
    <DropdownMenuPrimitive.Root>
      <DropdownMenuPrimitive.Trigger asChild>{trigger}</DropdownMenuPrimitive.Trigger>
      <DropdownMenuPrimitive.Portal>
        <DropdownMenuPrimitive.Content align={align} sideOffset={4} className={cn(content, className)}>
          <MenuItems items={items} />
        </DropdownMenuPrimitive.Content>
      </DropdownMenuPrimitive.Portal>
    </DropdownMenuPrimitive.Root>
  );
}
