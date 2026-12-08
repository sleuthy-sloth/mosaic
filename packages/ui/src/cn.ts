/** Join conditional class names. Deliberately tiny — clsx is not needed yet. */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
