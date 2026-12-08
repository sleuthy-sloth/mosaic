import { describe, expect, it } from 'vitest';
import { StatusDot } from './StatusDot';
import { expectAccessible, renderFixture } from './test/ui';

describe('StatusDot fixtures (docs/04 §3.3: colour AND shape)', () => {
  it('renders nothing for ok', () => {
    const view = renderFixture(<StatusDot status="ok" />);
    expect(view.container.querySelector('.mosaic-statusdot')).toBeNull();
  });

  it('renders the four visual states with an accessible label each', async () => {
    const view = renderFixture(
      <div>
        <StatusDot status="loading" label="Loading" />
        <StatusDot status="stale" label="As of 14:20" />
        <StatusDot status="degraded" label="Partial data" />
        <StatusDot status="error" label="Feed could not be reached" />
      </div>,
    );

    const dots = view.container.querySelectorAll('.mosaic-statusdot');
    expect(dots).toHaveLength(4);

    expect(view.getByLabelText('Loading')).toHaveClass('mosaic-statusdot--loading');
    expect(view.getByLabelText('As of 14:20')).toHaveClass('mosaic-statusdot--stale');
    expect(view.getByLabelText('Partial data')).toHaveClass('mosaic-statusdot--degraded');
    expect(view.getByLabelText('Feed could not be reached')).toHaveClass('mosaic-statusdot--error');

    for (const dot of dots) {
      expect(dot).toHaveAttribute('role', 'img');
      expect(dot.getAttribute('title')).toBe(dot.getAttribute('aria-label'));
    }
    await expectAccessible(view.container);
  });
});
