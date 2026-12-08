/**
 * UI package — Mosaic design system components (docs/04 §9.2).
 * AGPL-3.0-only. Depends on React, Radix Slot, Lucide and Tailwind only;
 * no imports from apps/*, engine or sdk (docs/05 §9).
 *
 * Styles: compile src/styles.css with `pnpm --filter @mosaic/ui build:css`
 * and import the dist/mosaic-ui.css once per app.
 */

export { Button, type ButtonProps, type ButtonSize, type ButtonVariant } from './Button';
export { IconButton, type IconButtonProps, type IconButtonSize, type IconButtonVariant } from './IconButton';
export { Badge, type BadgeProps, type BadgeVariant } from './Badge';
export { StatusDot, type StatusDotProps, type StatusDotStatus } from './StatusDot';
export { Skeleton, type SkeletonProps } from './Skeleton';
export { EmptyState, type EmptyStateProps } from './EmptyState';
export { ErrorState, type ErrorStateProps } from './ErrorState';
export { StaleBanner, type StaleBannerProps } from './StaleBanner';
export { ReadOnlyNotice, type ReadOnlyNoticeProps } from './ReadOnlyNotice';

/* Batch 2 — interactive primitives (docs/04 §14 item 3). */
export { Toggle, type ToggleProps } from './Toggle';
export { Field, useField, type FieldProps } from './Field';
export { TextInput, type TextInputProps } from './TextInput';
export {
  Select,
  type SelectOption,
  type SelectProps,
} from './Select';
export {
  SegmentedControl,
  type SegmentedOption,
  type SegmentedControlProps,
} from './SegmentedControl';
export { Tabs, type TabItem, type TabsProps } from './Tabs';
export { Tooltip, type TooltipProps } from './Tooltip';
export { Menu, type MenuItemDef, type MenuProps } from './Menu';
export { Sheet, type SheetProps } from './Sheet';
export { ToastStack, type ToastItem, type ToastStackProps } from './Toast';

export { cn } from './cn';
