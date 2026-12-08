import { forwardRef, useState } from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { useField } from './Field';
import { cn } from './cn';

/**
 * Select — enum field with many options (docs/03 §5.1: enum → segmented
 * control for ≤ 4 options, select otherwise). Built on Radix Select, which
 * provides the complete keyboard model: full arrow navigation, Home/End,
 * typeahead, and Enter/Space to choose; the trigger never loses focus and
 * the chosen value is announced with it.
 *
 * Inside a Field the trigger inherits id, aria-labelledby (the Field
 * label), aria-describedby, aria-invalid and aria-required automatically —
 * a Radix trigger is a button, not a native select, so the label is wired
 * by name instead of htmlFor.
 */

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  options: SelectOption[];
  value?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
}

const trigger =
  'flex h-9 w-full min-w-0 items-center justify-between gap-2 rounded-control border ' +
  'bg-surface-canvas px-3 text-body text-text-primary border-surface-border ' +
  'transition-colors duration-[var(--motion-fast)] ' +
  'data-[placeholder]:text-text-secondary ' +
  'disabled:pointer-events-none disabled:border-surface-border-hairline disabled:bg-surface-tile disabled:text-surface-disabled';

const content =
  'z-50 max-h-72 min-w-[8rem] overflow-hidden rounded-control border ' +
  'border-surface-border-hairline bg-surface-tile-raised text-body text-text-primary';

const item =
  'relative flex h-9 cursor-default select-none items-center rounded-control pr-8 pl-3 ' +
  'outline-none data-[highlighted]:bg-surface-tile data-[state=checked]:font-medium ' +
  'data-[disabled]:pointer-events-none data-[disabled]:text-surface-disabled';

export const Select = forwardRef<HTMLButtonElement, SelectProps>(function Select(
  { options, value, onValueChange, placeholder, disabled, id, className },
  ref,
) {
  const field = useField();
  const controlId = id ?? field?.id;
  // Track the last pick so the accessible name stays current when the host
  // uses Select uncontrolled (a controlled host re-renders with its own value).
  const [picked, setPicked] = useState<string | undefined>(undefined);
  const selectedLabel = options.find((option) => option.value === (value ?? picked))?.label;
  const describedBy = field?.describedBy;
  const invalid = field?.invalid || undefined;
  const required = field?.required || undefined;

  return (
    <SelectPrimitive.Root
      value={value}
      onValueChange={(next) => {
        setPicked(next);
        onValueChange?.(next);
      }}
      disabled={disabled}
      required={required}
    >
      <SelectPrimitive.Trigger
        ref={ref}
        id={controlId}
        // The accessible name composes the Field label and the chosen
        // value, so the announced name carries what is selected. (Self-
        // referencing aria-labelledby is dropped by the name algorithm's
        // circular-reference guard, so the suffix is composed in React.)
        aria-label={
          field ? (selectedLabel ? `${field.label}: ${selectedLabel}` : field.label) : undefined
        }
        aria-describedby={describedBy}
        aria-invalid={invalid}
        className={cn(trigger, className)}
      >
        <SelectPrimitive.Value placeholder={placeholder} />
        <SelectPrimitive.Icon>
          <ChevronDown aria-hidden="true" className="size-4 flex-none text-text-secondary" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content position="popper" sideOffset={4} className={content}>
          <SelectPrimitive.Viewport className="p-1">
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={option.value}
                disabled={option.disabled}
                className={item}
              >
                <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="absolute right-3 inline-flex">
                  <Check aria-hidden="true" className="size-4 text-accent-text" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
});
