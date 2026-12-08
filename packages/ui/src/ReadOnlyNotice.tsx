import { forwardRef } from 'react';
import { Lock } from 'lucide-react';
import { cn } from './cn';

/**
 * Read-only notice: a quiet one-line banner telling the user why a module
 * cannot be edited. Externalise the message in the host; the default is the
 * short English wording.
 */
export interface ReadOnlyNoticeProps extends React.HTMLAttributes<HTMLDivElement> {
  message?: string;
}

export const ReadOnlyNotice = forwardRef<HTMLDivElement, ReadOnlyNoticeProps>(function ReadOnlyNotice(
  { message = 'Read only', className, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      role="note"
      className={cn(
        'flex items-center gap-2 rounded-control border border-surface-border-hairline bg-surface-tile px-3 py-2 text-small text-text-secondary',
        className,
      )}
      {...props}
    >
      <Lock aria-hidden="true" className="size-4 flex-none text-text-secondary" />
      <span>{message}</span>
    </div>
  );
});
