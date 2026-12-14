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
    element = render(
      html`<uui-select
        label="foo"
        name="bar"
        value="orange"
        .options=${options}></uui-select>`,
    ).container.querySelector('uui-select')!;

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
    formElement = render(
      html` <form>
        <uui-select
          label="foo"
          name="bar"
          value="orange"
          .options=${options}></uui-select>
      </form>`,
    ).container.querySelector('form')!;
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
      formElement = render(
        html`<form>
          <uui-select
            label="test label"
            name="test"
            value="orange"
            .options=${options}></uui-select>
        </form>`,
      ).container.querySelector('form')!;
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

describe('UUISelect value', () => {
  const mount = async (template: ReturnType<typeof html>) => {
    const element = render(template).container.querySelector('uui-select')!;
    await element.updateComplete;
    return element;
  };

  const nativeValue = (element: UUISelectElement) =>
    element.shadowRoot!.querySelector('select')!.value;

  const withoutAubergine = options.filter(option => option.value !== 'purple');

  it('selects the option matching the value', async () => {
    const element = await mount(
      html`<uui-select
        label="foo"
        value="purple"
        .options=${options}></uui-select>`,
    );

    expect(element.value).toBe('purple');
    expect(nativeValue(element)).toBe('purple');
  });

  it('keeps the value when the options are replaced', async () => {
    const element = await mount(
      html`<uui-select
        label="foo"
        value="purple"
        .options=${options}></uui-select>`,
    );

    element.options = [...options].reverse();
    await element.updateComplete;

    expect(element.value).toBe('purple');
    expect(nativeValue(element)).toBe('purple');
  });

  it('keeps the option picked by the user when the options are replaced', async () => {
    const element = await mount(
      html`<uui-select label="foo" .options=${options}></uui-select>`,
    );
    const select = element.shadowRoot!.querySelector('select')!;

    select.value = 'yellow';
    select.dispatchEvent(new Event('change'));
    element.options = [...options].reverse();
    await element.updateComplete;

    expect(element.value).toBe('yellow');
    expect(nativeValue(element)).toBe('yellow');
  });

  it('holds a value set before the options arrive', async () => {
    const element = await mount(
      html`<uui-select label="foo" value="purple"></uui-select>`,
    );
    expect(nativeValue(element)).toBe('');

    element.options = [];
    await element.updateComplete;
    element.options = options;
    await element.updateComplete;

    expect(element.value).toBe('purple');
    expect(nativeValue(element)).toBe('purple');
  });

  it('clears a value that the new options do not contain', async () => {
    const element = await mount(
      html`<uui-select
        label="foo"
        value="purple"
        .options=${options}></uui-select>`,
    );

    element.options = withoutAubergine;
    await element.updateComplete;

    expect(element.value).toBe('');
    expect(nativeValue(element)).toBe('');
  });

  it('holds the value while the options are reloaded', async () => {
    const element = await mount(
      html`<uui-select
        label="foo"
        value="purple"
        .options=${options}></uui-select>`,
    );

    element.options = [];
    await element.updateComplete;
    expect(element.value).toBe('purple');
    expect(nativeValue(element)).toBe('');

    element.options = [...options];
    await element.updateComplete;
    expect(element.value).toBe('purple');
    expect(nativeValue(element)).toBe('purple');
  });

  it('selects an option with an empty value over the placeholder', async () => {
    const element = await mount(
      html`<uui-select
        label="foo"
        placeholder="Pick one"
        .options=${[{ name: 'Default', value: '' }, ...options]}></uui-select>`,
    );
    const select = element.shadowRoot!.querySelector('select')!;

    expect(select.selectedOptions[0].textContent?.trim()).toBe('Default');
  });

  it('shows the placeholder when no option matches the value', async () => {
    const element = await mount(
      html`<uui-select
        label="foo"
        placeholder="Pick one"
        .options=${options}></uui-select>`,
    );
    const select = element.shadowRoot!.querySelector('select')!;

    expect(select.selectedOptions[0].textContent?.trim()).toBe('Pick one');
  });

  it('shows the name of the option matching the value when readonly', async () => {
    const element = await mount(
      html`<uui-select
        label="foo"
        readonly
        value="purple"
        .options=${options}></uui-select>`,
    );

    expect(element.shadowRoot!.textContent).toContain('Aubergine');
  });

  describe('options that set selected', () => {
    const select = (value?: string): Array<UUISelectOption> =>
      options.map(option => ({ ...option, selected: option.value === value }));
    const preselected = select('purple');

    it('takes the value from the option marked as selected', async () => {
      const element = await mount(
        html`<uui-select label="foo" .options=${preselected}></uui-select>`,
      );

      expect(element.value).toBe('purple');
      expect(nativeValue(element)).toBe('purple');
    });

    it('lets the option marked as selected win over the value when the options are set', async () => {
      const element = await mount(
        html`<uui-select
          label="foo"
          value="yellow"
          .options=${preselected}></uui-select>`,
      );

      expect(element.value).toBe('purple');
      expect(nativeValue(element)).toBe('purple');
    });

    it('lets a value set afterwards win over the option marked as selected', async () => {
      const element = await mount(
        html`<uui-select label="foo" .options=${preselected}></uui-select>`,
      );

      element.value = 'yellow';
      await element.updateComplete;

      expect(element.value).toBe('yellow');
      expect(nativeValue(element)).toBe('yellow');
    });

    it('follows the selected option each time the options are set', async () => {
      const element = await mount(
        html`<uui-select label="foo" .options=${preselected}></uui-select>`,
      );

      element.options = select('yellow');
      await element.updateComplete;

      expect(element.value).toBe('yellow');
      expect(nativeValue(element)).toBe('yellow');
    });

    it('clears the value when the options are set with none selected', async () => {
      const element = await mount(
        html`<uui-select label="foo" .options=${preselected}></uui-select>`,
      );

      element.options = select();
      await element.updateComplete;

      expect(element.value).toBe('');
      expect(nativeValue(element)).toBe('');
    });

    it('resets a pick by the user to the selected option when the options are set', async () => {
      const element = await mount(
        html`<uui-select label="foo" .options=${preselected}></uui-select>`,
      );
      const native = element.shadowRoot!.querySelector('select')!;

      native.value = 'yellow';
      native.dispatchEvent(new Event('change'));
      element.options = select('purple');
      await element.updateComplete;

      expect(element.value).toBe('purple');
      expect(nativeValue(element)).toBe('purple');
    });
  });
});
