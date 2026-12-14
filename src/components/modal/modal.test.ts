import './modal.js';
import { html } from 'lit';
import { render } from 'vitest-browser-lit';
import { userEvent } from 'vitest/browser';

import { axeRun } from '../../internal/test/a11y.js';
import { oneEvent } from '../../internal/test/index.js';
import {
  UUIModalDialogElement,
  UUIModalSidebarElement,
  UUIModalContainerElement,
  UUIModalCloseEvent,
  UUIModalCloseEndEvent,
} from './modal.js';

describe('UUIModalContainerElement', () => {
  let element: UUIModalContainerElement;

  beforeEach(async () => {
    element = render(html`
      <uui-modal-container></uui-modal-container>
    `).container.querySelector('uui-modal-container')!;

    await element.updateComplete;
  });

  it('is defined with its own instance', () => {
    expect(element).toBeInstanceOf(UUIModalContainerElement);
  });

  it('passes the a11y audit', async () => {
    expect(await axeRun(element)).toHaveNoViolations();
  });

  // The backdrop is not in the top layer, so it must out-stack z-indexed page content (#1547).
  it('stacks above z-indexed page content', () => {
    const zIndex = Number(getComputedStyle(element).zIndex);
    expect(zIndex).toBeGreaterThan(10);
  });
});

describe('UUIModalDialogElement', () => {
  let element: UUIModalDialogElement;

  beforeEach(async () => {
    element = render(html`
      <uui-modal-dialog></uui-modal-dialog>
    `).container.querySelector('uui-modal-dialog')!;

    await element.updateComplete;
  });

  it('is defined with its own instance', () => {
    expect(element).toBeInstanceOf(UUIModalDialogElement);
  });

  it('passes the a11y audit', async () => {
    expect(await axeRun(element)).toHaveNoViolations();
  });

  describe('closable', () => {
    let dialog: HTMLDialogElement;

    beforeEach(() => {
      dialog = element.shadowRoot!.querySelector('dialog')!;
    });

    it('is closable by default', () => {
      expect(element.closable).toBe(true);
    });

    it('closes on Escape', async () => {
      const listener = oneEvent(element, UUIModalCloseEndEvent);
      await userEvent.keyboard('{Escape}');
      await listener;

      expect(element.isOpen).toBe(false);
      expect(dialog.open).toBe(false);
    });

    it('stays open on repeated Escape when not closable', async () => {
      element.closable = false;
      await element.updateComplete;

      await userEvent.keyboard('{Escape}');
      await userEvent.keyboard('{Escape}');

      expect(element.isOpen).toBe(true);
      expect(dialog.open).toBe(true);
    });

    it('closes on Escape again once closable is restored', async () => {
      element.closable = false;
      await element.updateComplete;
      await userEvent.keyboard('{Escape}');
      element.closable = true;
      await element.updateComplete;

      const listener = oneEvent(element, UUIModalCloseEndEvent);
      await userEvent.keyboard('{Escape}');
      await listener;

      expect(dialog.open).toBe(false);
    });

    it('stays open on repeated Escape from a field that stops keydown propagation', async () => {
      element.closable = false;
      await element.updateComplete;
      const input = document.createElement('input');
      input.addEventListener('keydown', e => e.stopImmediatePropagation());
      element.append(input);
      input.focus();

      await userEvent.keyboard('{Escape}');
      await userEvent.keyboard('{Escape}');

      expect(dialog.open).toBe(true);
    });

    it('lets Escape close a popover inside it when not closable', async () => {
      element.closable = false;
      await element.updateComplete;
      const popover = document.createElement('div');
      popover.popover = 'auto';
      const button = document.createElement('button');
      button.textContent = 'Inside';
      popover.append(button);
      element.append(popover);
      popover.showPopover();
      button.focus();

      await userEvent.keyboard('{Escape}');

      await expect.poll(() => popover.matches(':popover-open')).toBe(false);
      await userEvent.keyboard('{Escape}');
      expect(dialog.open).toBe(true);
    });

    it('closes programmatically when not closable', async () => {
      element.closable = false;
      await element.updateComplete;

      const listener = oneEvent(element, UUIModalCloseEndEvent);
      element.close();
      await listener;

      expect(element.isOpen).toBe(false);
      expect(dialog.open).toBe(false);
    });
  });
});

describe('UUIModalSidebarElement', () => {
  let element: UUIModalSidebarElement;

  beforeEach(async () => {
    element = render(html`
      <uui-modal-sidebar></uui-modal-sidebar>
    `).container.querySelector('uui-modal-sidebar')!;

    await element.updateComplete;
  });

  it('is defined with its own instance', () => {
    expect(element).toBeInstanceOf(UUIModalSidebarElement);
  });

  it('passes the a11y audit', async () => {
    expect(await axeRun(element)).toHaveNoViolations();
  });

  describe('properties', () => {
    it('has a size property', () => {
      expect(element).toHaveProperty('size');
    });

    it('has a index property', () => {
      expect(element).toHaveProperty('index');
    });

    it('has a uniqueIndex property', () => {
      expect(element).toHaveProperty('uniqueIndex');
    });

    it('has a transitionDuration property', () => {
      expect(element).toHaveProperty('transitionDuration');
    });
  });

  it('can close', async () => {
    expect(element.isOpen).toBe(true);

    const listener = oneEvent(element, UUIModalCloseEvent);

    element.close();

    const event = await listener;
    expect(event).not.toBe(null);

    const endListener = oneEvent(element, UUIModalCloseEndEvent);

    const endEvent = await endListener;
    expect(endEvent).not.toBe(null);

    expect(element.isOpen).toBe(false);
  });

  it('can have a prevented close', async () => {
    expect(element.isOpen).toBe(true);

    expect(element.isClosing).toBe(false);
    element.addEventListener(UUIModalCloseEvent, e => e.preventDefault());
    const closeListener = oneEvent(element, UUIModalCloseEvent);
    element.close();

    const closeEvent = await closeListener;
    expect(closeEvent).not.toBe(null);

    expect(element.isClosing).toBe(false);
    expect(element.isOpen).toBe(true);
  });

  describe('text direction', () => {
    for (const dir of ['ltr', 'rtl']) {
      it(`slides in from and docks to the inline end in ${dir}`, async () => {
        const sidebar = render(html`
          <div dir=${dir}>
            <uui-modal-sidebar
              size="small"
              .transitionDuration=${0}></uui-modal-sidebar>
          </div>
        `).container.querySelector('uui-modal-sidebar')!;
        await sidebar.updateComplete;
        const dialog = sidebar.shadowRoot!.querySelector('dialog')!;

        await expect
          .poll(() => {
            const rect = dialog.getBoundingClientRect();
            return dir === 'rtl' ? rect.right : window.innerWidth - rect.left;
          })
          .toBeLessThanOrEqual(0);

        // What the modal container does once the sidebar is in front.
        sidebar.style.setProperty('--uui-modal-offset', '0px');
        await expect
          .poll(() => {
            const rect = dialog.getBoundingClientRect();
            return dir === 'rtl' ? rect.left : window.innerWidth - rect.right;
          })
          .toBeCloseTo(0, 0);
      });
    }
  });
});
