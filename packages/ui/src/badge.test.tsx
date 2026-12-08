import { describe, expect, it } from 'vitest';
import { Badge } from './Badge';
import { expectAccessible, renderFixture } from './test/ui';

describe('Badge fixtures', () => {
  it('renders neutral and accent variants and passes axe', async () => {
    const view = renderFixture(
      <div>
        <Badge>Draft</Badge>
        <Badge variant="accent">3 new</Badge>
      </div>,
    );
    const badges = view.container.querySelectorAll('span');
    expect(badges[0]?.className).toContain('bg-surface-tile');
    expect(badges[1]?.className).toContain('bg-accent');
    expect(badges[1]?.className).toContain('text-on-accent');
    await expectAccessible(view.container);
  });
});
