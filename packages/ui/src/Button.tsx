import { forwardRef } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { Loader2 } from 'lucide-react';
import { cn } from './cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner, sets aria-busy and disables the button while pending. */
  loading?: boolean;
  /** Render the child element instead of a <button> (e.g. a link). */
  asChild?: boolean;
}

const base =
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-control ' +
  'text-body font-medium transition-colors duration-[var(--motion-fast)] ' +
  'disabled:pointer-events-none disabled:border-surface-border-hairline ' +
  'disabled:bg-surface-tile disabled:text-surface-disabled';

const variants: Record<ButtonVariant, string> = {
  // Fill voice uses --accent; the label is --on-accent, the extreme neutral
  // the contrast checker proved ≥ 4.5:1 against the fill for this theme+glaze.
  primary: 'bg-accent text-on-accent',
  // Destructive: the dedicated darker fill (--status-error-strong, docs/04
  // §3.3); the label is --on-status-error, the theme's light extreme neutral,
  // enforced >= 4.5:1 by the contrast checker. The 58% status red stays
  // reserved for status indicators.
  destructive: 'bg-status-error-strong text-on-status-error',
  secondary: 'border border-surface-border-hairline bg-surface-tile text-text-primary hover:bg-surface-tile-raised',
  ghost: 'text-text-primary hover:bg-surface-tile',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-7 px-3 text-small',
  md: 'h-9 px-4',
  lg: 'h-11 px-5',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', loading = false, asChild = false, className, children, type, disabled, ...props },
  ref,
) {
  const Component = asChild ? Slot : 'button';
  return (
    <Component
      ref={ref}
      // Slot renders the child element and must not force type='button'.
      type={asChild ? undefined : (type ?? 'button')}
      aria-busy={loading || undefined}
      disabled={asChild ? undefined : (disabled ?? false) || loading}
      className={cn(base, variants[variant], sizes[size], className)}
      {...props}
    >
      {/* Slot requires exactly one element child, so loading+asChild does
          not add a spinner; aria-busy still communicates the pending state. */}
      {asChild ? children : (
        <>
          {loading ? <Loader2 aria-hidden="true" className="mosaic-spinner size-4" /> : null}
          {children}
        </>
      )}
    </Component>
  );
});
