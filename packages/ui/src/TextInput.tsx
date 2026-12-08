import { forwardRef } from 'react';
import { useField } from './Field';
import { cn } from './cn';

/**
 * TextInput — the string-field control for the generated configuration
 * forms (docs/03 §5.1: string → text field). Inside a Field it is wired
 * automatically: id, aria-describedby (description + error), aria-invalid
 * and aria-required. Outside a Field it is a plain input and the caller
 * owns the wiring.
 */
export type TextInputProps = React.InputHTMLAttributes<HTMLInputElement>;

const input =
  'h-9 w-full rounded-control border bg-surface-canvas px-3 text-body text-text-primary ' +
  'border-surface-border placeholder:text-text-secondary ' +
  'transition-colors duration-[var(--motion-fast)] ' +
  'disabled:pointer-events-none disabled:border-surface-border-hairline disabled:bg-surface-tile disabled:text-surface-disabled';

export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(function TextInput(
  { id, className, type, 'aria-describedby': ariaDescribedBy, 'aria-invalid': ariaInvalid, required, ...props },
  ref,
) {
  const field = useField();
  const controlId = id ?? field?.id;
  const describedBy = ariaDescribedBy ?? field?.describedBy;
  const invalid = ariaInvalid ?? (field?.invalid || undefined);
  const isRequired = required ?? (field?.required || undefined);

  return (
    <input
      ref={ref}
      id={controlId}
      type={type ?? 'text'}
      aria-describedby={describedBy}
      aria-invalid={invalid}
      required={isRequired}
      className={cn(input, invalid && 'border-status-error', className)}
      {...props}
    />
  );
});
