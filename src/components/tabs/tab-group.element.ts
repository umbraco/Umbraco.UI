import type { UUIButtonElement } from '../button/button.js';
import type { UUIPopoverContainerElement } from '../popover-container/popover-container.js';
import { css, html, LitElement } from 'lit';
import { property, query, queryAssignedElements } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';

import type { UUITabElement } from './tab.element.js';

import '../button/button.js';
import '../symbol-more/symbol-more.js';
import '../popover-container/popover-container.js';

/**
 * @element uui-tab-group
 * @slot - Default slot for the tab group
 * @cssprop --uui-tab-group-dropdown-tab-text - Define the tab text color in the dropdown
 * @cssprop --uui-tab-group-dropdown-tab-text-hover - Define the tab text hover color in the dropdown
 * @cssprop --uui-tab-group-dropdown-tab-text-active - Define the tab text active color in the dropdown
 * @cssprop --uui-tab-group-dropdown-background - Define the background color of the dropdown
 * @cssprop --uui-tab-group-gap - Define the gap between elements dropdown. Only pixel values are valid
 */
export class UUITabGroupElement extends LitElement {
  @query('#more-button')
  private readonly _moreButtonElement!: UUIButtonElement;

  @query('#popover-container')
  private readonly _popoverContainerElement!: UUIPopoverContainerElement;

  @query('#main') private readonly _mainElement!: HTMLElement;

  @queryAssignedElements({
    flatten: true,
    selector: 'uui-tab, [uui-tab], [role=tab]',
  })
  private readonly _slottedNodes?: HTMLElement[];

  /** Stores the current gap used in the breakpoints */
  #currentGap = 0;

  /**
   * Set the flex direction of the content of the dropdown.
   * @type {string}
   * @attr
   * @default vertical
   */
  @property({
    type: String,
    reflect: true,
    attribute: 'dropdown-content-direction',
  })
  dropdownContentDirection: 'vertical' | 'horizontal' = 'vertical';

  #tabElements: HTMLElement[] = [];

  #hiddenTabElements: UUITabElement[] = [];
  readonly #hiddenTabElementsMap: Map<UUITabElement, UUITabElement> = new Map();

  #visibilityBreakpoints: number[] = [];

  readonly #resizeObserver = new ResizeObserver(this.#onResize.bind(this));
  readonly #tabResizeObservers: ResizeObserver[] = [];

