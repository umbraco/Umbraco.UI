import './tabs.js';
import { html } from 'lit';
import { render } from 'vitest-browser-lit';

import { axeRun } from '../../internal/test/a11y.js';
import { oneEvent } from '../../internal/test/index.js';

import { UUITabGroupElement } from './tab-group.element';
import { UUITabElement } from './tab.element';

import '../button/button.js';
import '../popover-container/popover-container.js';
import '../symbol-more/symbol-more.js';

describe('UuiTab', () => {
  let element: UUITabGroupElement;
  let tabs: UUITabElement[];

  beforeEach(async () => {
    element = render(html`
      <uui-tab-group>
        <uui-tab label="Content">Content</uui-tab>
        <uui-tab label="Packages">Packages</uui-tab>
        <uui-tab label="Media" active>Media</uui-tab>
        <uui-tab label="Content1">Content to force a more button</uui-tab>
        <uui-tab label="Content2">Content to force a more button</uui-tab>
        <uui-tab label="Content3">Content to force a more button</uui-tab>
        <uui-tab label="Content4">Content to force a more button</uui-tab>
        <uui-tab label="Content5">Content to force a more button</uui-tab>
        <uui-tab label="Content6">Content to force a more button</uui-tab>
        <uui-tab label="Content7">Content to force a more button</uui-tab>
        <uui-tab label="Content8">Content to force a more button</uui-tab>
        <uui-tab label="Content9">Content to force a more button</uui-tab>
        <uui-tab label="Content10">Content to force a more button</uui-tab>
        <uui-tab label="Content11">Content to force a more button</uui-tab>
        <uui-tab label="Content12">Content to force a more button</uui-tab>
        <uui-tab label="Content13">Content to force a more button</uui-tab>
        <uui-tab label="Content14">Content to force a more button</uui-tab>
        <uui-tab label="Content15">Content to force a more button</uui-tab>
      </uui-tab-group>
    `).container.querySelector('uui-tab-group')!;

    await element.updateComplete;

    tabs = Array.from(element.querySelectorAll('uui-tab'));
  });

  it('is defined as its own instance', () => {
    expect(element).toBeInstanceOf(UUITabGroupElement);
  });

  it('tab element defined as its own instance', () => {
    expect(tabs[0]).toBeInstanceOf(UUITabElement);
  });

  it('it selects an item', () => {
    tabs[1].click();
    expect(tabs[0].active).toBe(false);
    expect(tabs[1].active).toBe(true);
    expect(tabs[2].active).toBe(false);

    tabs[2].click();
    expect(tabs[0].active).toBe(false);
    expect(tabs[1].active).toBe(false);
    expect(tabs[2].active).toBe(true);
  });

  describe('aria-selected', () => {
    const selectedLabels = (tabElements: Iterable<UUITabElement>) =>
      Array.from(tabElements)
        .filter(
          tab =>
            tab
              .shadowRoot!.querySelector('#button')!
              .getAttribute('aria-selected') === 'true',
        )
        .map(tab => tab.label);

    it('is true on the active tab only, and follows a click', async () => {
      expect(selectedLabels(tabs)).toEqual(['Media']);

      tabs[1].click();
      await Promise.all(tabs.map(tab => tab.updateComplete));
      expect(selectedLabels(tabs)).toEqual(['Packages']);
    });

    it('follows a click on a tab in the dropdown', async () => {
      const dropdown = element.shadowRoot!.querySelector(
        '#hidden-tabs-container',
      )!;
      const dropdownTabs = () =>
        dropdown.querySelectorAll<UUITabElement>('uui-tab');

      await vi.waitFor(() => expect(dropdownTabs().length).toBeGreaterThan(1));
      const copy = Array.from(dropdownTabs()).at(-1)!;
      expect(copy.label).toBe('Content15');

      copy.click();
      await vi.waitFor(() =>
        expect(selectedLabels(dropdownTabs())).toEqual(['Content15']),
      );
      expect(selectedLabels(tabs)).toEqual(['Content15']);
    });
  });

  it('it emits a click event', async () => {
    const listener = oneEvent(element, 'click');
    tabs[0].click();
    const ev = await listener;
    expect(ev.type).toBe('click');
  });

  it('passes the a11y audit', async () => {
    expect(await axeRun(element)).toHaveNoViolations();
  });

  it('tab element passes the a11y audit', async () => {
    expect(await axeRun(tabs[0])).toHaveNoViolations();
  });
});

