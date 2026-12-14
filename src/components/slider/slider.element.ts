import { UUIHorizontalPulseKeyframes } from '../../internal/animations/index.js';
import { UUIFormControlWithBasicsMixin } from '../../internal/mixins/index.js';
import { css, html, LitElement, svg } from 'lit';
import { property, query, state } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import { ifDefined } from 'lit/directives/if-defined.js';

import { nativeInputStyles } from './native-input.styles.js';
import { UUISliderEvent } from './UUISliderEvent.js';

const TRACK_PADDING = 12;
const STEP_MIN_WIDTH = 24;

const GenerateStepArray = (start: number, stop: number, step: number) =>
  Array.from({ length: (stop - start) / step + 1 }, (_, i) => start + i * step);

const CountDecimalPlaces = (num: number) => {
  const decimalIndex = num.toString().indexOf('.');
  return decimalIndex >= 0 ? num.toString().length - decimalIndex - 1 : 0;
};

/**
 * @element uui-slider
 * @description - Native `<input type="range">` wrapper.
 * @fires UUISliderEvent#input on input
 * @extends UUIFormControlMixin
 */
export class UUISliderElement extends UUIFormControlWithBasicsMixin(
  LitElement,
  '',
) {
  /**
   * This is a static class field indicating that the element is can be used inside a native form and participate in its events. It may require a polyfill, check support here https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/attachInternals.  Read more about form controls here https://web.dev/more-capable-form-controls/
   * @type {boolean}
   */
  static readonly formAssociated = true;

  #stepDecimalPlaces = 0;

  /**
   * Hides intermediate step values. Dots will still be visible.
   * Minimum and maximum values are only shown on hover or focus.
   * When false, dense steps show only the minimum and maximum values.
   * @type {boolean}
   * @attr 'hide-step-values'
   * @default false
   */
  @property({ type: Boolean, attribute: 'hide-step-values' })
  hideStepValues = false;

  /**
   * Hides the value label on the thumb.
   * @type {boolean}
   * @attr 'hide-value-label'
   * @default false
   */
  @property({ type: Boolean, attribute: 'hide-value-label' })
  hideValueLabel = false;

  /**
   * This is a minimum value of the input.
   * @type {number}
   * @attr
   * @default 0
   */
  @property({ type: Number })
  min = 0;

  /**
   * This is a maximum value of the input.
   * @type {number}
   * @attr
   * @default 100
   */
  @property({ type: Number })
  max = 100;

  /**
   * This reflects the behavior of a native input step attribute.
   * @type {number}
   * @attr
   * @default 1
   */
  @property({ type: Number })
  public get step() {
    return this.#step;
  }

  public set step(value) {
    this.#step = value;
    this.#stepDecimalPlaces = (value.toString().split('.')[1] || []).length;
  }

  #step = 1;

  /**
   * This is a value property of the uui-slider.
   * @type {string}
   * @attr
   * @default ''
   */
  @property({ type: String })
  get value() {
    return super.value;
  }

  set value(newVal) {
    if (newVal instanceof File) {
      return;
    }

    const oldVal = super.value;

    let correctedValue = newVal ? Number.parseFloat(newVal as string) : 0;
    correctedValue = Math.min(Math.max(correctedValue, this.min), this.max);

    if (this.step > 0) {
      correctedValue = Math.round(correctedValue / this.step) * this.step;
    }

    super.value = correctedValue.toFixed(this.#stepDecimalPlaces).toString();

    this._calculateSliderPosition();
    this.requestUpdate('value', oldVal);
  }

  /**
   * Disables the input.
   * @type {boolean}
   * @attr
   * @default false
   */
  @property({ type: Boolean, reflect: true })
  disabled = false;

  /**
   * Sets the input to readonly mode, meaning value cannot be changed but still able to read and select its content.
   * @type {boolean}
   * @attr
   * @default false
   */
  @property({ type: Boolean, reflect: true })
  readonly = false;

  /**
   * Accessible name of the slider, used as the native range input's aria-label. Not rendered visually.
   * @type {string}
   * @attr
   */
  @property({ type: String })
  public label!: string;

  /**
   * Defines the autocomplete attribute, forwarded to the native input. A slider rarely wants autofill; set to "off" to discourage password managers from attaching to it.
   * @type {string}
   * @attr
   * @default undefined
   */
  @property()
  autocomplete?: string;

  @query('#input')
  private readonly _input!: HTMLInputElement;

  @query('#track')
  private readonly _track!: HTMLElement;

  private readonly _resizeObserver = new ResizeObserver(() =>
    this.onWindowResize(),
  );

  constructor() {
    super();
    this.addEventListener('keydown', this.#onKeyDown);
  }

  /**
   * This method enables <label for="..."> to focus the select
   */
  async focus() {
    await this.updateComplete;
    this._input.focus();
  }
  async blur() {
    await this.updateComplete;
    this._input.blur();
  }
  /**
   * This method enables <label for="..."> to open the select
   */
  async click() {
    await this.updateComplete;
    this._input.click();
  }

  protected getFormElement(): HTMLElement {
    return this._input;
  }

  connectedCallback() {
    super.connectedCallback();
    void this.updateComplete.then(() => {
      if (this.isConnected) this._resizeObserver.observe(this._track);
    });
    if (!this.label) {
      console.warn(this.tagName + ' needs a `label`', this);
    }
  }

  disconnectedCallback() {
    this._resizeObserver.disconnect();
    super.disconnectedCallback();
  }

  firstUpdated() {
    this._calculateSliderPosition();
    this._updateSteps();
  }

  override willUpdate(
    changedProperties: Map<string | number | symbol, unknown>,
  ) {
    super.willUpdate(changedProperties);
    if (
      this.hasUpdated &&
      (changedProperties.has('max') ||
        changedProperties.has('min') ||
        changedProperties.has('step'))
    ) {
      this._updateSteps();
    }
  }

  updated(changedProperties: Map<string | number | symbol, unknown>) {
    super.updated(changedProperties);
    if (
      changedProperties.has('max') ||
      changedProperties.has('min') ||
      changedProperties.has('step')
    ) {
      this.value = this.value as string;
    }
  }

  private _updateSteps() {
    this._steps = GenerateStepArray(this.min, this.max, this.step);
    this._stepWidth = this._calculateStepWidth();
  }

  @state()
  private _stepWidth = 0;

  private _calculateStepWidth() {
    return (
      (this._track.getBoundingClientRect().width - TRACK_PADDING * 2) /
      (this._steps.length - 1)
    );
  }

  private readonly onWindowResize = () => {
    this._stepWidth = this._calculateStepWidth();
  };

  #onKeyDown(e: KeyboardEvent): void {
    if (e.key == 'Enter') {
      this.submit();
    }
  }

  @state()
  protected _steps: number[] = [];

  @state()
  protected _sliderPosition = '0%';

  private _calculateSliderPosition() {
    const ratio =
      (Number.parseFloat((super.value || '0') as string) - this.min) /
      (this.max - this.min);
    this._sliderPosition = `${Math.floor(ratio * 100000) / 1000}%`;
  }

  private _onInput(e: Event) {
    e.stopPropagation();
    this.value = this._input.value;
    this.dispatchEvent(new UUISliderEvent(UUISliderEvent.INPUT));
  }

  private _onChange(e: Event) {
    e.stopPropagation();
    this.pristine = false;
    this.dispatchEvent(new UUISliderEvent(UUISliderEvent.CHANGE));
  }

  renderTrackSteps() {
    // A template per step, even an empty one, leaves nodes in the DOM.
    if (this._stepWidth < STEP_MIN_WIDTH) return svg``;
    return svg`
  ${this._steps.map((_, index) => {
    const x = Math.round(TRACK_PADDING + this._stepWidth * index);
    return svg`<circle class="track-step" cx="${x}" cy="50%" r="4.5" />`;
  })}
`;
  }

  renderStepValues() {
    const values =
      !this.hideStepValues &&
      this._steps.length <= 21 &&
      this._stepWidth >= STEP_MIN_WIDTH
        ? this._steps
        : [this.min, this.max];

    return html`<div
      id="step-values"
      class=${this.hideStepValues ? 'hidden-values' : ''}
      aria-hidden="true">
      ${values.map(
        el =>
          html` <span
            ><span> ${el.toFixed(CountDecimalPlaces(this.step))} </span></span
          >`,
      )}
    </div>`;
  }

  render() {
    return html`
      <input
        id="input"
        type="range"
        min="${this.min}"
        max="${this.max}"
        .value="${this.value}"
        aria-label="${this.label}"
        autocomplete=${ifDefined(this.autocomplete as any)}
        step="${+this.step}"
        ?disabled=${this.disabled || this.readonly}
        ?readonly=${this.readonly}
        @input=${this._onInput}
        @change=${this._onChange} />
      <div id="track" aria-hidden="true">
        <svg height="100%" width="100%">
          <rect x="9" y="9" height="3" rx="2" />
          ${this.renderTrackSteps()}
        </svg>

        <div id="track-inner" aria-hidden="true">
          <div
            id="thumb"
            style=${styleMap({ 'inset-inline-start': this._sliderPosition })}>
            ${this.hideValueLabel
              ? null
              : html`<div id="thumb-label">${this.value}</div>`}
          </div>
        </div>
      </div>
      ${this.renderStepValues()}
    `;
  }

  static override readonly styles = [
    UUIHorizontalPulseKeyframes,
    nativeInputStyles,
    css`
      :host {
        display: inline-block;
        width: 100%;
        position: relative;
        min-height: 30px;
        user-select: none;
      }

      input {
        box-sizing: border-box;
        height: 18px;
      }

      #track {
        position: relative;
        height: 18px;
        width: 100%;
        display: flex;
      }

      #track svg {
        height: 21px;
        border-radius: 10px;
        background-color: var(--uui-color-surface);
      }
      #track svg rect {
        width: calc(100% - 18px);
        fill: var(--uui-color-border-standalone);
        transition: fill 120ms;
      }
      :host(:not([disabled]):not([readonly])) input:hover ~ #track svg rect {
        fill: var(--uui-color-border-emphasis);
      }

      input:focus-visible ~ #track #thumb {
        outline: calc(2px * var(--uui-show-focus-outline, 1)) solid
          var(--uui-color-focus);
      }

      .track-step {
        fill: var(--uui-color-border);
      }

      :host(:not([disabled]):not([readonly]))
        input:hover
        ~ #track
        svg
        .track-step {
        fill: var(--uui-color-border-emphasis);
      }

      #track-inner {
        position: absolute;
        left: ${TRACK_PADDING}px; /* Match TRACK_MARGIN */
        right: ${TRACK_PADDING}px; /* Match TRACK_MARGIN */
      }

      #thumb {
        position: absolute;
        display: flex;
        align-items: center;
        justify-content: center;
        top: 2px;
        bottom: 0;
        inset-inline-start: 0;
        height: 17px;
        width: 17px;
        margin-left: -8px;
        margin-right: -8px;
        border-radius: 50%;
        box-sizing: border-box;

        background-color: var(--uui-color-surface);
        border: 3px solid var(--uui-color-selected-standalone);
      }
      :host([disabled]) #thumb {
        background-color: var(--uui-color-disabled);
        border-color: var(--uui-color-disabled-standalone);
      }

      #thumb-label {
        position: absolute;
        box-sizing: border-box;
        font-weight: 700;
        bottom: 15px;
        left: 50%;
        width: 40px;
        margin-left: -20px;
        text-align: center;
        color: var(--uui-color-selected-standalone);
      }

      #step-values {
        margin: 0 ${TRACK_PADDING}px; /* Match TRACK_MARGIN */
        margin-top: 3px;
        display: flex;
        align-items: flex-end;
        box-sizing: border-box;
      }

      #step-values > span {
        flex-basis: 0;
        flex-grow: 1;
        color: var(--uui-color-text);
      }

      #step-values.hidden-values {
        visibility: hidden;
      }

      :host(:hover) #step-values.hidden-values,
      :host(:focus-within) #step-values.hidden-values {
        visibility: visible;
      }

      :host([disabled]) #step-values > span {
        color: var(--uui-color-disabled-contrast);
      }

      #step-values > span > span {
        transform: translateX(-50%);
        display: inline-block;
        text-align: center;
        font-size: var(--uui-type-small-size);
      }
      :host(:dir(rtl)) #step-values > span > span {
        transform: translateX(50%);
      }

      #step-values > span:last-child {
        width: 0;
        flex-grow: 0;
      }

      :host(:not([pristine]):invalid) #thumb {
        border-color: var(--uui-color-invalid-standalone);
      }

      // readonly
      :host([readonly]) #thumb {
        background-color: var(--uui-color-disabled);
        border-color: var(--uui-color-disabled-standalone);
      }
    `,
  ];
}
