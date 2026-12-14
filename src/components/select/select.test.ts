import './select.js';
import { html } from 'lit';
import { render } from 'vitest-browser-lit';
import { axeRun } from '../../internal/test/a11y.js';

import type { UUISelectOption } from './select.element';
import { UUISelectElement } from './select.element';

const options: Array<UUISelectOption> = [
  { name: 'Carrot', value: 'orange' },
  { name: 'Cucumber', value: 'green' },
  { name: 'Aubergine', value: 'purple' },
  { name: 'Blueberry', value: 'Blue' },
  { name: 'Banana', value: 'yellow' },
  { name: 'Strawberry', value: 'red' },
];

describe('UUISelectElement', () => {
  let element: UUISelectElement;
  let input: HTMLSelectElement | null | undefined;

  beforeEach(async () => {
    element = render(html`<uui-select
        label="foo"
        name="bar"
        value="orange"
        .options=${options}></uui-select>`).container.querySelector('uui-select')!;

    await element.updateComplete;
    input = element.shadowRoot?.querySelector('#native');
  });

  it('passes the a11y audit', async () => {
    expect(await axeRun(element)).toHaveNoViolations();
  });

  it('is defined with its own instance', () => {
    expect(element).toBeInstanceOf(UUISelectElement);
  });

  it('has internals', () => {
    expect(element).toHaveProperty('_internals');
  });

  it('input exists', () => {
    expect(input).not.toBe(null);
  });

  it('if disabled, disables the native input', async () => {
    element.disabled = true;
    await element.updateComplete;
    expect(input?.disabled).toBe(true);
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
  });
});

describe('UUISelect in Form', () => {
  let formElement: HTMLFormElement;
  let element: UUISelectElement;
  let select: HTMLSelectElement;

  beforeEach(async () => {
    formElement = render(html` <form>
        <uui-select
          label="foo"
          name="bar"
          value="orange"
          .options=${options}></uui-select>
      </form>`).container.querySelector('form')!;
    element = formElement.querySelector('uui-select') as any;
    await element.updateComplete;
    select = element.shadowRoot?.querySelector('select') as HTMLSelectElement;
  });

  it('value is correct', () => {
    expect(element.value).toBe('orange');
  });

  it('if value is set to a string that is not in the options array the value is empty string', async () => {
    element.value = 'something silly';
    await element.updateComplete;
    const formData = new FormData(formElement);
    expect(element.value).toBe('');
    expect(formData.get('bar')).toBe('');
  });

  it('form output', () => {
    const formData = new FormData(formElement);
    expect(formData.get('bar')).toBe('orange');
  });

  it('change value and check output', () => {
    element.value = 'purple';
    const formData = new FormData(formElement);
    expect(formData.get('bar')).toBe('purple');
  });

  it('can be disabled', async () => {
    element.disabled = true;
    await element.updateComplete;
    expect(select.disabled).toBe(true);
  });

  describe('validation', () => {
    let formElement: HTMLFormElement;
    let element: UUISelectElement;
    beforeEach(async () => {
      formElement = render(html`<form>
          <uui-select
            label="test label"
            name="test"
            value="orange"
            .options=${options}></uui-select>
        </form>`).container.querySelector('form')!;
      element = formElement.querySelector('uui-select') as UUISelectElement;
    });

    describe('required', () => {
      beforeEach(async () => {
        element.setAttribute('required', 'true');
        await element.updateComplete;
      });

      it('sets element to invalid when value is empty', async () => {
        element.value = '';
        await element.updateComplete;
        expect(element.checkValidity()).toBe(false);
      });

      it('sets element to valid when it has a value', async () => {
        element.value = options[0].value;
        await element.updateComplete;
        expect(element.checkValidity()).toBe(true);
      });

      it('sets the form to valid when it has a value', async () => {
        element.value = options[0].value;
        await element.updateComplete;
        expect(formElement.checkValidity()).toBe(true);
      });
    });

    describe('custom error', () => {
      beforeEach(async () => {
        element.setAttribute('error', 'true');
        await element.updateComplete;
      });

      it('sets element to invalid when it has a custom error attribute', () => {
        expect(element.checkValidity()).toBe(false);
      });

      it('sets element to valid when it doesnt have a custom error attribute', async () => {
        element.removeAttribute('error');
        await element.updateComplete;
        expect(element.checkValidity()).toBe(true);
      });

      it('sets the form to invalid when value is empty', () => {
        expect(formElement.checkValidity()).toBe(false);
      });

      it('sets the form to valid when it doesnt have a custom error attribute', async () => {
        element.removeAttribute('error');
        await element.updateComplete;
        expect(formElement.checkValidity()).toBe(true);
      });
    });
  });
});
