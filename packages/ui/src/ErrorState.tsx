import { useState } from 'react';
import { CircleAlert } from 'lucide-react';
import { Button } from './Button';
import { cn } from './cn';

/**
 * Error state (docs/04 §9.6): status icon, a plain message, [Retry] and
 * [View details]. Details render inline on toggle (or via `onViewDetails`
 * when the host wants a sheet) and carry category, time and a log ID —
 * never a stack trace; that is the caller's contract for `details`.
 */
export interface ErrorStateProps {
  /** Plain message. Defaults to the docs/04 §9.6 sentence. */
  message?: string;
  /** Category, time and log ID for the details view — no stack traces. */
  details?: React.ReactNode;
  onRetry?: () => void;
  /** Host-managed details (e.g. a sheet). Without it, details toggle inline. */
  onViewDetails?: () => void;
  className?: string;
}

export function ErrorState({
  message = 'This module couldn\u2019t load its data.',
  details,
  onRetry,
  onViewDetails,
  className,
}: ErrorStateProps) {
  const [showDetails, setShowDetails] = useState(false);
  const hasDetails = details != null || onViewDetails != null;

  return (
    <div className={cn('flex flex-col items-start gap-3 p-6', className)}>
      <div className="flex items-start gap-3" role="alert">
        <CircleAlert aria-hidden="true" className="size-5 flex-none text-status-error" />
        <p className="text-body text-text-primary">{message}</p>
      </div>
      <div className="flex gap-2">
        {onRetry ? (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Retry
          </Button>
        ) : null}
        {hasDetails ? (
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={onViewDetails ? undefined : showDetails}
            onClick={onViewDetails ?? (() => setShowDetails((open) => !open))}
          >
            View details
          </Button>
        ) : null}
      </div>
      {hasDetails && !onViewDetails && showDetails && details != null ? (
        <div className="rounded-control border border-surface-border-hairline bg-surface-tile p-3 text-small text-text-secondary">
          {details}
        </div>
      ) : null}
    </div>
  );
}
