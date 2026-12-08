import { forwardRef } from 'react';
import * as RadioGroup from '@radix-ui/react-radio-group';
import { cn } from './cn';

/**
 * SegmentedControl — enum field with few options (docs/03 §5.1: enum →
 * segmented control for ≤ 4 options, select otherwise). Built on Radix
 * RadioGroup: the group is a radiogroup, each option a radio with
 * aria-checked. Arrows rove focus between options (skipping disabled
 * ones, wrapping at the ends); Space activates the focused option —
 * focus and selection are separate, per Radix RadioGroup 1.x (Enter is
 * preventDefault'ed there and does not activate).
 *
 * The group needs an accessible name: pass aria-label or aria-labelledby.
 * More than 4 options is a spec violation and warns in development.
 * The selected option uses the accent fill with the on-accent label —
 * the pair the contrast checker proves for the accent voice.
 */

export interface SegmentedOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SegmentedControlProps
  extends Pick<React.ComponentProps<typeof RadioGroup.Root>, 'aria-label' | 'aria-labelledby'> {
  options: SegmentedOption[];
  value?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  className?: string;
}

const group =
  'inline-flex items-center gap-0.5 rounded-control border border-surface-border-hairline bg-surface-tile p-0.5';

const item =
  'inline-flex h-7 cursor-pointer select-none items-center justify-center whitespace-nowrap px-3 ' +
  'rounded-[calc(0.375rem-2px)] text-small text-text-secondary ' +
  'transition-colors duration-[var(--motion-fast)] ' +
  'data-[state=checked]:bg-accent data-[state=checked]:text-on-accent data-[state=checked]:font-medium ' +
  'data-[disabled]:pointer-events-none data-[disabled]:text-surface-disabled';

export const SegmentedControl = forwardRef<HTMLDivElement, SegmentedControlProps>(
  function SegmentedControl({ options, value, onValueChange, disabled, className, ...props }, ref) {
    if (process.env.NODE_ENV !== 'production' && options.length > 4) {
      // eslint-disable-next-line no-console
      console.warn(
        `SegmentedControl: ${options.length} options exceeds the 4-option cap of docs/03 §5.1; use Select.`,
      );
    }

    return (
      <RadioGroup.Root
        ref={ref}
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        className={cn(group, className)}
        {...props}
      >
        {options.map((option) => (
          <RadioGroup.Item
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            className={item}
          >
            {option.label}
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    );
  },
);
