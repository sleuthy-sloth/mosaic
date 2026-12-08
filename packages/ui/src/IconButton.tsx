import { forwardRef } from 'react';
import { cn } from './cn';

/**
 * An accessible name is mandatory and enforced at the type level: pass either
 * `aria-label` or `aria-labelledby`, or the file does not compile. Children
 * (the icon) are hidden from assistive technology; the name is the only thing
 * announced (docs/04 §8).
 */
type AccessibleName =
  | { 'aria-label': string; 'aria-labelledby'?: never }
  | { 'aria-labelledby': string; 'aria-label'?: never };

export type IconButtonVariant = 'secondary' | 'ghost';
export type IconButtonSize = 'sm' | 'md';

export type IconButtonProps = Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'aria-label' | 'aria-labelledby'
> &
  AccessibleName & {
    variant?: IconButtonVariant;
    size?: IconButtonSize;
  };

const base =
  'inline-flex select-none items-center justify-center rounded-control ' +
  'transition-colors duration-[var(--motion-fast)] ' +
  'disabled:pointer-events-none disabled:border-surface-border-hairline ' +
  'disabled:bg-surface-tile disabled:text-surface-disabled';

const variants: Record<IconButtonVariant, string> = {
  secondary: 'border border-surface-border-hairline bg-surface-tile text-text-primary hover:bg-surface-tile-raised',
  ghost: 'text-text-primary hover:bg-surface-tile',
};

const sizes: Record<IconButtonSize, string> = {
  sm: 'size-7',
  md: 'size-9',
};

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { variant = 'ghost', size = 'md', className, children, type, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      className={cn(base, variants[variant], sizes[size], className)}
      {...props}
    >
      <span aria-hidden="true" className="inline-flex size-4 items-center justify-center [&_svg]:size-4">
        {children}
      </span>
    </button>
  );
});
