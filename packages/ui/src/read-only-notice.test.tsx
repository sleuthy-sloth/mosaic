import { describe, expect, it } from 'vitest';
import { ReadOnlyNotice } from './ReadOnlyNotice';
import { expectAccessible, renderFixture } from './test/ui';

describe('ReadOnlyNotice fixture', () => {
  it('renders the default message as a note, and passes axe', async () => {
    const view = renderFixture(<ReadOnlyNotice />);
    expect(view.getByRole('note')).toHaveTextContent('Read only');
    await expectAccessible(view.container);
  });

  it('accepts a host-supplied message', async () => {
    const view = renderFixture(<ReadOnlyNotice message="Shared by your spouse — view only." />);
    expect(view.getByRole('note')).toHaveTextContent('Shared by your spouse — view only.');
    await expectAccessible(view.container);
  });
});
