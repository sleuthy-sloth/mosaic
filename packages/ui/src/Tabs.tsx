import type { ReactNode } from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from './cn';

/**
 * Tabs — content panels for the workspace (canvas tabs pattern, docs/03
 * §6.4). Built on Radix Tabs with **automatic activation**: the arrow keys
 * move focus and activate in the same step. Documented choice — panels
 * here are cheap to switch (client state only), so automatic keeps
 * keyboard interaction at one keystroke per tab; manual activation would
 * be the right call for tabs that trigger network work.
 *
 * Each panel is labelled by its tab: Radix wires aria-labelledby from the
 * tab to its panel, and aria-selected carries the active state.
 */

export interface TabItem {
  value: string;
  label: string;
  content: ReactNode;
}

export interface TabsProps {
  items: TabItem[];
  value?: string;
  onValueChange?: (value: string) => void;
  /** Group name; required, like the accessible name on IconButton. */
  'aria-label': string;
  className?: string;
}

const list = 'flex gap-1 border-b border-surface-border-hairline';

const trigger =
  'inline-flex h-9 cursor-pointer select-none items-center gap-2 border-b-2 border-transparent px-3 ' +
  'text-body text-text-secondary transition-colors duration-[var(--motion-fast)] ' +
  'data-[state=active]:border-accent-text data-[state=active]:font-medium data-[state=active]:text-accent-text ' +
  'disabled:pointer-events-none disabled:text-surface-disabled';

const content = 'focus-visible:outline-none py-4 text-body text-text-primary';

export function Tabs({ items, value, onValueChange, 'aria-label': ariaLabel, className }: TabsProps) {
  return (
    <TabsPrimitive.Root value={value} onValueChange={onValueChange} className={cn('flex flex-col', className)}>
      <TabsPrimitive.List aria-label={ariaLabel} className={list}>
        {items.map((item) => (
          <TabsPrimitive.Trigger key={item.value} value={item.value} className={trigger}>
            {item.label}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
      {items.map((item) => (
        <TabsPrimitive.Content key={item.value} value={item.value} className={content}>
          {item.content}
        </TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  );
}
