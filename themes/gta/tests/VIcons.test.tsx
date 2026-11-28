// @vitest-environment jsdom
// GTA V icons for the NavIcon and Icon slots: filled currentColor glyphs, hidden from screen readers
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import type { IconName, NavIconName } from '@nullradix/theme-sdk';
import { VIcon } from '../src/v/VIcon.js';
import { VNavIcon } from '../src/v/VNavIcon.js';

afterEach(cleanup);

const NAV: NavIconName[] = ['board', 'dashboard', 'inbox', 'sessions', 'questions', 'docs', 'search', 'guide', 'settings'];
const ICONS: IconName[] = ['doc', 'plan', 'glossary', 'adr', 'file', 'folder', 'folderOpen', 'empty', 'edit', 'comment'];

const svgOf = (container: HTMLElement) => container.querySelector('svg') as SVGSVGElement;
const markup = (container: HTMLElement) => svgOf(container).innerHTML;

function expectGlyph(container: HTMLElement) {
  const svg = svgOf(container);
  expect(svg).not.toBeNull();
  expect(svg.getAttribute('aria-hidden')).toBe('true');
  expect(svg.getAttribute('focusable')).toBe('false');
  expect(svg.getAttribute('fill')).toBe('currentColor');
  expect(svg.classList.contains('gta-v-icon')).toBe(true);
  expect(svg.querySelectorAll('path, rect, circle').length).toBeGreaterThan(0);
}

describe('VNavIcon', () => {
  it.each(NAV)('renders its own glyph for "%s"', (name) => {
    const { container } = render(<VNavIcon name={name} />);
    expectGlyph(container);
  });

  it('every navigation icon looks different', () => {
    const shapes = NAV.map((name) => {
      const { container } = render(<VNavIcon name={name} />);
      const shape = markup(container);
      cleanup();
      return shape;
    });
    expect(new Set(shapes).size).toBe(NAV.length);
  });

  it('unknown names give a neutral glyph instead of an error', () => {
    const { container } = render(<VNavIcon name={'doesnotexist' as NavIconName} />);
    expectGlyph(container);
    expect(svgOf(container).getAttribute('data-icon')).toBe('neutral');
  });
});

describe('VIcon', () => {
  it.each(ICONS)('renders its own glyph for "%s"', (name) => {
    const { container } = render(<VIcon name={name} />);
    expectGlyph(container);
    expect(svgOf(container).getAttribute('data-icon')).toBe(name);
  });

  it('the empty state is an empty minimap with "No signal"', () => {
    const { container } = render(<VIcon name="empty" />);
    expect(svgOf(container).classList.contains('gta-v-empty')).toBe(true);
    expect(svgOf(container).textContent).toContain('NO SIGNAL');
  });

  it('unknown names give a neutral glyph instead of an error', () => {
    const { container } = render(<VIcon name={'doesnotexist' as IconName} />);
    expectGlyph(container);
    expect(svgOf(container).getAttribute('data-icon')).toBe('neutral');
  });
});
