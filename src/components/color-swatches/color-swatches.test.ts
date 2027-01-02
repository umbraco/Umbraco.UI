import './color-swatches.js';
import { html } from 'lit';
import { render } from 'vitest-browser-lit';
import { userEvent } from 'vitest/browser';
import { axeRun } from '../../internal/test/a11y.js';
import { UUIColorSwatchesElement } from './color-swatches.element';
import type { UUIColorSwatchElement } from '../color-swatch/color-swatch.element.js';

import '../color-swatch/color-swatch.js';

describe('UUIColorSwatchesElement', () => {
  let element: UUIColorSwatchesElement;

  beforeEach(async () => {
    element = render(html`
      <uui-color-swatches label="Color swatches"></uui-color-swatches>
    `).container.querySelector('uui-color-swatches')!;

    await element.updateComplete;
  });

  it('is defined with its own instance', () => {
    expect(element).toBeInstanceOf(UUIColorSwatchesElement);
  });

  it('passes the a11y audit', async () => {
    expect(await axeRun(element)).toHaveNoViolations();
  });
});

describe('UUIColorSwatchesElement value', () => {
  let element: UUIColorSwatchesElement;
  let swatches: UUIColorSwatchElement[];

  beforeEach(async () => {
    element = render(html`
      <uui-color-swatches label="Color swatches" value="#ff0000">
        <uui-color-swatch label="Red" value="#ff0000"></uui-color-swatch>
        <uui-color-swatch label="Green" value="#00ff00"></uui-color-swatch>
      </uui-color-swatches>
    `).container.querySelector('uui-color-swatches')!;
    swatches = Array.from(element.querySelectorAll('uui-color-swatch'));

    await element.updateComplete;
  });

  it('selects the swatch matching the initial value', () => {
    expect(swatches[0].selected).toBe(true);
    expect(swatches[0].getAttribute('aria-checked')).toBe('true');
    expect(swatches[1].selected).toBe(false);
  });

  it('updates the selection when value is set programmatically', async () => {
    element.value = '#00ff00';
    await element.updateComplete;

    expect(swatches[0].selected).toBe(false);
    expect(swatches[0].getAttribute('aria-checked')).toBe('false');
    expect(swatches[1].selected).toBe(true);
    expect(swatches[1].active).toBe(true);
    expect(swatches[1].getAttribute('aria-checked')).toBe('true');
  });

  it('clears the selection when value is set to an empty string', async () => {
    element.value = '';
    await element.updateComplete;

    expect(swatches.some(swatch => swatch.selected)).toBe(false);
  });
});

describe('UUIColorSwatchesElement disabled and readonly', () => {
  async function renderSwatches(state?: 'disabled' | 'readonly') {
    const element = render(html`
      <uui-color-swatches
        label="Color swatches"
        ?disabled=${state === 'disabled'}
        ?readonly=${state === 'readonly'}>
        <uui-color-swatch label="Red" value="#ff0000"></uui-color-swatch>
        <uui-color-swatch label="Green" value="#00ff00"></uui-color-swatch>
      </uui-color-swatches>
    `).container.querySelector('uui-color-swatches')!;
    const swatches = Array.from(element.querySelectorAll('uui-color-swatch'));
    await updated(element, swatches);
    return { element, swatches };
  }

  async function updated(
    element: UUIColorSwatchesElement,
    swatches: UUIColorSwatchElement[],
  ) {
    await element.updateComplete;
    await Promise.all(swatches.map(swatch => swatch.updateComplete));
  }

  for (const state of ['disabled', 'readonly'] as const) {
    it(`makes the swatches selectable when ${state} is removed`, async () => {
      const { element, swatches } = await renderSwatches(state);
      expect(swatches.every(swatch => swatch[state])).toBe(true);

      element[state] = false;
      await updated(element, swatches);

      expect(swatches.some(swatch => swatch[state])).toBe(false);
      await userEvent.click(swatches[1]);
      expect(element.value).toBe('#00ff00');

      await userEvent.click(swatches[1]);
      expect(element.value).toBe('');
    });

    it(`makes the swatches ${state} when ${state} is set later`, async () => {
      const { element, swatches } = await renderSwatches();

      element[state] = true;
      await updated(element, swatches);

      expect(swatches.every(swatch => swatch[state])).toBe(true);
      expect(swatches.some(swatch => swatch.selectable)).toBe(false);
    });
  }

  it('treats undefined as not disabled and not readonly', async () => {
    const { element, swatches } = await renderSwatches();
    Object.assign(element, { disabled: undefined, readonly: undefined });
    await updated(element, swatches);

    expect(swatches.some(swatch => swatch.disabled || swatch.readonly)).toBe(
      false,
    );
    expect(swatches.every(swatch => swatch.selectable)).toBe(true);
  });

  it('keeps a swatch that is disabled by itself on the first render', async () => {
    const element = render(html`
      <uui-color-swatches label="Color swatches">
        <uui-color-swatch
          label="Red"
          value="#ff0000"
          disabled></uui-color-swatch>
      </uui-color-swatches>
    `).container.querySelector('uui-color-swatches')!;
    const swatch = element.querySelector('uui-color-swatch')!;
    await updated(element, [swatch]);

    expect(swatch.disabled).toBe(true);
    expect(swatch.selectable).toBe(false);
  });

  it('keeps the swatches unselectable until both are removed', async () => {
    const { element, swatches } = await renderSwatches('readonly');
    element.disabled = true;
    await updated(element, swatches);

    element.readonly = false;
    await updated(element, swatches);
    expect(swatches.some(swatch => swatch.selectable)).toBe(false);

    element.disabled = false;
    await updated(element, swatches);
    expect(swatches.every(swatch => swatch.selectable)).toBe(true);
  });

  it('keeps a swatch that is disabled by itself when readonly changes', async () => {
    const { element, swatches } = await renderSwatches('readonly');
    swatches[0].disabled = true;
    await updated(element, swatches);

    element.readonly = false;
    await updated(element, swatches);

    expect(swatches[0].disabled).toBe(true);
    expect(swatches[0].selectable).toBe(false);
    expect(swatches[1].selectable).toBe(true);
  });
});
