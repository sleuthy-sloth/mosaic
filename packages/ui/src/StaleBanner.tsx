import { forwardRef } from 'react';
import { Clock } from 'lucide-react';
import { cn } from './cn';

/**
 * Stale banner (docs/04 §3.3): "as of" time shown while a module refreshes
 * from cache. `asOf` is the preformatted time string; pass `children` to
 * supply fully localised copy instead of the built-in "As of …" wording.
 */
export interface StaleBannerProps extends React.HTMLAttributes<HTMLDivElement> {
  asOf: string;
}

export const StaleBanner = forwardRef<HTMLDivElement, StaleBannerProps>(function StaleBanner(
  { asOf, children, className, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      role="status"
      className={cn(
        'flex items-center gap-2 rounded-control border border-surface-border-hairline bg-surface-tile px-3 py-2 text-small text-text-secondary',
        className,
      )}
      {...props}
    >
      <Clock aria-hidden="true" className="size-4 flex-none text-status-stale" />
      <span>{children ?? `As of ${asOf}`}</span>
    </div>
  );
});
