import { UUIButtonGroupElement } from '../button-group/button-group.js';
import { css } from 'lit';

/**
 *  @element uui-action-bar
 *  @description - Extends button group to hold buttons with icons that represent actions.
 */
export class UUIActionBarElement extends UUIButtonGroupElement {
  static override readonly styles = [
    ...UUIButtonGroupElement.styles,
    css`
      ::slotted(*) {
        --uui-button-padding-left-factor: 0.5;
        --uui-button-padding-right-factor: 0.5;
      }

      ::slotted(*:first-child) {
        --uui-button-border-radius: 50px 0 0 50px;
        --uui-button-padding-left-factor: 2;
      }
      ::slotted(*:last-child) {
        --uui-button-border-radius: 0 50px 50px 0;
        --uui-button-padding-right-factor: 2;
      }
      ::slotted(*:first-child:last-child) {
        --uui-button-border-radius: 50px 50px 50px 50px;
        --uui-button-padding-left-factor: 2;
        --uui-button-padding-right-factor: 2;
      }

      ::slotted([look='outline']),
      ::slotted([look='placeholder']) {
        --uui-button-padding-left-factor: 1;
        --uui-button-padding-right-factor: 1;
      }

      ::slotted(uui-button[look='outline']:first-child),
      ::slotted(uui-button[look='placeholder']:first-child) {
        --uui-button-border-radius: 50px 0 0 50px;
        --uui-button-padding-left-factor: 1.5;
      }
      ::slotted(uui-button[look='outline']:last-child),
      ::slotted(uui-button[look='placeholder']:last-child) {
        --uui-button-border-radius: 0 50px 50px 0;
        --uui-button-padding-right-factor: 1.5;
      }
      ::slotted(uui-button[look='outline']:first-child:last-child),
      ::slotted(uui-button[look='placeholder']:first-child:last-child) {
        --uui-button-border-radius: 50px 50px 50px 50px;
        --uui-button-padding-left-factor: 1.5;
        --uui-button-padding-right-factor: 1.5;
      }

      :host(:dir(rtl)) ::slotted(*:first-child:not(:last-child)) {
        --uui-button-border-radius: 0 50px 50px 0;
        --uui-button-padding-left-factor: 0.5;
        --uui-button-padding-right-factor: 2;
      }
      :host(:dir(rtl)) ::slotted(*:last-child:not(:first-child)) {
        --uui-button-border-radius: 50px 0 0 50px;
        --uui-button-padding-left-factor: 2;
        --uui-button-padding-right-factor: 0.5;
      }
      :host(:dir(rtl))
        ::slotted(uui-button[look='outline']:first-child:not(:last-child)),
      :host(:dir(rtl))
        ::slotted(uui-button[look='placeholder']:first-child:not(:last-child)) {
        --uui-button-border-radius: 0 50px 50px 0;
        --uui-button-padding-left-factor: 1;
        --uui-button-padding-right-factor: 1.5;
      }
      :host(:dir(rtl))
        ::slotted(uui-button[look='outline']:last-child:not(:first-child)),
      :host(:dir(rtl))
        ::slotted(uui-button[look='placeholder']:last-child:not(:first-child)) {
        --uui-button-border-radius: 50px 0 0 50px;
        --uui-button-padding-left-factor: 1.5;
        --uui-button-padding-right-factor: 1;
      }
    `,
  ];
}
