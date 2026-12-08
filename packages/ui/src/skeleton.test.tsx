import { describe, expect, it } from 'vitest';
import { Skeleton } from './Skeleton';
import { expectAccessible, renderFixture } from './test/ui';

describe('Skeleton fixtures (docs/04 §9.5)', () => {
  it('renders a decorative pulse bar and passes axe', async () => {
    const view = renderFixture(
      <div>
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-4 w-24" />
      </div>,
    );
    const bars = view.container.querySelectorAll('.mosaic-skeleton');
    expect(bars).toHaveLength(2);
    for (const bar of bars) {
      expect(bar).toHaveAttribute('aria-hidden', 'true');
    }
    await expectAccessible(view.container);
  });
});
