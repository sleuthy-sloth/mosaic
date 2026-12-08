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
export { cn } from './cn';
