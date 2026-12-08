import type { ReactElement } from 'react';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { cn } from './cn';

/**
 * Tooltip — hover/focus hint. Built on Radix Tooltip: opens on hover and
 * keyboard focus, closes on Escape and on blur, with a 300 ms delay so a
 * moving pointer does not fire it.
 *
 * Never the only source of the information: the trigger keeps its own
 * accessible name (visible text or aria-label), and anything essential —
 * like the stale-status time the frame header truncates — is also
 * available outside the tooltip (docs/03 §9, WCAG 1.4.13). The component
 * hides nothing and replaces nothing; it only adds the hover layer.
 */

export interface TooltipProps {
  content: ReactElement | string;
  /** Delay before opening, ms. Radix default is 700; Mosaic uses 300. */
  delay?: number;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The trigger element, rendered as-is (Radix asChild). */
  children: ReactElement;
  className?: string;
}

const contentClass =
  'z-50 max-w-[240px] rounded-control border border-surface-border-hairline bg-surface-tile-raised px-2.5 py-1.5 ' +
  'text-small text-text-primary';

export function Tooltip({
  content,
  delay = 300,
  open,
  defaultOpen,
  onOpenChange,
  children,
  className,
}: TooltipProps) {
  return (
    <TooltipPrimitive.Provider delayDuration={delay}>
      <TooltipPrimitive.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content sideOffset={4} className={cn(contentClass, className)}>
            {content}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}
