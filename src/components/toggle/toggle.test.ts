import './toggle.js';
import { html } from 'lit';
import { render } from 'vitest-browser-lit';

import { axeRun } from '../../internal/test/a11y.js';
import { oneEvent } from '../../internal/test/index.js';
import { UUIBooleanInputElement } from '../boolean-input/boolean-input.js';

import { UUIToggleElement } from './toggle.element';

describe('UUIToggle', () => {
  let element: UUIToggleElement;
  let input: HTMLInputElement;
  beforeEach(async () => {
    element = render(html`
      <uui-toggle label="test label" name="test"></uui-toggle>
    `).container.querySelector('uui-toggle')!;

    await element.updateComplete;
    input = element.shadowRoot?.querySelector('#input') as HTMLInputElement;
  });

  it('is defined', () => {
    expect(element).toBeInstanceOf(UUIToggleElement);
    expect(element).toBeInstanceOf(UUIBooleanInputElement);
  });

  it('has input element', () => {
    expect(input).not.toBe(null);
  });

  it('passes the a11y audit', async () => {
    expect(await axeRun(element)).toHaveNoViolations();
  });

  it('native input has a correct role', () => {
    expect(input.getAttribute('role')).toBe('switch');
  });

  describe('properties', () => {
    it('has a name property', () => {
      expect(element).toHaveProperty('name');
    });
    it('has a error property', () => {
      expect(element).toHaveProperty('error');
    });
    it('has a value property', () => {
      expect(element).toHaveProperty('value');
    });
    it('has a disabled property', () => {
      expect(element).toHaveProperty('disabled');
    });
    it('has a checked property', () => {
      expect(element).toHaveProperty('checked');
    });

    it('disable property set input to disabled', async () => {
      element.disabled = true;
      await element.updateComplete;
      expect(input.disabled).toBe(true);
    });
  });

  describe('methods', () => {
    it('has a focus method', () => {
      expect(element).toHaveProperty('focus');
    });
    it('focus method sets focus', async () => {
      expect(document.activeElement).not.toBe(element);
      await element.focus();
      expect(document.activeElement).toBe(element);
    });

    it('has a click method', () => {
      expect(element).toHaveProperty('click');
    });
    it('click method changes value', async () => {
      expect(element.checked).not.toBe(true);
      await element.click();
      expect(element.checked).toBe(true);
    });
  });

  describe('events', () => {
    describe('click', () => {
      it('emits a click event when clicked', async () => {
        const listener = oneEvent(element, 'click');
        element.click();
        const event = await listener;
        expect(event).not.toBe(null);
        expect(event.type).toBe('click');
      });
    });
    describe('change', () => {
      it('emits a change event when native input fires one', () => {
        let event: Event | null = null;
        element.addEventListener('change', e => (event = e));
        input.dispatchEvent(new Event('change'));
        expect(event!.target).toBe(element);
      });
    });
  });
});

describe('UUIToggle text direction', () => {
  // Distances from the inline start of the track, so both directions read the same.
  const measure = async (dir: string, checked: boolean) => {
    const toggle = render(
      html`<div dir=${dir}>
        <uui-toggle label="Toggle" ?checked=${checked}></uui-toggle>
      </div>`,
    ).container.querySelector('uui-toggle')!;
    await toggle.updateComplete;
    const track = toggle.shadowRoot!.querySelector('#toggle')!;
    const trackRect = track.getBoundingClientRect();
    const fromStart = (rect: DOMRect) =>
      dir === 'rtl' ? trackRect.right - rect.right : rect.left - trackRect.left;
    const knob = getComputedStyle(track, '::after');
    const shift = new DOMMatrix(knob.transform).m41;
    return {
      knob:
        dir === 'rtl'
          ? parseFloat(knob.right) - shift
          : parseFloat(knob.left) + shift,
      checkedIcon: fromStart(
        toggle
          .shadowRoot!.querySelector('#icon-checked')!
          .getBoundingClientRect(),
      ),
      uncheckedIcon: fromStart(
        toggle
          .shadowRoot!.querySelector('#icon-unchecked')!
          .getBoundingClientRect(),
      ),
    };
  };

  for (const checked of [false, true]) {
    it(`mirrors the knob and icons in rtl when ${checked ? 'checked' : 'unchecked'}`, async () => {
      const ltr = await measure('ltr', checked);
      const rtl = await measure('rtl', checked);
      expect(rtl.knob).toBeCloseTo(ltr.knob, 1);
      expect(rtl.checkedIcon).toBeCloseTo(ltr.checkedIcon, 1);
      expect(rtl.uncheckedIcon).toBeCloseTo(ltr.uncheckedIcon, 1);
    });
  }
});
