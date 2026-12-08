import { forwardRef } from 'react';
import * as Switch from '@radix-ui/react-switch';
import { cn } from './cn';

/**
 * Toggle — a switch (docs/04 §14 item 3, field-type mapping in docs/03 §5.1:
 * boolean → switch). Built on Radix Switch: role="switch", aria-checked,
 * Space and Enter toggle it, and the accessible name comes from the caller
 * (aria-label or a wrapping Field label). State is never colour-only: the
 * thumb position moves with the state and aria-checked carries it.
 *
 * The checked track uses the accent fill; the thumb on a checked track is
 * --on-accent, the checker-enforced per-glaze extreme (a light thumb measures
 * 2.62:1 on Paper/amber, under the 3:1 non-text floor). Unchecked, the thumb
 * sits on the raised tile with a hairline border; the state is carried by
 * position, the hairline, and aria-checked, never colour alone.
 */
export type ToggleProps = Omit<React.ComponentProps<typeof Switch.Root>, 'asChild'>;

const track =
  'relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full ' +
  'border border-surface-border-hairline bg-surface-tile-raised ' +
  'transition-colors duration-[var(--motion-fast)] ' +
  'data-[state=checked]:bg-accent ' +
  'disabled:pointer-events-none disabled:opacity-60';

const thumb =
  'pointer-events-none block size-4 translate-x-0.5 rounded-full ' +
  'border border-surface-border-hairline bg-surface-canvas ' +
  'transition-transform duration-[var(--motion-fast)] ' +
  'data-[state=checked]:border-transparent data-[state=checked]:bg-on-accent ' +
  'data-[state=checked]:translate-x-[18px]';

export const Toggle = forwardRef<HTMLButtonElement, ToggleProps>(function Toggle(
  { className, ...props },
  ref,
) {
  return (
    <Switch.Root ref={ref} className={cn(track, className)} {...props}>
      <Switch.Thumb className={thumb} />
    </Switch.Root>
  );
});
