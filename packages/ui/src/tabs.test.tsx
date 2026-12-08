import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { getRoles } from '@testing-library/dom';
import { Tabs } from './Tabs';
import { expectAccessible, renderFixture } from './test/ui';

const items = [
  { value: 'layout', label: 'Layout', content: 'Layout panel' },
  { value: 'content', label: 'Content', content: 'Content panel' },
  { value: 'bindings', label: 'Bindings', content: 'Bindings panel' },
];

describe('Tabs fixtures (docs/04 §13 item 5: a fixture per state)', () => {
  it('renders the tablist with one active tab and its panel, and passes axe', async () => {
    const view = renderFixture(<Tabs items={items} value="layout" aria-label="Canvas settings" />);

    expect(getRoles(view.container)).toMatchObject({
      tablist: expect.any(Array),
      tab: expect.any(Array),
      tabpanel: expect.any(Array),
    });
    const tabs = view.getAllByRole('tab');
    expect(tabs).toHaveLength(3);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[1]).toHaveAttribute('aria-selected', 'false');
    await expectAccessible(view.container);
  });
});

describe('Tabs behaviour (docs/03 §6.4)', () => {
  it('labels each panel with its tab', () => {
    const view = renderFixture(<Tabs items={items} value="content" aria-label="Canvas settings" />);
    const panel = view.getByRole('tabpanel');
    expect(panel).toHaveAccessibleName('Content');
    const tabId = panel.getAttribute('aria-labelledby')!;
    expect(view.getByRole('tab', { name: 'Content' })).toHaveAttribute('id', tabId);
  });

  it('activates on click and shows the panel', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    // Uncontrolled here: the host updates state on onValueChange.
    const view = renderFixture(
      <Tabs items={items} onValueChange={onValueChange} aria-label="Canvas settings" />,
    );
    await user.click(view.getByRole('tab', { name: 'Bindings' }));
    expect(onValueChange).toHaveBeenCalledWith('bindings');
    expect(view.getByRole('tabpanel', { name: 'Bindings' })).toHaveTextContent('Bindings panel');
  });

  it('moves focus and activates with the arrow keys (automatic activation)', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    // Uncontrolled here so activation can take effect without a host re-render.
    const view = renderFixture(
      <Tabs items={items} onValueChange={onValueChange} aria-label="Canvas settings" />,
    );
    const tabs = view.getAllByRole('tab');
    tabs[0].focus();
    await user.keyboard('{ArrowRight}');
    expect(tabs[1]).toHaveFocus();
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
    expect(onValueChange).toHaveBeenLastCalledWith('content');

    // Backwards from the first tab wraps to the last one.
    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(tabs[0]).not.toHaveFocus();
    expect(tabs[2]).toHaveFocus();
    expect(tabs[2]).toHaveAttribute('aria-selected', 'true');
    expect(onValueChange).toHaveBeenLastCalledWith('bindings');
  });

  it('is controlled: the selected tab follows the value prop', () => {
    const view = renderFixture(
      <Tabs items={items} value="bindings" aria-label="Canvas settings" />,
    );
    expect(view.getByRole('tab', { name: 'Bindings' })).toHaveAttribute('aria-selected', 'true');
    expect(view.getByRole('tabpanel')).toHaveAccessibleName('Bindings');
  });
});
