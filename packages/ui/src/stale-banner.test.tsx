import { describe, expect, it } from 'vitest';
import { StaleBanner } from './StaleBanner';
import { expectAccessible, renderFixture } from './test/ui';

describe('StaleBanner fixture (docs/04 §3.3: "As of …")', () => {
  it('renders the as-of time as a status region, and passes axe', async () => {
    const view = renderFixture(<StaleBanner asOf="14:20" />);
    expect(view.getByRole('status')).toHaveTextContent('As of 14:20');
    await expectAccessible(view.container);
  });

  it('lets the host supply fully localised copy', async () => {
    const view = renderFixture(
      <StaleBanner asOf="14:20">
        <span>Cached from 14:20</span>
      </StaleBanner>,
    );
    expect(view.getByRole('status')).toHaveTextContent('Cached from 14:20');
    await expectAccessible(view.container);
  });
});
