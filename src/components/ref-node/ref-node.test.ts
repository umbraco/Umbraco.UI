import '../icon/icon.js';
import { html } from 'lit';
import { render } from 'vitest-browser-lit';

import { axeRun } from '../../internal/test/a11y.js';
import { oneEvent } from '../../internal/test/index.js';
import { UUIRefNodeElement } from './ref-node.element';
import './ref-node.js';

describe('UUIRefNodeElement', () => {
  let element: UUIRefNodeElement;

  beforeEach(async () => {
    element = render(
      html` <uui-ref-node name="Node" detail="Detail"></uui-ref-node>`,
    ).container.querySelector('uui-ref-node')!;

    await element.updateComplete;
  });

  it('passes the a11y audit', async () => {
    expect(await axeRun(element)).toHaveNoViolations();
  });

  describe('properties', () => {
    it('has an error property', () => {
      expect(element).toHaveProperty('error');
    });

    it('has a disabled property', () => {
      expect(element).toHaveProperty('disabled');
    });

    it('has a name property', () => {
      expect(element).toHaveProperty('name');
    });

    it('has detail property', () => {
      expect(element).toHaveProperty('detail');
    });
  });

  describe('template', () => {
    it('renders a default slot', () => {
      const slot = element.shadowRoot!.querySelector('slot')!;
      expect(slot).not.toBe(null);
    });

    it('renders an icon slot', () => {
      const slot = element.shadowRoot!.querySelector('slot[name=icon]')!;
      expect(slot).not.toBe(null);
    });

    it('renders a tag slot', () => {
      const slot = element.shadowRoot!.querySelector('slot[name=tag]')!;
      expect(slot).not.toBe(null);
    });

    it('renders an actions slot', () => {
      const slot = element.shadowRoot!.querySelector('slot[name=actions]')!;
      expect(slot).not.toBe(null);
    });
  });

  describe('layout', () => {
    const longName =
      'A name that is far too long to fit next to the actions of a narrow ref node';

    for (const readonly of [false, true]) {
      it(`keeps the actions inside a ${readonly ? 'readonly' : 'clickable'} ref node with a long name`, async () => {
        const refNode = render(
          html`<div style="width: 340px">
            <uui-ref-node standalone ?readonly=${readonly} name=${longName}>
              <button slot="actions">Remove</button>
            </uui-ref-node>
          </div>`,
        ).container.querySelector('uui-ref-node')!;
        await refNode.updateComplete;

        const action = refNode.querySelector('button')!;
        expect(action.getBoundingClientRect().right).toBeLessThanOrEqual(
          refNode.getBoundingClientRect().right,
        );
      });
    }
  });

  describe('events', () => {
    describe('open', () => {
      it('emits a open event when info is clicked', async () => {
        const listener = oneEvent(element, 'open');
        const infoElement: HTMLElement | null =
          element.shadowRoot!.querySelector('#info');
        infoElement?.click();
        const event = await listener;
        expect(event).not.toBe(null);
        expect(event.type).toBe('open');
      });

      it('emits a open event when icon is clicked', async () => {
        const listener = oneEvent(element, 'open');
        const iconElement: HTMLElement | null =
          element.shadowRoot!.querySelector('#icon');
        iconElement?.click();
        const event = await listener;
        expect(event).not.toBe(null);
        expect(event.type).toBe('open');
      });
    });

    describe('selectable', () => {
      it('emits a selected event when selectable', async () => {
        element.selectable = true;
        await element.updateComplete;
        const listener = oneEvent(element, 'selected');
        element.click();
        const event = await listener;
        expect(event).not.toBe(null);
        expect(event.type).toBe('selected');
        expect(element.selected).toBe(true);
      });
    });
  });
});

describe('UUIRefNode text direction', () => {
  const measure = async (dir: string) => {
    const node = render(
      html`<div
        dir=${dir}
        style="--uui-size-1: 3px; --uui-size-2: 6px; --uui-size-3: 9px; width:400px">
        <uui-ref-node name="Name">
          <span
            slot="icon"
            style="display:inline-block;width:20px;height:20px"></span>
        </uui-ref-node>
      </div>`,
    ).container.querySelector('uui-ref-node')!;
    await node.updateComplete;
    const host = node.getBoundingClientRect();
    const icon = node
      .shadowRoot!.querySelector('#icon')!
      .getBoundingClientRect();
    const name = node
      .shadowRoot!.querySelector('#name')!
      .getBoundingClientRect();
    return dir === 'rtl'
      ? { inset: host.right - icon.right, gap: icon.left - name.right }
      : { inset: icon.left - host.left, gap: name.left - icon.right };
  };

  it('spaces the icon from the edge and the name in both directions', async () => {
    const ltr = await measure('ltr');
    const rtl = await measure('rtl');
    expect(rtl.inset).toBeCloseTo(ltr.inset, 1);
    expect(rtl.gap).toBeCloseTo(ltr.gap, 1);
  });
});
