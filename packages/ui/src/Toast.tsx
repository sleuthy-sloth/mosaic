import type { ReactNode } from 'react';
import * as ToastPrimitive from '@radix-ui/react-toast';
import { X } from 'lucide-react';
import { cn } from './cn';

/**
 * Toast — transient notifications, host-managed (docs/03 §9.2: state
 * changes announced politely; destructive confirmations assertively).
 *
 * Politeness: Radix announces through an internal live region whose
 * aria-live comes from Toast.Root's `type` — 'background' announces
 * politely, 'foreground' assertively. Default here is polite
 * (type="background"); pass tone="assertive" for destructive
 * confirmations ("Moved to trash" confirmations per docs/03 §9.2).
 *
 * Stacking: at most 3 are shown — the newest ones (docs/03 §9.2 host
 * rule). Auto-dismiss defaults to 5 s; Radix pauses the timer on hover
 * and focus. A close button keeps dismissal keyboard-operable.
 */

export interface ToastItem {
  /** Stable id; the host removes the item on dismiss. */
  id: string;
  title: ReactNode;
  description?: ReactNode;
  /** 'assertive' for destructive confirmations; polite by default. */
  tone?: 'polite' | 'assertive';
  /** ms before auto-dismiss; minimum 5000 per the spec. */
  duration?: number;
  /** Called when the toast auto-dismisses, is Esc-closed or closed by button. */
  onDismiss?: () => void;
}

export interface ToastStackProps {
  items: ToastItem[];
  className?: string;
}

const MAX_STACKED = 3;
const DEFAULT_DURATION = 5000;

const root =
  'flex w-[320px] max-w-full items-start gap-2 rounded-control border border-surface-border-hairline ' +
  'bg-surface-tile-raised p-3 text-body text-text-primary';

const titleClass = 'font-medium';
const descriptionClass = 'text-small text-text-secondary';

export function ToastStack({ items, className }: ToastStackProps) {
  const visible = items.slice(-MAX_STACKED);

  return (
    <ToastPrimitive.Provider duration={DEFAULT_DURATION} swipeDirection="right">
      {visible.map((item) => (
        <ToastPrimitive.Root
          key={item.id}
          open
          // 'background' → polite announcement; 'foreground' → assertive.
          type={item.tone === 'assertive' ? 'foreground' : 'background'}
          duration={item.duration}
          onOpenChange={(next) => {
            if (!next) item.onDismiss?.();
          }}
          className={cn(root, className)}
        >
          <div className="flex min-w-0 flex-col gap-0.5">
            <ToastPrimitive.Title className={titleClass}>{item.title}</ToastPrimitive.Title>
            {item.description === undefined ? null : (
              <ToastPrimitive.Description className={descriptionClass}>
                {item.description}
              </ToastPrimitive.Description>
            )}
          </div>
          <ToastPrimitive.Close
            className="ml-auto flex size-6 flex-none items-center justify-center rounded-control text-text-secondary hover:bg-surface-tile"
            aria-label="Dismiss notification"
          >
            <X aria-hidden="true" className="size-4" />
          </ToastPrimitive.Close>
        </ToastPrimitive.Root>
      ))}
      <ToastPrimitive.Viewport
        label="Notifications"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 outline-none"
      />
    </ToastPrimitive.Provider>
  );
}
