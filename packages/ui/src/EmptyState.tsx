import type { ReactNode } from 'react';
import { cn } from './cn';

/**
 * Empty state (docs/04 §9.4): a 24 px decorative icon, one sentence of what
 * the module shows, and one primary action. Callers pass the icon (Lucide at
 * 24 px) and externalised copy; `action` is normally a primary Button.
 */
export interface EmptyStateProps {
  icon: ReactNode;
  message: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, message, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center gap-3 p-6 text-center', className)}>
      <span aria-hidden="true" className="inline-flex text-text-secondary [&_svg]:size-6">
        {icon}
      </span>
      <p className="max-w-[40ch] text-body text-text-secondary">{message}</p>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}
