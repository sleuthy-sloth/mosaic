import { forwardRef } from 'react';
import { cn } from './cn';

/**
 * Loading skeleton (docs/04 §9.5): neutral-2 bars at the final geometry,
 * pulsing at 1.2 s. Decorative and hidden from assistive technology — the
 * module provides the announced loading state (e.g. an sr-only line or a
 * StatusDot). Size it with utility classes or inline style; width/height are
 * not hard-coded because the bar must match the geometry it stands in for.
 */
export type SkeletonProps = React.HTMLAttributes<HTMLDivElement>;

export const Skeleton = forwardRef<HTMLDivElement, SkeletonProps>(function Skeleton(
  { className, ...props },
  ref,
) {
  return <div ref={ref} aria-hidden="true" className={cn('mosaic-skeleton', className)} {...props} />;
});
