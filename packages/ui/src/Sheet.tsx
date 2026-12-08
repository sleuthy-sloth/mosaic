import { useEffect, useRef, type ReactNode } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cn } from './cn';

/**
 * Sheet — the right-hand inspector and the host's modal surfaces (docs/03
 * §5.1, §6.3). Built on Radix Dialog: Escape closes, focus moves into the
 * sheet on open and returns to the trigger on close, and the title labels
 * the sheet (aria-labelledby, wired by Radix from Dialog.Title).
 *
 * variant="inspector" is the right-hand panel; below the 600 px phone
 * breakpoint (docs/03 §8) a CSS media query turns it full-screen — the
 * component does not branch on JS. variant="full" is full-screen at every
 * width (workspace switcher, recovery sheets).
 *
 * Focus return on close is implemented here, not by Radix: Radix restores
 * focus to context.triggerRef, which is null for a controlled sheet whose
 * opener lives outside it — the element focused before open is captured
 * and refocused when the sheet closes.
 */

export interface SheetProps {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  variant?: 'inspector' | 'full';
  className?: string;
  children: ReactNode;
}

const overlay =
  'fixed inset-0 z-40 bg-transparent mosaic-overlay';

const base =
  'fixed z-50 flex flex-col gap-4 overflow-y-auto bg-surface-tile p-6 mosaic-sheet';

const inspector = 'inset-y-0 right-0 w-full max-w-[420px] border-l border-surface-border-hairline mosaic-sheet--inspector';
const full = 'inset-0 border-surface-border-hairline mosaic-sheet--full';

const titleClass = 'text-title font-semibold text-text-primary';
const descriptionClass = 'text-body text-text-secondary';

export function Sheet({ open, onOpenChange, title, description, variant = 'inspector', className, children }: SheetProps) {
  // Radix moves focus into the content on open; we capture where it came
  // from and send it back on close (see the note in the header comment).
  const previouslyFocused = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (open) {
      previouslyFocused.current = document.activeElement as HTMLElement | null;
    } else if (previouslyFocused.current) {
      previouslyFocused.current.focus();
      previouslyFocused.current = null;
    }
  }, [open]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className={overlay} />
        <DialogPrimitive.Content
          className={cn(base, variant === 'inspector' ? inspector : full, className)}
        >
          <DialogPrimitive.Title className={titleClass}>{title}</DialogPrimitive.Title>
          {description === undefined ? null : (
            <DialogPrimitive.Description className={descriptionClass}>
              {description}
            </DialogPrimitive.Description>
          )}
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
