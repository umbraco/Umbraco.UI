import { css, html, LitElement, svg } from 'lit';
import { UUIFormControlWithBasicsMixin } from '../../internal/mixins/index.js';
import { property, query, state } from 'lit/decorators.js';
import { UUIRangeSliderEvent } from './UUIRangeSliderEvent.js';
import { clamp } from '../../internal/utils/index.js';

const Z_INDEX = {
  TOP: 3,
  CENTER: 2,
  BACK: 1,
};

const THUMB_SIZE = 18;
const TRACK_HEIGHT = 3;
const TRACK_PADDING = 12;
const STEP_MIN_WIDTH = 24;

const CountDecimalPlaces = (num: number) => {
  const decimalIndex = num.toString().indexOf('.');
  return decimalIndex >= 0 ? num.toString().length - decimalIndex - 1 : 0;
};

// TODO: ability to focus on the range, to enable keyboard interaction to move the range.
// TODO: Ability to click outside a range, to move the range if the maxGap has been reached.
/**
 * @element uui-range-slider
 * @description - Range slider with two handles. Use uui-slider for a single handle.
 * @fires UUIRangeSliderEvent#input on input
 * @fires UUIRangeSliderEvent#change on change
 * @extends UUIFormControlMixin
 */
export class UUIRangeSliderElement extends UUIFormControlWithBasicsMixin(
  LitElement,
  '',
) {
  static readonly formAssociated = true;

  /**
   * Accessible name of the range slider, used as the aria-label of its two native range inputs with "low-end value" and "high-end value" appended. Not rendered visually.
   * @type {string}
   * @attr
   */
  @property({ type: String })
  label!: string;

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
   * Sets the minimum allowed value.
   * @type {number}
   * @attr min
   * @default 0
   */
  @property({ type: Number })
  get min() {
    return this._min;
  }
  set min(newVal) {
    this._min = newVal;
    this.#transferValueToInternalValues();
  }
  _min = 0;

  /**
   * Sets the maximum allowed value.
   * @type {number}
   * @attr max
   * @default 100
   */
  @property({ type: Number })
  get max() {
    return this._max;
  }
  set max(newVal) {
    this._max = newVal;
    this.#transferValueToInternalValues();
  }
  _max = 0;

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
   * Hides the labels showing the selected values.
   * @type {boolean}
   * @attr 'hide-value-label'
   * @default false
   */
  @property({ type: Boolean, reflect: true, attribute: 'hide-value-label' })
  hideValueLabel = false;

  /**
   * This reflects the behavior of a native input step attribute.
   * @type {number}
   * @attr
   * @default 1
   */
  @property({ type: Number })
  get step() {
    return this._step;
  }
  set step(newVal) {
    this._step = newVal;
    this.#transferValueToInternalValues();
  }
  _step = 1;

  /**
   * Minimum value gap between the the two picked values. Cannot be lower than the step value and cannot be higher than the maximum gap. Set to 0 if the minimum and maximum values can be the same
   * @type {number}
   * @attr min-gap
   * @default undefined
   */
  @property({ type: Number, attribute: 'min-gap' })
  get minGap() {
    return this._minGap;
  }
  set minGap(newVal) {
    this._minGap = newVal;
    this.#transferValueToInternalValues();
  }
  _minGap?: number;

  /**
   * Maximum value gap between the the two picked values. Cannot be lower than the minimum gap.
   * @type {number}
   * @attr max-gap
   * @default undefined
   */
  @property({ type: Number, attribute: 'max-gap' })
  get maxGap() {
    return this._maxGap;
  }
  set maxGap(newVal) {
    this._maxGap = newVal;
    this.#transferValueToInternalValues();
  }
  _maxGap?: number;

  /**
   * This is a value property of the uui-range-slider. Split the two values with comma, for example 10,50 sets the values to 10 and 50.
   * @type {string}
   * @attr
   * @default 0,0
   */
  @property({ type: String })
  get value() {
    return super.value;
  }
  set value(newVal) {
    super.value = newVal;
    this.#transferValueToInternalValues();
  }

  private _currentFocus?: HTMLInputElement;

  @state()
  private _movement = false;

  private startPoint = {
    mouse: 0,
    low: 0,
    high: 0,
  };

  @state()
  private _lowInputValue = 0;

  @state()
  private _highInputValue = 0;

  @state()
  private _trackWidth = 0;

  private _valueLabelsOverlap = false;

  #valueLabelWidths = [0, 0];

  private readonly _resizeObserver = new ResizeObserver(() => {
    this._trackWidth = this._outerTrack.offsetWidth;
    this.#valueLabelWidths = Array.from(
      this.renderRoot.querySelectorAll('.thumb-values > span > span'),
      label => label.getBoundingClientRect().width,
    );
    this.requestUpdate();
  });

  @state()
  _lowValuePercentStart = 0;
  @state()
  _highValuePercentEnd = 100;

  protected setValueLow(low: number) {
    // Clamp value to ensure it fits within its restrictions
    const clampMin = this.maxGap
      ? Math.max(this._highInputValue - this.maxGap, this.min)
      : this.min;
    const clampMax =
      this.minGap !== undefined
        ? this._highInputValue - this.minGap
        : this._highInputValue - this.step;
    low = clamp(low, clampMin, clampMax);
    this.setValue(low, this._highInputValue);
  }

  protected setValueHigh(high: number) {
    // Clamp value to ensure it fits within its restrictions
    const clampMin =
      this.minGap !== undefined
        ? this._lowInputValue + this.minGap
        : this._lowInputValue + this.step;
    const clampMax = this.maxGap
      ? Math.min(this.maxGap + this._lowInputValue, this.max)
      : this.max;
    high = clamp(high, clampMin, clampMax);
    this.setValue(this._lowInputValue, high);
  }

  protected setValue(low: number, high: number, lockValueRange?: boolean) {
    if (lockValueRange) {
      // Get the length of the range
      const length = this.startPoint.high - this.startPoint.low;

      // Clamp values to make sure it keeps its length:
      low = clamp(low, this.min, this.max - length);
      high = clamp(high, this.min + length, this.max);
    }

    // Overwrite input value, to enforce the calculated value and avoid the native slider moving to a invalid position:
    this._inputLow.value = low.toString();
    this._inputHigh.value = high.toString();

    this.value = `${low},${high}`;
  }

  #transferValueToInternalValues() {
    const valueSplit = (this.value as string).split(',');
    let low = Number(valueSplit[0]) || 0;
    let high = Number(valueSplit[1]) || 0;

    // First secure that the high value are within range (low does not need as its being handled below)
    high = clamp(high, this._min, this._max);

    // Make sure it matches the steps:
    low = this._min + Math.round((low - this._min) / this._step) * this._step;
    high = this._min + Math.round((high - this._min) / this._step) * this._step;

    // Fit with gaps:
    this._lowInputValue = clamp(
      low,
      this._min,
      this._minGap !== undefined ? high - this._minGap : high - this._step,
    );
    this._highInputValue = clamp(
      high,
      this._minGap !== undefined
        ? this._lowInputValue + this._minGap
        : this._lowInputValue + this._step,
      Math.min(this._maxGap ? low + this._maxGap : this._max, this._max),
    );

    this._updateInnerColor();
    this.requestUpdate();
  }

  protected getFormElement(): HTMLInputElement {
    return this._currentFocus ?? this._inputLow;
  }

  async focus() {
    await this.updateComplete;
    this.getFormElement().focus();
  }
  async blur() {
    await this.updateComplete;
    this.getFormElement().blur();
  }

  /** Elements */

  @query('#range-slider')
  private readonly _outerTrack!: HTMLElement;

  @query('#inputLow')
  private readonly _inputLow!: HTMLInputElement;

  @query('#inputHigh')
  private readonly _inputHigh!: HTMLInputElement;

  @query('.color')
  private readonly _innerColor!: HTMLElement;

  @query('#inner-color-thumb')
  private readonly _innerColorThumb!: HTMLElement;

  /** Constructor and Validator */

  constructor() {
    super();
    // Keyboard
    this.addEventListener('keydown', this.#onKeyDown);
    // Mouse
    this.addEventListener('mousedown', this._onMouseDown);
    // Touch
    this.addEventListener('touchstart', this._onTouchStart);
  }

  connectedCallback(): void {
    super.connectedCallback();
    if (!this.value) {
      // Lack value. Defaulting to the min and max attributes
      this.value = `${this._min},${this._max}`;
    }
    void this.updateComplete.then(() => {
      if (!this.isConnected) return;
      this._resizeObserver.observe(this._outerTrack);
      this.renderRoot
        .querySelectorAll('.thumb-values > span > span')
        .forEach(label => this._resizeObserver.observe(label));
    });
  }

  disconnectedCallback(): void {
    this._resizeObserver.disconnect();
    super.disconnectedCallback();
  }

  override willUpdate(
    changedProperties: Map<string | number | symbol, unknown>,
  ) {
    super.willUpdate(changedProperties);
    this._valueLabelsOverlap = this.#valueLabelsOverlap();
  }

  // Derived from the thumb positions and the label widths measured by the resize observer, so moving a thumb doesn't need a layout read.
  #valueLabelsOverlap() {
    const [lowLabelWidth = 0, highLabelWidth = 0] = this.#valueLabelWidths;
    const innerTrackWidth = this._trackWidth - TRACK_PADDING * 2;
    const thumbDistance =
      (innerTrackWidth *
        (100 - this._lowValuePercentStart - this._highValuePercentEnd)) /
      100;
    return thumbDistance < (lowLabelWidth + highLabelWidth) / 2 + 8;
  }

  firstUpdated() {
    this._trackWidth = this._outerTrack.offsetWidth;
    this._runPropertiesChecks();
  }

  private _runPropertiesChecks() {
    // Note: We are checking if the attributes set makes any sense.

    const regex = new RegExp(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/); // regex: Number Comma Number (optional: decimals and negatives)
    if (!regex.test(this.value as string))
      console.error(`Range slider (Value error occurred): Bad input`);

    if (this._highInputValue === this._lowInputValue && this._minGap !== 0) {
      console.error(
        `Range slider (Value error occurred): Low-end and high-end value should never be equal when min gap is undefined or greater than zero. Use <uui-slider></uui-slider> instead.`,
      );
    }

    if (this._lowInputValue > this._highInputValue) {
      console.error(
        `Range slider (Value error occurred): Low-end value should never be higher than high-end value.`,
      );
    }

    if (this._highInputValue > this._max || this._highInputValue < this._min) {
      this.setValueHigh(this._max);
      console.warn(
        `Conflict with the high-end value and max value. High-end value has been converted to the max value (${this._max})`,
      );
    }

    if (this._lowInputValue < this._min || this._lowInputValue > this._max) {
      this.setValueLow(this._min);
      console.warn(
        `Conflict with the low-end value and min value. Low-end value has been converted to the min value (${this._min})`,
      );
    }

    // Step vs value logic
    if (this._step <= 0) {
      this._step = 1;
      console.warn(
        `Property step needs a value higher than 0. Converted the step value to 1 (default)`,
      );
    }

    if (((this._max - this._min) / this._step) % 1 !== 0) {
      console.error(
        `Conflict with step value and the min and max values. May experience bad side effects`,
      );
    }

    this._runGapChecks();
  }

  private _runGapChecks() {
    if (this._minGap && this._minGap < this._step) {
      this._minGap = undefined;
      console.warn(
        `Conflict with min-gap and step value. The min-gap needs to be higher than the step value. Removed the min-gap property.`,
      );
    }

    if (this._minGap && this._maxGap && this._minGap > this._maxGap) {
      this._minGap = undefined;
      this._maxGap = undefined;
      console.warn(
        `Conflict with min-gap and max-gap. Removed the min-gap and max-gap properties.`,
      );
    }

    if (this._minGap && this._max - this._min < this._minGap) {
      this._minGap = undefined;
      console.warn(
        `Conflict with the min-gap and the total range. Removed the min-gap.`,
      );
    }

    if (
      this._maxGap &&
      this._highInputValue - this._lowInputValue > this._maxGap
    ) {
      this.setValueHigh(this._lowInputValue + this._maxGap);
      console.warn(
        `Conflict with value and max-gap. High-end value has been converted to the highest possible value based on the low-end value and the max gap value (${this._highInputValue})`,
      );
    }

    if (
      this._minGap &&
      this._highInputValue - this._lowInputValue < this._minGap
    ) {
      const minGap = this._minGap;
      if (this._highInputValue - minGap < this._min) {
        this.setValueHigh(this._lowInputValue + minGap);
        console.warn(
          `Conflict with value and min gap. High-end value has been converted to the lowest possible value based on the low-end value and the min gap value (${this._highInputValue}).`,
        );
      } else {
        this.setValueLow(this._highInputValue - minGap);
        console.warn(
          `Conflict with value and min gap. Low-end value has been converted to the highest possible value based on the high-end value and the min gap value (${this._lowInputValue}).`,
        );
      }
    }
  }

  private _updateInnerColor() {
    const scopeLength = this._max - this._min;
    const scopedLow = this._lowInputValue - this._min;
    const scopedHigh = this._highInputValue - this._min;

    const leftPercent = (scopedLow / scopeLength) * 100;
    const rightPercent = 100 - (scopedHigh / scopeLength) * 100;

    this._lowValuePercentStart = clamp(leftPercent, 0, 100);
    this._highValuePercentEnd = clamp(rightPercent, 0, 100);
  }

  #isRtl() {
    return getComputedStyle(this).direction === 'rtl';
  }

  private _getClickedValue(pageX: number) {
    const { left, right } = this._outerTrack.getBoundingClientRect();
    const mouseXPosition =
      (this.#isRtl() ? right - pageX : pageX - left) - TRACK_PADDING;
    const clickPercent =
      mouseXPosition / (this._trackWidth - TRACK_PADDING * 2);

    const clickedValue = clickPercent * (this._max - this._min) + this._min;
    return Math.round(clickedValue / this._step) * this._step;
  }

  /** Events */

  readonly #onKeyDown = (e: KeyboardEvent) => {
    if (e.key == 'Enter') {
      this.submit();
    }
  };

  /** Touch Event */
  private readonly _onTouchStart = (e: TouchEvent) => {
    if (this.disabled) return;

    const target = e.composedPath()[0];
    if (target === this._outerTrack) return;
    //Clicked on the inner track.

    if (target === this._innerColor || target === this._innerColorThumb) {
      // If we clicked in the colored area

      window.addEventListener('touchend', this._onTouchEnd);
      window.addEventListener('touchcancel', this._onTouchEnd);
      window.addEventListener('touchmove', this._onTouchMove);

      this._movement = true;
      this._saveStartPoints(e.touches[0].pageX);
    } else {
      // Else move just 1 thumb
      const value = this._getClickedValue(e.touches[0].pageX);
      const diffLow = Math.abs(this._lowInputValue - value);
      const diffHigh = Math.abs(this._highInputValue - value);
      if (diffLow < diffHigh) {
        this.setValueLow(value);
      } else {
        this.setValueHigh(value);
      }
    }
  };

  private readonly _onTouchMove = (e: TouchEvent) => {
    this._dragBothValuesByMousePos(e.touches[0].pageX);
  };

  private readonly _onTouchEnd = () => {
    this._movement = false;
    this.onChanged();
    window.removeEventListener('touchend', this._onTouchEnd);
    window.removeEventListener('touchcancel', this._onTouchEnd);
    window.removeEventListener('touchmove', this._onTouchMove);
  };

  /** Mouse Event */
  private readonly _onMouseDown = (e: MouseEvent) => {
    if (this.disabled) return;
    if (this.readonly) return;

    const target = e.composedPath()[0];
    if (target === this._outerTrack) return;
    //Clicked on the inner track.

    if (target === this._innerColor || target === this._innerColorThumb) {
      // If we clicked in the colored area
      window.addEventListener('mouseup', this._onMouseUp);
      window.addEventListener('mousemove', this._onMouseMove);

      this._movement = true;
      this._saveStartPoints(e.pageX);
    } else {
      // Else move just 1 thumb
      const value = this._getClickedValue(e.pageX);
      const diffLow = Math.abs(this._lowInputValue - value);
      const diffHigh = Math.abs(this._highInputValue - value);
      if (diffLow < diffHigh) {
        this.setValueLow(value);
      } else {
        this.setValueHigh(value);
      }
    }
  };

  private readonly _onMouseMove = (e: MouseEvent) => {
    e.preventDefault();
    this._dragBothValuesByMousePos(e.pageX);
  };

  private readonly _onMouseUp = () => {
    this._movement = false;
    this.onChanged();
    window.removeEventListener('mouseup', this._onMouseUp);
    window.removeEventListener('mousemove', this._onMouseMove);
  };

  /** Drag both thumbs logics */
  private _saveStartPoints(pageX: number) {
    this.startPoint = {
      mouse: pageX,
      low: this._lowInputValue,
      high: this._highInputValue,
    };
  }

  private _dragBothValuesByMousePos(pageX: number) {
    const trackWidth = this._outerTrack.offsetWidth;

    const drag = (pageX - this.startPoint.mouse) * (this.#isRtl() ? -1 : 1);
    const trackDiff = this._max - this._min;

    const dragPercent = drag / (trackWidth + TRACK_PADDING * 2);
    const dragValue =
      Math.round((dragPercent * trackDiff) / this._step) * this._step;

    const newValueLow = this.startPoint.low + dragValue;
    const newValueHigh = this.startPoint.high + dragValue;

    this.setValue(newValueLow, newValueHigh, true);
    this.dispatchEvent(new UUIRangeSliderEvent(UUIRangeSliderEvent.INPUT));
  }

  /** Input Events */
  private _onLowInput(e: Event) {
    if (this.disabled) e.preventDefault();
    if (this.readonly) e.preventDefault();

    this._currentFocus = this._inputLow;
    const newValue = Number((e.target as HTMLInputElement).value);

    this.setValueLow(newValue);
    this.dispatchEvent(new UUIRangeSliderEvent(UUIRangeSliderEvent.INPUT));
  }

  private _onHighInput(e: Event) {
    if (this.disabled) e.preventDefault();
    if (this.readonly) e.preventDefault();

    this._currentFocus = this._inputHigh;
    const newValue = Number((e.target as HTMLInputElement).value);

    this.setValueHigh(newValue);
    this.dispatchEvent(new UUIRangeSliderEvent(UUIRangeSliderEvent.INPUT));
  }

  /** Change Events */
  private _onLowChange() {
    this.setValueLow(Number(this._inputLow.value));
    this.onChanged();
  }

  private _onHighChange() {
    this.setValueHigh(Number(this._inputHigh.value));
    this.onChanged();
  }

  protected onChanged() {
    this.pristine = false;
    this.dispatchEvent(new UUIRangeSliderEvent(UUIRangeSliderEvent.CHANGE));
  }

  /** Render */

  render() {
    return html`
      <div
        id="range-slider"
        class=${this.hideStepValues ? 'hidden-values' : ''}>
        ${this._renderNativeInputs()}
        <div id="inner-track">
          <div
            id="inner-color-thumb"
            class="${this._movement ? 'active' : ''}"
            style="inset-inline-start: ${this
              ._lowValuePercentStart}%; inset-inline-end: ${this
              ._highValuePercentEnd}%">
            ${this._renderThumbValues()}
            <div class="${this._movement ? 'color active' : 'color'}"></div>
          </div>
          ${this._renderSteps()}
        </div>
      </div>
    `;
  }

  private _renderThumbValues() {
    return html`<div
      class="thumb-values ${this._valueLabelsOverlap ? 'overlapping' : ''}"
      aria-hidden="true">
      <span
        ><span
          >${this._lowInputValue.toFixed(CountDecimalPlaces(this._step))}</span
        ></span
      >
      <span
        ><span
          >${this._highInputValue.toFixed(CountDecimalPlaces(this._step))}</span
        ></span
      >
      <div class="combined-value">
        ${this._lowInputValue.toFixed(CountDecimalPlaces(this._step))} -
        ${this._highInputValue.toFixed(CountDecimalPlaces(this._step))}
      </div>
    </div>`;
  }

  private _renderSteps() {
    const stepAmount = (this._max - this._min) / this._step;
    const stepWidth = (this._trackWidth - TRACK_PADDING * 2) / stepAmount;

    const showSteps = stepWidth >= STEP_MIN_WIDTH && stepAmount % 1 === 0;

    let index = 0;
    const stepPositions = showSteps
      ? new Array(stepAmount + 1)
          .fill(stepWidth)
          .map(stepWidth => stepWidth * index++)
      : [];

    return html`<div class="step-wrapper">
      <svg height="100%" width="100%">
        <rect x="9" y="9" height="${TRACK_HEIGHT}" rx="2" />
        ${this._renderStepCircles(stepPositions)}
      </svg>
      ${this._renderStepValues(stepAmount, showSteps)}
    </div>`;
  }

  private _renderStepValues(stepAmount: number, showSteps: boolean) {
    let index = 0;
    const stepValues =
      !this.hideStepValues && showSteps && stepAmount <= 20
        ? new Array(stepAmount + 1)
            .fill(this._step)
            .map(step => this._min + step * index++)
        : [this._min, this._max];

    return html`<div class="step-values" aria-hidden="true">
      ${stepValues.map(
        value =>
          html`<span
            ><span>${value.toFixed(CountDecimalPlaces(this._step))}</span></span
          >`,
      )}
    </div>`;
  }

  private _renderStepCircles(stepPositionArray: Array<number>) {
    const trackValue = this._trackWidth / (this._max - this._min);

    return svg`${stepPositionArray.map(position => {
      const cx = position + TRACK_PADDING;
      const colorStart = this._lowInputValue - this._min;
      const colorEnd = this._highInputValue - this._min;

      if (cx / trackValue >= colorStart && cx / trackValue <= colorEnd) {
        return svg`<circle class="track-step filled" cx="${cx}" cy="${TRACK_HEIGHT * 2}" r="4.5" />`;
      } else {
        return svg`<circle class="track-step regular" cx="${cx}" cy="${TRACK_HEIGHT * 2}" r="4.5" />`;
      }
    })}`;
  }

  private _renderNativeInputs() {
    return html` <div class="native-wrapper">
      <input
        id="inputLow"
        class="${this._movement ? 'focus' : ''}"
        type="range"
        min=${this._min}
        max=${this._max}
        step=${this._step}
        .value=${this._lowInputValue.toString()}
        aria-label="${this.label} low-end value"
        ?disabled="${this.disabled || this.readonly}"
        @input=${this._onLowInput}
        @change=${this._onLowChange} />
      <input
        id="inputHigh"
        class="${this._movement ? 'focus' : ''}"
        type="range"
        min="${this._min}"
        max="${this._max}"
        step="${this._step}"
        .value=${this._highInputValue.toString()}
        aria-label="${this.label} high-end value"
        ?disabled="${this.disabled || this.readonly}"
        @input=${this._onHighInput}
        @change=${this._onHighChange} />
    </div>`;
  }

  /** Style */
  static override readonly styles = [
    css`
      :host {
        --color-interactive: var(--uui-color-selected-standalone);
        --color-hover: var(--uui-color-selected-standalone);
        --color-focus: var(--uui-color-focus);
        min-height: 30px;
      }

      :host([error]) {
        --color-interactive: var(--uui-color-invalid-standalone);
        --color-hover: var(--uui-color-invalid-standalone);
      }

      #range-slider {
        min-height: 30px;
        box-sizing: border-box;
        position: relative;
        display: flex;
        align-items: center;
      }

      /** Track */

      #inner-track {
        user-select: none;
        background-color: var(--uui-color-border-standalone);
        position: absolute;
        height: ${TRACK_HEIGHT}px;
        left: ${TRACK_PADDING}px; /* Match TRACK_MARGIN */
        right: ${TRACK_PADDING}px; /* Match TRACK_MARGIN */
      }

      :host(:not([disabled]):not([readonly]):hover) #inner-track,
      :host(:not([disabled]):not([readonly]):active) #inner-track {
        background-color: var(--uui-color-border-emphasis);
      }

      #inner-color-thumb {
        margin: -9px 0 0;
        position: absolute;
        display: flex;
        flex-direction: column;
        justify-content: center;
        height: ${THUMB_SIZE}px;
        cursor: grab;
        user-select: none;
        z-index: ${Z_INDEX.CENTER};
      }

      :host([disabled]) #inner-color-thumb,
      :host([readonly]) #inner-color-thumb {
        cursor: default;
      }

      /** Colored part of track */

      :host([disabled]) #range-slider #inner-color-thumb .color {
        background-color: var(--uui-palette-mine-grey) !important;
      }

      #inner-color-thumb:focus .color {
        background-color: var(--color-focus);
      }

      #inner-color-thumb:hover .color,
      #inner-color-thumb .color.active {
        background-color: var(--color-hover);
      }

      :host(:not([readonly])) #inner-color-thumb:hover .color {
        height: ${TRACK_HEIGHT + 2}px;
        background-color: var(--color-hover);
        transform: translateY(-1px);
      }

      .color {
        user-select: none;
        position: absolute;
        inset-inline: 0;
        height: ${TRACK_HEIGHT}px;
        top: 50%;
        transform: translateY(0);
        background-color: var(--color-interactive);
        transition:
          height 60ms,
          transform 60ms,
          background-color 120ms;
      }

      :host([error]) .color {
        background-color: var(--uui-color-invalid-standalone);
      }
      :host([error]:not([disabled]):not([readonly]))
        #inner-color-thumb:hover
        ~ .color,
      :host([error]:not([disabled]):not([readonly]))
        #inner-color-thumb:focus
        ~ .color {
        background-color: var(--uui-color-invalid-emphasis);
      }

      /** Steps */
      .step-wrapper {
        margin: 0 ${-1 * TRACK_PADDING}px;
        height: 10.5px;
        position: absolute;
        left: 0;
        right: 0;
        top: ${TRACK_HEIGHT / 2 - TRACK_HEIGHT * 2}px;
      }

      .step-wrapper svg {
        display: block;
      }
      :host(:dir(rtl)) .step-wrapper svg {
        transform: scaleX(-1);
      }

      /** Step circles */
      .track-step {
        fill: var(--uui-color-border);
      }

      :host(:not([disabled]):not([readonly]):hover)
        #inner-track
        .track-step.regular,
      :host(:not([disabled]):not([readonly]):active)
        #inner-track
        .track-step.regular {
        fill: var(--uui-color-border-emphasis);
      }

      :host .track-step.filled {
        fill: var(--color-interactive);
      }

      :host([error]) .track-step.filled {
        fill: var(--uui-color-invalid-emphasis);
      }

      :host #inner-color-thumb.active ~ .step-wrapper .track-step.filled,
      :host(:not([disabled]):not([readonly]))
        #inner-color-thumb:hover
        ~ .step-wrapper
        .track-step.filled {
        fill: var(--color-hover);
      }

      :host(:not([disabled]):not([readonly])):has(#inner-color-thumb:hover)
        input::-moz-range-thumb {
        border-color: var(--color-hover);
        border-width: 4px;
      }
      :host(:not([disabled]):not([readonly])):has(#inner-color-thumb:hover)
        input::-webkit-slider-thumb {
        border-color: var(--color-hover);
        border-width: 4px;
      }

      :host([disabled]) #range-slider .track-step.filled {
        fill: var(--uui-palette-mine-grey) !important;
      }

      /** Step values */

      .step-values {
        box-sizing: border-box;
        margin: 0 ${TRACK_PADDING}px; /* Match TRACK_MARGIN */
        margin-top: 6px;
        display: flex;
        justify-content: space-between;
        font-size: var(--uui-type-small-size);
      }

      .step-values > span {
        position: relative;
        color: var(--uui-color-text);
      }

      #range-slider.hidden-values .step-values {
        visibility: hidden;
      }

      :host(:hover) #range-slider.hidden-values .step-values,
      :host(:focus-within) #range-slider.hidden-values .step-values {
        visibility: visible;
      }

      :host([disabled]) .step-values > span {
        color: var(--uui-color-disabled-contrast);
      }

      .step-values > span > span {
        position: absolute;
        transform: translateX(-50%);
      }
      :host(:dir(rtl)) .step-values > span > span {
        transform: translateX(50%);
      }

      /** Input */

      .native-wrapper {
        position: relative;
        width: 100%;
        inset-inline: 0px;
        margin: -22px 0 0;
        margin-inline: 1px 5px;
      }

      input {
        -webkit-appearance: none;
        -moz-appearance: none;
        appearance: none;
        pointer-events: none;
        position: absolute;
        cursor: pointer;
        background-color: transparent;
        inset-inline: 0;
        width: 100%;
        border-radius: 20px;
      }

      input:focus-within {
        outline: none;
      }

      /** Thumb values */
      .thumb-values {
        box-sizing: border-box;
        display: flex;
        justify-content: space-between;
        color: var(--color-interactive);
        font-weight: bold;
      }

      :host([hide-value-label]) .thumb-values {
        display: none;
      }

      .thumb-values > span {
        width: 0;
      }

      .thumb-values > span > span {
        bottom: 15px;
        position: absolute;
        transform: translateX(-50%);
      }
      :host(:dir(rtl)) .thumb-values > span > span {
        transform: translateX(50%);
      }

      .combined-value {
        display: none;
        position: absolute;
        bottom: 15px;
        left: 50%;
        width: max-content;
        transform: translateX(-50%);
      }

      .thumb-values.overlapping > span {
        visibility: hidden;
      }

      .thumb-values.overlapping .combined-value {
        display: block;
      }

      :host([disabled]) .thumb-values {
        color: var(--uui-palette-mine-grey);
      }

      /** Native thumbs */
      /** Chrome */
      input::-webkit-slider-thumb {
        -webkit-appearance: none;
        pointer-events: all;
        cursor: grab;
        position: relative;
        z-index: ${Z_INDEX.TOP};
        width: ${THUMB_SIZE}px;
        height: ${THUMB_SIZE}px;
        border-radius: 24px;
        overflow: visible;
        border: 3px solid var(--color-interactive);
        background-color: var(--uui-color-surface);
        transition:
          border-color 120ms,
          border-width 120ms;
      }

      :host([disabled]) input::-webkit-slider-thumb,
      :host([readonly]) input::-webkit-slider-thumb {
        cursor: default;
      }

      input:focus-within::-webkit-slider-thumb,
      input.focus::-webkit-slider-thumb {
        border-color: var(--color-focus);
        outline: calc(2px * var(--uui-show-focus-outline, 1)) solid
          var(--uui-color-focus);
        outline-offset: 1px;
      }
      :host(:not([disabled]):not([readonly]))
        input::-webkit-slider-thumb:hover {
        border-color: var(--color-hover);
        border-width: 4px;
      }

      :host([disabled]) #range-slider input::-webkit-slider-thumb {
        border-color: var(--uui-palette-mine-grey);
      }

      /** Mozilla */

      input::-moz-range-thumb {
        -moz-appearance: none;
        pointer-events: all;
        cursor: grab;
        position: relative;
        z-index: ${Z_INDEX.TOP};
        width: ${THUMB_SIZE}px;
        height: ${THUMB_SIZE}px;
        border-radius: 24px;
        overflow: visible;
        border: 3px solid var(--color-interactive);
        background-color: var(--uui-color-surface);
        transition:
          border-color 120ms,
          border-width 120ms;
      }
      :host([disabled]) input::-moz-range-thumb,
      :host([readonly]) input::-moz-range-thumb {
        cursor: default;
      }

      input:focus-within::-moz-range-thumb,
      input.focus::-moz-range-thumb {
        border-color: var(--color-focus);
        outline: calc(2px * var(--uui-show-focus-outline, 1)) solid
          var(--uui-color-focus);
        outline-offset: 1px;
      }
      :host(:not([disabled]):not([readonly])) input::-moz-range-thumb:hover {
        border-color: var(--color-hover);
        border-width: 4px;
      }

      :host([disabled]) #range-slider input::-moz-range-thumb {
        border-color: var(--uui-palette-mine-grey);
      }
    `,
  ];
}
