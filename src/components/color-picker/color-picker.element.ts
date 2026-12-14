import { LitElement, html, css, nothing } from 'lit';
import { property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { live } from 'lit/directives/live.js';

import {
  parseColor,
  hslaToRgb,
  hslaToHsv,
  hslaToHex,
  type HslaColor,
} from '../../internal/utils/index.js';

import { styleMap } from 'lit/directives/style-map.js';

import type { UUIColorAreaEvent } from '../color-area/color-area.js';

import type { UUIColorSliderEvent } from '../color-slider/color-slider.js';

import type {
  UUIColorSwatchesElement,
  UUIColorSwatchesEvent,
} from '../color-swatches/color-swatches.js';

import type { UUIInputElement } from '../input/input.js';
import { UUIColorPickerChangeEvent } from './UUIColorPickerEvent.js';
import { LabelMixin } from '../../internal/mixins/index.js';

import '../color-area/color-area.js';
import '../color-slider/color-slider.js';
import '../input/input.js';
import '../button-group/button-group.js';
import '../button/button.js';
import '../icon-registry-essential/icon-registry-essential.js';
import '../icon/icon.js';
import '../color-swatches/color-swatches.js';
import '../color-swatch/color-swatch.js';
import '../popover-container/popover-container.js';

const hasEyeDropper = 'EyeDropper' in window;

type EyeDropperConstructor = new () => EyeDropperInterface;

interface EyeDropperInterface {
  open: () => Promise<{ sRGBHex: string }>;
}

export type UUIColorPickerFormat = 'hex' | 'rgb' | 'hsl' | 'hsv';
export type UUIColorPickerFormatWithAlpha =
  | UUIColorPickerFormat
  | 'hexa'
  | 'rgba'
  | 'hsla'
  | 'hsva';

declare const EyeDropper: EyeDropperConstructor;

type UUIColorPickerSize = 'small' | 'medium' | 'large';

/**
 * @element uui-color-picker
 * @property {string} label - accessible name of the button that opens the color picker, used as its aria-label (falls back to "Open Color picker"). Not rendered visually, and not used when `inline` is set.
 * @cssprop --uui-color-picker-width - The width of the color picker
 * @description
 * @fires {UUIColorPickerChangeEvent} change - Fired when the color changes
 */
export class UUIColorPickerElement extends LabelMixin('label', LitElement) {
  @query('[part="input"]') private readonly _input!: UUIInputElement;
  @query('.color-picker__preview')
  private readonly _previewButton!: HTMLButtonElement;
  @query('#swatches') private readonly _swatches!: UUIColorSwatchesElement;
  @query('#color-picker-popover') private readonly _popover!: HTMLElement;
  @query('[part="trigger"]') private readonly _trigger!: HTMLButtonElement;

  private _value: string = '';
  private _valueOnOpen = '';
  private _formatOnOpen: UUIColorPickerFormat = 'hex';

  @state() private inputValue = '';
  @state() private hue = 0;
  @state() private saturation = 0;
  @state() private lightness = 0;
  @state() private alpha = 100;
  @state() private _color: HslaColor = { h: 0, s: 0, l: 0, a: 1 };

  /**
   * The current color.
   * @attr
   * @type {string}
   * @default ''
   **/
  @property()
  set value(value: string) {
    if (this.value !== value) {
      if (!this.setColor(value)) return;
    }
    this._value = value;
  }
  get value(): string {
    return this._value;
  }

  /**
   * The format to use for the display value. If opacity is enabled, these will translate to HEXA, RGBA, HSLA, and HSVA
   * respectively. The color picker will always accept user input in any format (including CSS color names) and convert
   * it to the desired format.
   * @attr
   * @type {UUIColorPickerFormat}
   * @default 'hex'
   */
  @property() format: UUIColorPickerFormat = 'hex';

  /**
   * The input's name attribute.
   * @attr
   * @type {string}
   * @default ''
   **/
  @property() name = '';

  /**
   * Determines the size of the color picker's trigger. This has no effect on inline color pickers.
   * @attr
   * @type {UUIColorPickerSize}
   * @default 'medium'
   **/
  @property() size: UUIColorPickerSize = 'medium';

  /**
   * Removes the format toggle.
   * @attr
   * @type {boolean}
   * @default false
   **/
  @property({ attribute: 'no-format-toggle', type: Boolean }) noFormatToggle =
    false;

  /**
   * Renders the color picker inline rather than inside a dropdown.
   * @attr
   * @type {boolean}
   * @default false
   **/
  @property({ type: Boolean, reflect: true }) inline = false;

  /**
   * Sets the color picker to disabled.
   * @attr
   * @type {boolean}
   * @default false
   **/
  @property({ type: Boolean, reflect: true }) disabled = false;

  /**
   * Whether to show the opacity slider.
   * @attr
   * @type {boolean}
   * @default false
   **/
  @property({ type: Boolean }) opacity = false;

  /**
   * Sets the color picker to readonly mode.
   * @type {boolean}
   * @attr
   * @default false
   */
  @property({ type: Boolean, reflect: true }) readonly = false;

  /**
   * By default, the value will be set in lowercase. Set this to true to set it in uppercase instead.
   * @attr
   * @type {boolean}
   * @default false
   **/
  @property({ type: Boolean }) uppercase = false;

  /**
   * An array of predefined color swatches to display. Can include any format the color picker can parse, including
   * HEX(A), RGB(A), HSL(A), HSV(A), and CSS color names.
   */
  @property({ attribute: false }) swatches: string[] = [
    '#d0021b',
    '#f5a623',
    '#f8e71c',
    '#8b572a',
    '#7ed321',
    '#417505',
    '#bd10e0',
    '#9013fe',
    '#4a90e2',
    '#50e3c2',
    '#b8e986',
    '#000',
    '#444',
    '#888',
    '#ccc',
    '#fff',
  ];

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('keydown', this._onEscapeKeyDown, true);
  }

  private readonly _onPopoverToggle = (event: ToggleEvent) => {
    if (event.newState === 'open') {
      this._valueOnOpen = this.value;
      this._formatOnOpen = this.format;
      // Window capture: focus may be outside the popover, and the input stops keydown propagation.
      window.addEventListener('keydown', this._onEscapeKeyDown, true);
    } else {
      window.removeEventListener('keydown', this._onEscapeKeyDown, true);
    }
  };

  private readonly _onEscapeKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    this.format = this._formatOnOpen;
    this.setColor(this._valueOnOpen);
    // Reset uncommitted text, so the input's change on blur doesn't apply it.
    this._input.value = this.inputValue;
    setTimeout(() => this._returnFocusToTrigger());
  };

  private _closeOnEnter(event: KeyboardEvent) {
    if (this.inline || event.key !== 'Enter') return;
    // Deferred: closing during keydown returns focus to the trigger, which then gets this Enter and reopens.
    setTimeout(() => {
      this._popover?.hidePopover();
      this._returnFocusToTrigger();
    });
  }

  // Chromium skips the native focus return for a popover in a shadow root, and WebKit has nothing to return to after a click.
  private _returnFocusToTrigger() {
    if (this._popover.matches(':popover-open')) return;
    const focused = this.shadowRoot!.activeElement;
    // Focus lingers on the hidden control until the browser moves it to body.
    if (
      document.activeElement === document.body ||
      this._popover.contains(focused)
    ) {
      this._trigger?.focus();
    }
  }

  private _onPopoverFocusOut(event: FocusEvent) {
    const next = event.relatedTarget as Node | null;
    // No relatedTarget means a window blur or a click on nothing focusable: stay open.
    if (next && !this._popover.contains(next)) this._popover.hidePopover();
  }

  /** Returns the current value as a string in the specified format. */
  getFormattedValue(format: UUIColorPickerFormat) {
    const formatToUse = this.opacity ? `${format}a` : format;
    const { h, s, l, a } = this._color;
    const hexa = hslaToHex(h, s, l, a * 100);
    const hex = hexa.length > 7 ? hexa.substring(0, hexa.length - 2) : hexa;
    const { r, g, b } = hslaToRgb(h, s, l);
    const { s: sv, v } = hslaToHsv(h, s, l);

    switch (formatToUse) {
      case 'hex':
        return this.setLetterCase(hex);
      case 'hexa':
        return this.setLetterCase(hexa);
      case 'rgb':
      case 'rgba':
        return this.setLetterCase(`rgb(${r} ${g} ${b} / ${a})`);
      case 'hsl':
      case 'hsla':
        return this.setLetterCase(
          `hsl(${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}% / ${a})`,
        );
      case 'hsv':
        return this.setLetterCase(`hsv(${Math.round(h)}, ${sv}%, ${v}%)`);
      case 'hsva':
        return this.setLetterCase(
          `hsva(${Math.round(h)}, ${sv}%, ${v}%, ${a})`,
        );
      default:
        return '';
    }
  }

  handleFormatToggle() {
    const formats = ['hex', 'rgb', 'hsl', 'hsv'];
    const nextIndex = (formats.indexOf(this.format) + 1) % formats.length;
    this.format = formats[nextIndex] as 'hex' | 'rgb' | 'hsl' | 'hsv';
    this._syncValues();
  }

  handleAlphaChange(event: UUIColorSliderEvent) {
    event.stopPropagation();
    this._swatches?.resetSelection();

    const element = event.target;

    const newColor: HslaColor = {
      h: this.hue,
      s: this.saturation,
      l: this.lightness,
      a: Math.round(element.value) / 100,
    };
    this.setColor(newColor);
  }

  handleHueChange(event: UUIColorSliderEvent) {
    event.stopPropagation();
    this._swatches?.resetSelection();
    const element = event.target;

    const newColor: HslaColor = {
      h: element.value,
      s: this.saturation,
      l: this.lightness,
      a: this.alpha / 100,
    };
    this.setColor(newColor);
  }

  handleGridChange(event: UUIColorAreaEvent) {
    event.stopPropagation();
    this._swatches?.resetSelection();
    const element = event.target;

    const newColor: HslaColor = {
      h: this.hue,
      s: element.saturation,
      l: element.lightness,
      a: this.alpha / 100,
    };

    this.setColor(newColor);
  }

  handleInputChange(event: CustomEvent) {
    event.stopImmediatePropagation();
    this._swatches?.resetSelection();

    this.inputValue = this._input.value as string;
    this.setColor(this.inputValue);
  }

  handleInputKeyDown(event: KeyboardEvent) {
    event.stopImmediatePropagation();
    if (event.key === 'Enter' && !event.isComposing) {
      this._swatches?.resetSelection();

      this.inputValue = this._input.value as string;
      this.setColor(this.inputValue);

      setTimeout(() => this._input.select());
      // Not for Enter on the format and eyedropper buttons slotted into the input.
      if (event.target === this._input) this._closeOnEnter(event);
    }
  }

  handleColorSwatchChange(event: UUIColorSwatchesEvent) {
    event.stopImmediatePropagation();

    const target = event.target;
    this.setColor(target.value);
  }

  handleCopy() {
    navigator.clipboard.writeText(this._input.value as string).then(() => {
      // Show copied animation
      this._previewButton.classList.add('color-picker__preview-color--copied');
      this._previewButton.addEventListener(
        'animationend',
        () => {
          this._previewButton.classList.remove(
            'color-picker__preview-color--copied',
          );
        },
        { once: true },
      );
    });
  }

  handleEyeDropper() {
    if (!hasEyeDropper) {
      return;
    }

    const eyeDropper = new EyeDropper();

    eyeDropper
      .open()
      .then(result => this.setColor(result.sRGBHex))
      .catch(() => {
        // The user canceled, do nothing
      });
  }

  setColor(colorString: string | HslaColor) {
    if (colorString === this.value) return;

    if (!colorString) {
      this.alpha = 100;
      this.inputValue = '';
      this._value = colorString;
      this._color = { h: 0, s: 0, l: 0, a: 1 };

      this.dispatchEvent(
        new UUIColorPickerChangeEvent(UUIColorPickerChangeEvent.CHANGE),
      );

      return true;
    }

    const parsed = parseColor(colorString);
    if (!parsed) return false;

    const { h, s, l, a } = parsed;

    this.hue = Math.round(h);
    this.saturation = Math.round(s);
    this.lightness = Math.round(l);
    this.alpha = this.opacity ? a * 100 : 100; // Convert to 0-100 range, and set alpha to 100 if opacity is disabled

    // Workaround as hue isn't correct after changing hue slider, but parseColor returns hue as zero when color is black.
    if (typeof colorString !== 'string' && colorString.h) {
      this.hue = Math.round(colorString.h);
    }

    this._color = {
      h,
      s,
      l,
      a: this.opacity ? a : 1,
    };

    this._syncValues();

    this.dispatchEvent(
      new UUIColorPickerChangeEvent(UUIColorPickerChangeEvent.CHANGE),
    );
    return true;
  }

  setLetterCase(string: string) {
    if (typeof string !== 'string') {
      return '';
    }
    return this.uppercase ? string.toUpperCase() : string.toLowerCase();
  }

  private _syncValues() {
    this.inputValue = this.getFormattedValue(this.format);
    this._value = this.inputValue;
  }

  private _renderColorPicker() {
    const previewColor = this.value
      ? `hsl(${this.hue} ${this.saturation}% ${this.lightness}% / ${this.alpha / 100})`
      : 'transparent';
    return html`
      <div
        class=${classMap({
          'color-picker': true,
          'color-picker--inline': this.inline,
          'color-picker--disabled': this.disabled,
        })}
        aria-disabled=${this.disabled ? 'true' : 'false'}>
        <uui-color-area
          .value="${this.value}"
          .hue="${Math.round(this.hue)}"
          ?disabled=${this.disabled}
          ?readonly=${this.readonly}
          @change=${this.handleGridChange}
          @keydown=${this._closeOnEnter}>
        </uui-color-area>
        <div class="color-picker__controls">
          <div class="color-picker__sliders">
            <uui-color-slider
              hide-value-label
              label="hue"
              class="hue-slider"
              .value=${Math.round(this.hue)}
              ?disabled=${this.disabled}
              ?readonly=${this.readonly}
              @change=${this.handleHueChange}
              @keydown=${this._closeOnEnter}>
            </uui-color-slider>
            ${this.opacity
              ? html`
                  <uui-color-slider
                    hide-value-label
                    label="alpha"
                    class="opacity-slider"
                    .value=${Math.round(this.alpha)}
                    type="opacity"
                    .color=${hslaToHex(
                      this.hue,
                      this.saturation,
                      this.lightness,
                    )}
                    ?disabled=${this.disabled}
                    ?readonly=${this.readonly}
                    @change=${this.handleAlphaChange}
                    @keydown=${this._closeOnEnter}>
                  </uui-color-slider>
                `
              : ''}
          </div>
          <button
            type="button"
            part="preview"
            class="color-picker__preview color-picker__transparent-bg"
            title="Copy"
            aria-label="Copy"
            style=${styleMap({ '--preview-color': previewColor })}
            @click=${this.handleCopy}></button>
        </div>
        <div class="color-picker__user-input" aria-live="polite">
          <uui-input
            label="label"
            type="text"
            part="input"
            name=${this.name}
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            .value=${live(this.inputValue)}
            ?disabled=${this.disabled}
            ?readonly=${this.readonly}
            @keydown=${this.handleInputKeyDown}
            @change=${this.handleInputChange}>
            <uui-button-group slot="append">
              ${this.noFormatToggle
                ? ''
                : html`<uui-button
                    label="Toggle color format"
                    @click=${this.handleFormatToggle}
                    class="color-picker__toggle-format"
                    ?disabled=${this.disabled}
                    compact>
                    <span>${this.format}</span>
                  </uui-button>`}
              ${hasEyeDropper
                ? html`<uui-button
                    label="Select a color"
                    ?disabled=${this.disabled || this.readonly}
                    @click=${this.handleEyeDropper}
                    compact>
                    <uui-icon-registry-essential>
                      <uui-icon name="colorpicker"></uui-icon>
                    </uui-icon-registry-essential>
                  </uui-button>`
                : ''}
            </uui-button-group>
          </uui-input>
        </div>
        ${this._renderSwatches()}
      </div>
    `;
  }

  private _renderSwatches() {
    if (!this.swatches?.length) return nothing;
    return html`<uui-color-swatches
      id="swatches"
      class="color-picker__swatches"
      label="Swatches"
      ?disabled=${this.disabled}
      ?readonly=${this.readonly}
      @change=${this.handleColorSwatchChange}
      @keydown=${this._closeOnEnter}>
      ${this.swatches.map(
        swatch =>
          html`<uui-color-swatch label="${swatch}" .value=${swatch}>
          </uui-color-swatch>`,
      )}
    </uui-color-swatches>`;
  }

  private _renderPreviewButton() {
    const previewColor = this.value
      ? `hsl(${this.hue} ${this.saturation}% ${this.lightness}% / ${this.alpha / 100})`
      : 'transparent';
    return html`<button
        type="button"
        part="trigger"
        aria-label="${this.label || 'Open Color picker'}"
        class=${classMap({
          'color-picker__trigger': true,
          'color-dropdown__trigger--disabled': this.disabled,
          'color-dropdown__trigger--small': this.size === 'small',
          'color-dropdown__trigger--medium': this.size === 'medium',
          'color-dropdown__trigger--large': this.size === 'large',
          'color-picker__transparent-bg': true,
        })}
        style=${styleMap({ '--preview-color': previewColor })}
        ?disabled=${this.disabled}
        aria-haspopup="true"
        aria-expanded="false"
        popovertarget="color-picker-popover"></button>
      <uui-popover-container
        id="color-picker-popover"
        no-scroll
        @beforetoggle=${this._onPopoverToggle}
        @focusout=${this._onPopoverFocusOut}>
        ${this._renderColorPicker()}
      </uui-popover-container>`;
  }

  render() {
    return this.inline
      ? this._renderColorPicker()
      : this._renderPreviewButton();
  }

  static override readonly styles = [
    css`
      :host {
        --uui-look-outline-border: #ddd;
        --uui-look-outline-border-hover: #aaa;
        --uui-color-area-border-radius: var(--uui-border-radius-2)
          var(--uui-border-radius-2) 0 0;
        font-size: 0.8rem;
        color: var(--uui-color-text);
        display: block;
        width: var(--uui-color-picker-width, 280px);
      }
      :host > button {
        cursor: pointer;
      }
      uui-popover-container {
        width: inherit;
      }
      .color-picker {
        width: 100%;
        background-color: var(--uui-color-surface);
        user-select: none;
        border: solid 1px var(--uui-color-border);
        border-radius: var(--uui-border-radius-2);
      }
      .color-picker__user-input {
        display: flex;
        padding: 0 0.75rem 0.75rem 0.75rem;
      }
      .color-picker__user-input uui-button {
        border-inline-start: var(--uui-input-border-width, 1px) solid
          var(--uui-input-border-color, var(--uui-color-border));
      }
      .color-picker__preview,
      .color-picker__trigger {
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        position: relative;
        width: 2.25rem;
        height: 2.25rem;
        border: none;
        border-radius: 50%;
        background: none;
      }
      .color-picker__preview {
        cursor: copy;
        margin-inline-start: 0.75rem;
        border-radius: 50%;
      }
      .color-picker__trigger[disabled] {
        cursor: not-allowed;
        opacity: 0.5;
      }
      .color-picker__preview::before,
      .color-picker__trigger::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        border-radius: inherit;
        /* We use a custom property in lieu of currentColor because of https://bugs.webkit.org/show_bug.cgi?id=216780 */
        background-color: var(--preview-color);
      }

      .color-dropdown__trigger--empty::before {
        background-color: transparent;
      }

      .color-picker__transparent-bg {
        border: 1px solid var(--uui-color-border);
        background-image:
          linear-gradient(45deg, var(--uui-palette-grey) 25%, transparent 25%),
          linear-gradient(45deg, transparent 75%, var(--uui-palette-grey) 75%),
          linear-gradient(45deg, transparent 75%, var(--uui-palette-grey) 75%),
          linear-gradient(45deg, var(--uui-palette-grey) 25%, transparent 25%);
        background-size: 10px 10px;
        background-position:
          0 0,
          0 0,
          -5px -5px,
          5px 5px;
      }

      .color-picker__preview-color--copied {
        animation: pulse 0.75s;
      }

      @keyframes pulse {
        0% {
          box-shadow: 0 0 0 0 var(--uui-palette-space-cadet-light);
        }
        70% {
          box-shadow: 0 0 0 0.5rem transparent;
        }
        100% {
          box-shadow: 0 0 0 0 transparent;
        }
      }

      .color-picker__controls {
        padding: 0.75rem;
        display: flex;
        align-items: center;
      }
      .color-picker__sliders {
        flex: 1 1 auto;
      }

      uui-color-slider:not(:last-of-type) {
        margin-bottom: 1rem;
      }

      .color-picker__toggle-format {
        min-width: 45px;
        --uui-button-font-size: 0.8rem;
      }
      .color-picker__toggle-format > span {
        text-transform: uppercase;
      }

      uui-color-swatches {
        border-top: solid 1px var(--uui-color-border);
        padding: 0.75rem;
      }

      button[slot='trigger'] {
        border-radius: 50%;
        cursor: pointer;
        width: 36px;
        height: 36px;
      }

      uui-input {
        /*  lower the font size to avoid overflow with hlsa format */
        font-size: 0.85rem;
        box-sizing: content-box;
        flex: 1;
      }

      uui-button-group {
        height: 100%;
      }

      button.color-picker__trigger:focus-visible {
        outline: calc(2px * var(--uui-show-focus-outline, 1)) solid
          var(--uui-color-focus);
      }

      uui-color-area {
        width: 100%;
      }
    `,
  ];
}
