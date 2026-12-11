import { html } from 'lit';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-lit';

import darkTheme from './dark.css?inline';
import highContrastTheme from './high-contrast.css?inline';

import type { UUIInputElement } from '../components/input/input.element.js';
import '../components/button/button.js';
import '../components/card-media/card-media.js';
import '../components/input/input.js';
import '../components/label/label.js';
import '../components/progress-bar/progress-bar.js';
import '../components/radio/radio.js';
import '../components/range-slider/range-slider.js';
import '../components/tabs/tabs.js';

const COLORS = [
  'default',
  'selected',
  'current',
  'warning',
  'danger',
  'invalid',
  'positive',
] as const;

const SURFACES = ['surface', 'surface-alt'] as const;

function resolveToken(name: string): string {
  const probe = document.createElement('span');
  probe.style.color = `var(--uui-color-${name})`;
  document.body.append(probe);
  const value = getComputedStyle(probe).color;
  probe.remove();
  return value;
}

function relativeLuminance(rgb: string): number {
  const [r, g, b] = rgb
    .match(/[\d.]+/g)!
    .slice(0, 3)
    .map(channel => {
      const c = Number(channel) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastOf(first: string, second: string): number {
  const [light, dark] = [
    relativeLuminance(first),
    relativeLuminance(second),
  ].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

function resolveColor(value: string): string {
  const probe = document.createElement('span');
  probe.style.color = value;
  document.body.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}

async function hover(element: Element) {
  await userEvent.hover(element);
  for (const animation of element.getAnimations({ subtree: true })) {
    animation.finish();
  }
}

function contrast(foreground: string, background: string): number {
  return contrastOf(resolveToken(foreground), resolveToken(background));
}

function useTheme(css: string) {
  let style: HTMLStyleElement;
  beforeAll(() => {
    style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
  });
  afterAll(() => style.remove());
}

describe('dark theme colour tokens', () => {
  useTheme(darkTheme);

  describe.each(COLORS)('%s', color => {
    it('-contrast text reaches 4.5:1 on the fill and on its emphasis', () => {
      expect(contrast(`${color}-contrast`, color)).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(`${color}-contrast`, `${color}-emphasis`),
      ).toBeGreaterThanOrEqual(4.5);
    });

    it.each(SURFACES)('-standalone reaches 4.5:1 as text on %s', surface => {
      expect(contrast(`${color}-standalone`, surface)).toBeGreaterThanOrEqual(
        4.5,
      );
    });
  });

  it.each([...SURFACES, 'background', 'header-surface'])(
    'focus reaches 3:1 against %s',
    background => {
      expect(contrast('focus', background)).toBeGreaterThanOrEqual(3);
    },
  );
});

describe('high-contrast theme colour tokens', () => {
  useTheme(highContrastTheme);

  // Current is a pale tint behind text in this theme, not a colour drawn on its own.
  it.each(COLORS.filter(color => color !== 'current'))(
    '%s-standalone reaches 4.5:1 as text on the surface',
    color => {
      expect(contrast(`${color}-standalone`, 'surface')).toBeGreaterThanOrEqual(
        4.5,
      );
    },
  );
});

describe('components drawing on the surface in the dark theme', () => {
  useTheme(darkTheme);

  async function renderOnSurface<T extends HTMLElement>(
    template: unknown,
    tag: string,
  ): Promise<T> {
    const element = render(template).container.querySelector<T>(tag)!;
    await (element as unknown as { updateComplete: Promise<unknown> })
      .updateComplete;
    return element;
  }

  const surface = () => resolveToken('surface');

  it('draws the invalid input border at 3:1 or more', async () => {
    const input = await renderOnSurface<UUIInputElement>(
      html`<uui-input label="Name" required></uui-input>`,
      'uui-input',
    );
    input.pristine = false;
    await input.updateComplete;
    expect(
      contrastOf(getComputedStyle(input).borderTopColor, surface()),
    ).toBeGreaterThanOrEqual(3);
  });

  it('draws the required marker of a label at 4.5:1 or more', async () => {
    const label = await renderOnSurface(
      html`<uui-label required>Name</uui-label>`,
      'uui-label',
    );
    const marker = label.shadowRoot!.querySelector('#required')!;
    expect(
      contrastOf(getComputedStyle(marker).color, surface()),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it('draws the checked radio at 3:1 or more', async () => {
    const radio = await renderOnSurface(
      html`<uui-radio label="Option" checked></uui-radio>`,
      'uui-radio',
    );
    const button = radio.shadowRoot!.querySelector('#button')!;
    expect(
      contrastOf(getComputedStyle(button).borderTopColor, surface()),
    ).toBeGreaterThanOrEqual(3);
  });

  it('draws the active tab indicator at 3:1 or more', async () => {
    const tab = await renderOnSurface(
      html`<uui-tab label="Tab" active></uui-tab>`,
      'uui-tab',
    );
    const button = tab.shadowRoot!.querySelector('#button')!;
    expect(
      contrastOf(
        getComputedStyle(button, '::before').backgroundColor,
        surface(),
      ),
    ).toBeGreaterThanOrEqual(3);
  });

  it('draws the progress bar at 3:1 or more', async () => {
    const progressBar = await renderOnSurface(
      html`<uui-progress-bar progress="50"></uui-progress-bar>`,
      'uui-progress-bar',
    );
    const bar = progressBar.shadowRoot!.querySelector('#bar')!;
    expect(
      contrastOf(getComputedStyle(bar).backgroundColor, surface()),
    ).toBeGreaterThanOrEqual(3);
  });

  it('keeps the active tab indicator at 3:1 or more while hovered', async () => {
    const tab = await renderOnSurface(
      html`<uui-tab label="Tab" active></uui-tab>`,
      'uui-tab',
    );
    const button = tab.shadowRoot!.querySelector('#button')!;
    await hover(button);
    expect(
      contrastOf(
        getComputedStyle(button, '::before').backgroundColor,
        surface(),
      ),
    ).toBeGreaterThanOrEqual(3);
  });

  it.each([false, true])(
    'keeps the range slider hover colour at 3:1 or more (error: %s)',
    async error => {
      const slider = await renderOnSurface(
        html`<uui-range-slider
          label="Range"
          ?error=${error}></uui-range-slider>`,
        'uui-range-slider',
      );
      const hover = resolveColor(
        getComputedStyle(slider).getPropertyValue('--color-hover'),
      );
      expect(contrastOf(hover, surface())).toBeGreaterThanOrEqual(3);
    },
  );

  it.each(['secondary', 'outline', 'placeholder'])(
    'keeps hovered text of a default %s button at 4.5:1 or more',
    async look => {
      const button = await renderOnSurface(
        html`<uui-button look=${look} label="Button"></uui-button>`,
        'uui-button',
      );
      const inner = button.shadowRoot!.querySelector<HTMLElement>('#button')!;
      await hover(inner);
      const style = getComputedStyle(inner);
      const background =
        style.backgroundColor === 'rgba(0, 0, 0, 0)'
          ? surface()
          : style.backgroundColor;
      expect(contrastOf(style.color, background)).toBeGreaterThanOrEqual(4.5);
    },
  );
});

describe('components with a fill in the dark theme', () => {
  useTheme(darkTheme);

  it('keeps the name of an active media card at 4.5:1 or more on its background', async () => {
    const card = render(
      html`<uui-card-media name="Card" active></uui-card-media>`,
    ).container.querySelector('uui-card-media')!;
    await card.updateComplete;
    const name = card.shadowRoot!.querySelector('#name')!;
    const content = card.shadowRoot!.querySelector('#content')!;
    expect(
      contrastOf(
        getComputedStyle(name).color,
        getComputedStyle(content, '::before').backgroundColor,
      ),
    ).toBeGreaterThanOrEqual(4.5);
  });
});
