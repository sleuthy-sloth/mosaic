import { createContext, useContext, useId, type ReactNode } from 'react';
import { CircleAlert } from 'lucide-react';
import { cn } from './cn';

/**
 * Field — label + description + error wiring for the generated configuration
 * forms (docs/03 §5.1). One label, one description, one inline error next to
 * the field (docs/03 §5.1: "Validation is inline, next to the field").
 *
 * The control inside receives, through context:
 *  - id, so the label's htmlFor points at it;
 *  - aria-describedby chaining the description and error ids;
 *  - aria-invalid and aria-required when they apply.
 * Native inputs (TextInput) pick these up automatically; Radix-based
 * controls (Select) map them onto their trigger.
 *
 * Required is never colour-only: the asterisk is a glyph plus the control
 * carries aria-required. Error copy is text-primary with a status-error
 * icon — the status colour is an indicator with shape (docs/04 §3.3), not a
 * text colour (it measures ~4.2:1 as text, below the 4.5 floor).
 */

interface FieldContextValue {
  id: string;
  labelId: string;
  describedBy: string | undefined;
  required: boolean;
  invalid: boolean;
  label: string;
}

const FieldContext = createContext<FieldContextValue | null>(null);

/** Control-side hook: null when the control is not inside a Field. */
export function useField(): FieldContextValue | null {
  return useContext(FieldContext);
}

export interface FieldProps {
  /** Id of the control. Generated when omitted. */
  id?: string;
  label: string;
  description?: ReactNode;
  /** Inline validation error; its presence marks the field invalid. */
  error?: ReactNode;
  required?: boolean;
  children: ReactNode;
  className?: string;
}

export function Field({ id, label, description, error, required = false, children, className }: FieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const labelId = `${controlId}-label`;
  const descriptionId = description === undefined ? undefined : `${controlId}-description`;
  const errorId = error === undefined ? undefined : `${controlId}-error`;
  const describedBy =
    [descriptionId, errorId].filter(Boolean).join(' ') || undefined;

  const context: FieldContextValue = {
    id: controlId,
    labelId,
    describedBy,
    required,
    invalid: error !== undefined,
    label,
  };

  return (
    <FieldContext.Provider value={context}>
      <div className={cn('flex flex-col gap-1.5', className)}>
        <label id={labelId} htmlFor={controlId} className="text-body font-medium text-text-primary">
          {label}
          {required ? (
            <span aria-hidden="true" className="ml-1 text-status-error">
              *
            </span>
          ) : null}
        </label>
        {description === undefined ? null : (
          <p id={descriptionId} className="text-small text-text-secondary">
            {description}
          </p>
        )}
        {children}
        {error === undefined ? null : (
          <p id={errorId} role="alert" className="flex items-start gap-1.5 text-small text-text-primary">
            <CircleAlert aria-hidden="true" className="size-4 flex-none text-status-error" />
            <span>{error}</span>
          </p>
        )}
      </div>
    </FieldContext.Provider>
  );
}
