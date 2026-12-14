import './button-group.js';
import { html } from 'lit';
import { render } from 'vitest-browser-lit';
import { axeRun } from '../../internal/test/a11y.js';
import { UUIButtonGroupElement } from './button-group.element';
import '../button/button.js';

describe('UuiButtonGroup', () => {
  let element: UUIButtonGroupElement;
  beforeEach(async () => {
    element = render(html`
      <uui-button-group
        ><uui-button label="My label">Hello uui-button</uui-button
        ><uui-button label="My label">Hello uui-button</uui-button
        ><uui-button label="My label"
          >Hello uui-button</uui-button
        ></uui-button-group
      >
    `).container.querySelector('uui-button-group')!;

    await element.updateComplete;
  });

  it('is defined', () => {
    expect(element).toBeInstanceOf(UUIButtonGroupElement);
  });

  it('renders a slot', () => {
    const slot = element.shadowRoot!.querySelector('slot')!;
    expect(slot).not.toBe(null);
  });

  it('passes the a11y audit', async () => {
    expect(await axeRun(element)).toHaveNoViolations();
  });
});

describe('UuiButtonGroup text direction', () => {
  const renderGroup = async (dir: string, look?: string) => {
    const group = render(html`
      <div dir=${dir} style="--uui-border-radius-3: 6px">
        <uui-button-group
          ><uui-button label="First" look=${look ?? 'default'}>First</uui-button
          ><uui-button label="Last" look=${look ?? 'default'}
            >Last</uui-button
          ></uui-button-group
        >
      </div>
    `).container.querySelector('uui-button-group')!;
    const buttons = [...group.querySelectorAll('uui-button')];
    await Promise.all(buttons.map(button => button.updateComplete));
    // Left to right on screen, whatever the document order.
    return buttons.sort(
      (a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left,
    );
  };

  const roundedSides = (button: Element) => {
    const style = getComputedStyle(
      button.shadowRoot!.querySelector('#button')!,
    );
    return {
      left:
        parseFloat(style.borderTopLeftRadius) > 0 &&
        parseFloat(style.borderBottomLeftRadius) > 0,
      right:
        parseFloat(style.borderTopRightRadius) > 0 &&
        parseFloat(style.borderBottomRightRadius) > 0,
    };
  };

  for (const dir of ['ltr', 'rtl']) {
    it(`rounds only the outer corners of the group in ${dir}`, async () => {
      const [left, right] = await renderGroup(dir);

      expect(roundedSides(left)).toEqual({ left: true, right: false });
      expect(roundedSides(right)).toEqual({ left: false, right: true });
    });

    it(`rounds every corner of a lone button in ${dir}`, async () => {
      const group = render(html`
        <div dir=${dir} style="--uui-border-radius-3: 6px">
          <uui-button-group
            ><uui-button label="Only">Only</uui-button></uui-button-group
          >
        </div>
      `).container.querySelector('uui-button-group')!;
      const button = group.querySelector('uui-button')!;
      await button.updateComplete;

      expect(roundedSides(button)).toEqual({ left: true, right: true });
    });

    it(`overlaps the borders of adjacent outline buttons in ${dir}`, async () => {
      const [left, right] = await renderGroup(dir, 'outline');

      // Firefox lays out on a sub-pixel grid, so the overlap can be off by a fraction.
      expect(
        left.getBoundingClientRect().right - right.getBoundingClientRect().left,
      ).toBeCloseTo(1, 2);
    });
  }
});