describe('UUITabGroup text direction', () => {
  const dividerSides = async (dir: string) => {
    const group = render(
      html`<div dir=${dir}>
        <uui-tab-group style="--uui-tab-divider: rgb(255, 0, 0)">
          <uui-tab label="One">One</uui-tab>
          <uui-tab label="Two">Two</uui-tab>
        </uui-tab-group>
      </div>`,
    ).container.querySelector('uui-tab-group')!;
    await group.updateComplete;
    const style = getComputedStyle(group.querySelector('uui-tab')!);
    return { left: style.borderLeftWidth, right: style.borderRightWidth };
  };

  it('puts the divider on the inline end of a tab', async () => {
    expect(await dividerSides('ltr')).toEqual({ left: '0px', right: '1px' });
    expect(await dividerSides('rtl')).toEqual({ left: '1px', right: '0px' });
  });
});

describe('UuiTabGroup with active set from code', () => {
  let group: UUITabGroupElement;
  let tabs: UUITabElement[];

  const copies = () =>
    Array.from(
      group.shadowRoot!.querySelectorAll<UUITabElement>(
        '#hidden-tabs-container uui-tab',
      ),
    );
  const lastCopy = () => copies().at(-1)!;
  const moreButtonHighlighted = () =>
    group
      .shadowRoot!.querySelector('#more-button')!
      .classList.contains('active-inside');
  const ariaSelected = (tab: UUITabElement) =>
    tab.shadowRoot!.querySelector('#button')!.getAttribute('aria-selected');

  let rerender: (template: unknown) => void;

  const template = (activeIndex: number) => html`
    <div style="width: 400px">
      <uui-tab-group>
        ${Array.from(
          { length: 10 },
          (_, i) =>
            html`<uui-tab label="Tab${i + 1}" ?active=${i === activeIndex}
              >Tab number ${i + 1}</uui-tab
            >`,
        )}
      </uui-tab-group>
    </div>
  `;

  beforeEach(async () => {
    const result = render(template(0));
    rerender = result.rerender;
    group = result.container.querySelector('uui-tab-group')!;
    tabs = Array.from(group.querySelectorAll('uui-tab'));
    await vi.waitFor(() => expect(lastCopy()?.label).toBe('Tab10'));
    // Let the first layout settle, so a late re-clone cannot hide the bug
    await new Promise(r =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    );
  });

  it('highlights the copy and the More button when a collapsed tab is made active', async () => {
    expect(moreButtonHighlighted()).toBe(false);

    tabs[0].active = false;
    tabs[9].active = true;

    await vi.waitFor(() => {
      expect(lastCopy().active).toBe(true);
      expect(ariaSelected(lastCopy())).toBe('true');
      expect(moreButtonHighlighted()).toBe(true);
    });
  });

  it('clears the copy and the More button when active moves to a visible tab', async () => {
    lastCopy().click();
    await vi.waitFor(() => {
      expect(tabs[9].active).toBe(true);
      expect(lastCopy().active).toBe(true);
      expect(moreButtonHighlighted()).toBe(true);
    });

    tabs[9].active = false;
    tabs[0].active = true;

    await vi.waitFor(() => {
      expect(lastCopy().active).toBe(false);
      expect(ariaSelected(lastCopy())).toBe('false');
      expect(moreButtonHighlighted()).toBe(false);
    });
  });

  it('follows an active binding in a template', async () => {
    rerender(template(9));

    await vi.waitFor(() => {
      expect(tabs[9].active).toBe(true);
      expect(lastCopy().active).toBe(true);
      expect(ariaSelected(lastCopy())).toBe('true');
      expect(moreButtonHighlighted()).toBe(true);
    });

    rerender(template(0));

    await vi.waitFor(() => {
      expect(tabs[0].active).toBe(true);
      expect(lastCopy().active).toBe(false);
      expect(ariaSelected(lastCopy())).toBe('false');
      expect(moreButtonHighlighted()).toBe(false);
    });
  });

  describe('after the group is moved', () => {
    beforeEach(async () => {
      const target = document.createElement('div');
      target.style.width = '400px';
      group.parentElement!.after(target);
      target.append(group);
      // Let the copies be rebuilt, so only the active observer can update them
      await new Promise(r =>
        requestAnimationFrame(() => requestAnimationFrame(r)),
      );
    });

    it('selects a clicked tab', async () => {
      tabs[1].click();

      await vi.waitFor(() => {
        expect(tabs[1].active).toBe(true);
        expect(tabs[0].active).toBe(false);
      });
    });

    it('selects the original when a copy is clicked', async () => {
      lastCopy().click();

      await vi.waitFor(() => {
        expect(tabs[9].active).toBe(true);
        expect(tabs[0].active).toBe(false);
        expect(lastCopy().active).toBe(true);
        expect(moreButtonHighlighted()).toBe(true);
      });
    });

    it('follows active set from code on a collapsed tab', async () => {
      tabs[0].active = false;
      tabs[9].active = true;

      await vi.waitFor(() => {
        expect(lastCopy().active).toBe(true);
        expect(moreButtonHighlighted()).toBe(true);
      });
    });
  });
});
