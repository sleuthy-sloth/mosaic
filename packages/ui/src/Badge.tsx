import { forwardRef } from 'react';
import { cn } from './cn';

export type BadgeVariant = 'neutral' | 'accent';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

/** Small pill (docs/04 §7: 999 px radius, text-micro). Not interactive. */
export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(function Badge(
  { variant = 'neutral', className, ...props },
  ref,
) {
  return (
    <span
      ref={ref}
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-micro',
        variant === 'accent'
          ? // Same rule as the primary Button: label verified ≥ 4.5:1 on the
            // fill by the contrast checker (button-label/accent-fill).
            'bg-accent text-on-accent'
          : 'border border-surface-border-hairline bg-surface-tile text-text-secondary',
        className,
      )}
      {...props}
    />
  );
});
