// @vitest-environment jsdom
// San Andreas icons for the NavIcon and Icon slots: solid currentColor glyphs, aria-hidden
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import type { IconName, NavIconName } from '@nullradix/theme-sdk';
import { SaIcon } from '../src/sa/SaIcon.js';
import { SaNavIcon } from '../src/sa/SaNavIcon.js';
import { VNavIcon } from '../src/v/VNavIcon.js';

afterEach(cleanup);

const NAV: NavIconName[] = ['board', 'dashboard', 'inbox', 'sessions', 'questions', 'docs', 'search', 'guide', 'settings'];
const ICONS: IconName[] = ['doc', 'plan', 'glossary', 'adr', 'file', 'folder', 'folderOpen', 'empty', 'edit', 'comment'];

const svgOf = (container: HTMLElement) => container.querySelector('svg') as SVGSVGElement;
const markup = (ui: React.ReactElement) => {
  const { container } = render(ui);
  const shape = svgOf(container).innerHTML;
  cleanup();
  return shape;
};

function expectGlyph(container: HTMLElement) {
  const svg = svgOf(container);
  expect(svg).not.toBeNull();
  expect(svg.getAttribute('aria-hidden')).toBe('true');
  expect(svg.getAttribute('focusable')).toBe('false');
  expect(svg.getAttribute('fill')).toBe('currentColor');
  expect(svg.classList.contains('gta-sa-icon')).toBe(true);
  expect(svg.querySelectorAll('path, rect, circle').length).toBeGreaterThan(0);
}

describe('SaNavIcon', () => {
  it.each(NAV)('renders its own glyph for "%s"', (name) => {
    const { container } = render(<SaNavIcon name={name} />);
    expectGlyph(container);
    expect(svgOf(container).getAttribute('data-icon')).toBe(name);
  });

  it('every nav icon looks different, and different from the GTA V style', () => {
    const shapes = NAV.map((name) => markup(<SaNavIcon name={name} />));
    expect(new Set(shapes).size).toBe(NAV.length);
    const v = NAV.map((name) => markup(<VNavIcon name={name} />));
    for (const [i, shape] of shapes.entries()) expect(shape, NAV[i]).not.toBe(v[i]);
  });

  it('unknown names render a neutral glyph instead of an error', () => {
    const { container } = render(<SaNavIcon name={'nonexistent' as NavIconName} />);
    expectGlyph(container);
    expect(svgOf(container).getAttribute('data-icon')).toBe('neutral');
  });
});

describe('SaIcon', () => {
  it.each(ICONS)('renders its own glyph for "%s"', (name) => {
    const { container } = render(<SaIcon name={name} />);
    expectGlyph(container);
    expect(svgOf(container).getAttribute('data-icon')).toBe(name);
  });

  it('every icon looks different', () => {
    expect(new Set(ICONS.map((name) => markup(<SaIcon name={name} />))).size).toBe(ICONS.length);
  });

  it('the empty state is a round radar without blips saying "No signal"', () => {
    const { container } = render(<SaIcon name="empty" />);
    expect(svgOf(container).classList.contains('gta-sa-empty')).toBe(true);
    expect(svgOf(container).querySelector('circle')).not.toBeNull();
    expect(svgOf(container).textContent).toContain('NO SIGNAL');
  });

  it('unknown names render a neutral glyph instead of an error', () => {
    const { container } = render(<SaIcon name={'nonexistent' as IconName} />);
    expectGlyph(container);
    expect(svgOf(container).getAttribute('data-icon')).toBe('neutral');
  });
});
