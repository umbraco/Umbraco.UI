import './action-bar.js';
import '../button/button.js';
import { html } from 'lit';
import { render } from 'vitest-browser-lit';
import { axeRun } from '../../internal/test/a11y.js';

import { UUIActionBarElement } from './action-bar.element';

describe('UUIActionBarElement', () => {
  let element: UUIActionBarElement;

  beforeEach(async () => {
    element = render(html`
      <uui-action-bar></uui-action-bar>
    `).container.querySelector('uui-action-bar')!;

    await element.updateComplete;
  });

  it('is defined', () => {
    expect(element).toBeInstanceOf(UUIActionBarElement);
  });

  it('passes the a11y audit', async () => {
    expect(await axeRun(element)).toHaveNoViolations();
  });

  describe('template', () => {
    it('renders a default slot', () => {
      const slot = element.shadowRoot!.querySelector('slot')!;
      expect(slot).not.toBe(null);
    });
  });
});

describe('UUIActionBar text direction', () => {
  // Reads the buttons left to right on screen, whatever the document order.
  const outerEnds = async (dir: string, look: string) => {
    const bar = render(
      html`<div dir=${dir} style="--uui-size-2: 6px">
        <uui-action-bar>
          <uui-button label="First" look=${look}>First</uui-button>
          <uui-button label="Middle" look=${look}>Middle</uui-button>
          <uui-button label="Last" look=${look}>Last</uui-button>
        </uui-action-bar>
      </div>`,
    ).container.querySelector('uui-action-bar')!;
    const buttons = [...bar.querySelectorAll('uui-button')];
    await Promise.all(buttons.map(button => button.updateComplete));
    const [left, , right] = buttons
      .sort(
        (a, b) =>
          a.getBoundingClientRect().left - b.getBoundingClientRect().left,
      )
      .map(button =>
        getComputedStyle(button.shadowRoot!.querySelector('#button')!),
      );
    return {
      leftOuter: [left.borderTopLeftRadius, left.paddingLeft],
      leftInner: [left.borderTopRightRadius, left.paddingRight],
      rightOuter: [right.borderTopRightRadius, right.paddingRight],
      rightInner: [right.borderTopLeftRadius, right.paddingLeft],
    };
  };

  for (const look of ['secondary', 'outline']) {
    it(`rounds and pads the outer ends of a ${look} bar in both directions`, async () => {
      expect(await outerEnds('rtl', look)).toEqual(
        await outerEnds('ltr', look),
      );
    });
  }
});
