import { forwardRef } from 'react';
import { cn } from './cn';

export type StatusDotStatus = 'ok' | 'loading' | 'stale' | 'degraded' | 'error';

/**
 * Status with colour AND shape (docs/04 §3.3):
 *   ok        — nothing rendered (no dot, no label)
 *   loading   — pulsing ring in the accent
 *   stale     — half-filled amber dot
 *   degraded  — amber dot with a dash
 *   error     — filled red dot with an exclamation mark
 *
 * Every rendered state carries an accessible text label (the tooltip text
 * from §3.3), supplied by the caller because user-visible strings are
 * externalised.
 */
export type StatusDotProps =
  | { status: 'ok'; label?: never; className?: string }
  | { status: Exclude<StatusDotStatus, 'ok'>; label: string; className?: string };

export const StatusDot = forwardRef<HTMLSpanElement, StatusDotProps>(function StatusDot(
  { status, label, className },
  ref,
) {
  if (status === 'ok') {
    return null;
  }
  return (
    <span
      ref={ref}
      role="img"
      aria-label={label}
      title={label}
      className={cn('mosaic-statusdot', `mosaic-statusdot--${status}`, className)}
    />
  );
});