  readonly #activeObserver = new MutationObserver(
    this.#onActiveChanged.bind(this),
  );

  #breakPointCalculationInProgress = false;

  connectedCallback() {
    super.connectedCallback();
    this.#initialize();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.#resizeObserver.unobserve(this);
    this.#cleanupTabs();
  }

  async #initialize() {
    await this.updateComplete;
    this.#resizeObserver.observe(this._mainElement);
  }

  #onResize(entries: ResizeObserverEntry[]) {
    // Check if the gap css custom property has changed.
    const gapCSSVar = Number.parseFloat(
      this.style.getPropertyValue('--uui-tab-group-gap'),
    );
    const newGap = Number.isNaN(gapCSSVar) ? 0 : gapCSSVar;
    if (newGap === this.#currentGap) {
      this.#updateCollapsibleTabs(entries[0].contentBoxSize[0].inlineSize);
    } else {
      this.#calculateBreakPoints();
    }
  }

  #cleanupTabs() {
    this.#tabElements.forEach(el => {
      el.removeEventListener('click', this.#onTabClicked);
      this.#tabResizeObservers.forEach(observer => observer.disconnect());
    });
    this.#tabResizeObservers.length = 0;
    this.#activeObserver.disconnect();
    this.#visibilityBreakpoints.length = 0;
  }

  #onActiveChanged(mutations: MutationRecord[]) {
    // Keep the dropdown copies in step when `active` is set from code
    mutations.forEach(({ target }) => {
      const copy = this.#hiddenTabElementsMap.get(target as UUITabElement);
      if (copy && this.#isElementTabLike(target)) {
        (copy as UUITabElement).active = target.active;
      }
    });

    this.#updateMoreButtonActive();
  }

  #updateMoreButtonActive() {
    const hasActiveHidden = this.#hiddenTabElements.some(
      copy => this.#hiddenTabElementsMap.get(copy)?.active,
    );
    this._moreButtonElement.classList.toggle('active-inside', hasActiveHidden);
  }

  #onSlotChange() {
    this.#cleanupTabs();

    this.#setTabArray();

    this.#tabElements.forEach(el => {
      el.addEventListener('click', this.#onTabClicked);
      const observer = new ResizeObserver(
        this.#calculateBreakPoints.bind(this),
      );
      observer.observe(el);
      this.#tabResizeObservers.push(observer);
      this.#activeObserver.observe(el, { attributeFilter: ['active'] });
    });
  }

  readonly #onTabClicked = (e: MouseEvent) => {
    const selectedElement = e.currentTarget as HTMLElement;

    // Don't switch active tabs when a href is being opened in a new browser tab
    const isCtrlClick = e.ctrlKey || e.metaKey;
    if (this.#isElementHrefLike(selectedElement) && isCtrlClick) {
      return;
    }

    // If hidden, forward to the original — external listeners fire there
    if (
      selectedElement.classList.contains('hidden-tab') &&
      this.#isElementTabLike(selectedElement)
    ) {
      const original = this.#hiddenTabElementsMap.get(selectedElement);
      if (original) {
        original.click();
        this._moreButtonElement.classList.add('active-inside');
        this._popoverContainerElement.hidePopover();
      }
      return;
    }

    if (this.#isElementTabLike(selectedElement)) {
      selectedElement.active = true;
      const linkedElement = this.#hiddenTabElementsMap.get(selectedElement);

      if (linkedElement) {
        linkedElement.active = true;
      }

      // Reset all other tabs
      const filtered = [
        ...this.#tabElements,
        ...this.#hiddenTabElements,
      ].filter(el => el !== selectedElement && el !== linkedElement);

      filtered.forEach(el => {
        if (this.#isElementTabLike(el)) {
          el.active = false;
        }
      });

      // Check if there are any active tabs in the dropdown
      const hasActiveHidden = this.#hiddenTabElements.some(
        el => el.active && el !== linkedElement,
      );

      if (hasActiveHidden) {
        this._moreButtonElement.classList.add('active-inside');
      } else {
        this._moreButtonElement.classList.remove('active-inside');
      }
    }
  };

  async #calculateBreakPoints() {
    if (this.#breakPointCalculationInProgress) return;

    // Prevent multiple calculations from happening in the same frame
    this.#breakPointCalculationInProgress = true;
    requestAnimationFrame(() => {
      this.#breakPointCalculationInProgress = false;
    });

    // Whenever a tab is added or removed, we need to recalculate the breakpoints

    await this.updateComplete; // Wait for the tabs to be rendered

    const gapCSSVar = Number.parseFloat(
      this.style.getPropertyValue('--uui-tab-group-gap'),
    );
    const gap = Number.isNaN(gapCSSVar) ? 0 : gapCSSVar;
    this.#currentGap = gap;
    let childrenWidth = 0;

    for (let i = 0; i < this.#tabElements.length; i++) {
      this.#tabElements[i].style.display = '';
      childrenWidth += this.#tabElements[i].offsetWidth;
      this.#visibilityBreakpoints[i] = childrenWidth;
      // Add the gap, which will then be included in the next breakpoint:
      childrenWidth += gap;
    }

    const tolerance = 2;
    this._mainElement.style.width = childrenWidth - gap + tolerance + 'px';

    this.#updateCollapsibleTabs(this._mainElement.offsetWidth);
  }

  #setTabArray() {
    this.#tabElements = this._slottedNodes ?? [];
    this.#calculateBreakPoints();
  }

  #updateCollapsibleTabs(containerWidth: number) {
    const moreButtonWidth = this._moreButtonElement.offsetWidth;

    const containerWithoutButtonWidth = containerWidth - (moreButtonWidth || 0);

    // Do the update
    // Reset the hidden tabs
    this.#hiddenTabElements.forEach(el => {
      el.removeEventListener('click', this.#onTabClicked);
    });
    this.#hiddenTabElements = [];
    this.#hiddenTabElementsMap.clear();

    let hasActiveTabInDropdown = false;

    const len = this.#visibilityBreakpoints.length;
    for (let i = 0; i < len; i++) {
      const breakpoint = this.#visibilityBreakpoints[i];
      const tab = this.#tabElements[i] as UUITabElement;

      // If breakpoint is smaller than the container width, then show the tab.
      // If last breakpoint, then we will use the containerWidth, as we do not want to include the more-button in that calculation.
      if (
        breakpoint <=
        (i === len - 1 ? containerWidth : containerWithoutButtonWidth)
      ) {
        // Show this tab:
        tab.style.display = '';
      } else {
        // Make a proxy tab to put in the hidden tabs container and link it to the original tab
        const proxyTab = tab.cloneNode(true) as UUITabElement;
        proxyTab.addEventListener('click', this.#onTabClicked);
        proxyTab.classList.add('hidden-tab');
        proxyTab.style.display = '';
        proxyTab.orientation = this.dropdownContentDirection;

        // Link the proxy tab to the original tab
        this.#hiddenTabElementsMap.set(proxyTab, tab);
        this.#hiddenTabElementsMap.set(tab, proxyTab);

        this.#hiddenTabElements.push(proxyTab);

        tab.style.display = 'none';
        if (tab.active) {
          hasActiveTabInDropdown = true;
        }
      }
    }

    if (this.#hiddenTabElements.length === 0) {
      // Hide more button:
      this._moreButtonElement.style.display = 'none';
      // close the popover
      this._popoverContainerElement.hidePopover();
    } else {
      // Show more button:
      this._moreButtonElement.style.display = '';
    }

    if (hasActiveTabInDropdown) {
      this._moreButtonElement.classList.add('active-inside');
    } else {
      this._moreButtonElement.classList.remove('active-inside');
    }

    this.requestUpdate();
  }

  #isElementTabLike(el: any): el is UUITabElement {
    return (
      typeof el === 'object' && 'active' in el && typeof el.active === 'boolean'
    );
  }

  #isElementHrefLike(el: any): el is UUITabElement {
    return (
      typeof el === 'object' &&
      'href' in el &&
      typeof el.href === 'string' &&
      el.href
    );
  }

  render() {
    return html`
      <div id="main">
        <div id="grid" role="tablist">
          <slot @slotchange=${this.#onSlotChange}></slot>
        </div>
        <uui-button
          popovertarget="popover-container"
          style="display: none"
          id="more-button"
          label="More"
          compact>
          <uui-symbol-more></uui-symbol-more>
        </uui-button>
      </div>
      <uui-popover-container
        id="popover-container"
        popover
        placement="bottom-end">
        <div id="hidden-tabs-container" role="tablist">
          ${repeat(this.#hiddenTabElements, el => html`${el}`)}
        </div>
      </uui-popover-container>
    `;
  }

  static override readonly styles = [
    css`
      :host {
        min-width: 0;
        display: flex;
        height: 100%;
      }

      #main {
        display: flex;
        justify-content: space-between;
        overflow: hidden;
      }

      #grid {
        width: 1fr;
        display: flex;
        height: 100%;
        min-height: 48px;
        overflow: hidden;
        text-wrap: nowrap;
        color: var(--uui-tab-text);
        gap: var(--uui-tab-group-gap, 0);
      }

      #popover-container {
        --uui-tab-text: var(--uui-tab-group-dropdown-tab-text, unset);
        --uui-tab-text-hover: var(
          --uui-tab-group-dropdown-tab-text-hover,
          unset
        );
        --uui-tab-text-active: var(
          --uui-tab-group-dropdown-tab-text-active,
          unset
        );
      }

      ::slotted(*:not(:last-of-type)) {
        border-right: 1px solid var(--uui-tab-divider, none);
      }

      .hidden-tab {
        width: 100%;
      }

      #hidden-tabs-container {
        width: fit-content;
        display: flex;
        flex-direction: column;
        background-color: var(
          --uui-tab-group-dropdown-background,
          var(--uui-color-surface)
        );
        border-radius: var(--uui-border-radius);
        box-shadow: var(--uui-shadow-depth-3);
        overflow: hidden;
      }
      :host([dropdown-direction='horizontal']) #hidden-tabs-container {
        flex-direction: row;
      }

      #more-button {
        position: relative;

        --uui-button-contrast: var(--uui-tab-text);
        --uui-button-contrast-hover: var(--uui-tab-text-hover);
        --uui-button-background-color: transparent;
        --uui-button-background-color-hover: transparent;
      }
      #more-button::before {
        content: '';
        position: absolute;
        bottom: 0;
        width: 100%;
        background-color: var(--uui-color-current);
        height: 0px;
        border-radius: var(--uui-border-radius) var(--uui-border-radius) 0 0;
        opacity: 0;
        transition:
          opacity ease-in 120ms,
          height ease-in 120ms;
      }
      #more-button.active-inside::before {
        opacity: 1;
        height: 4px;
        transition:
          opacity 120ms,
          height ease-out 120ms;
      }
    `,
  ];
}
