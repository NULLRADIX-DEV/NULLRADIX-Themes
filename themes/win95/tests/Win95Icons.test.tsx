// @vitest-environment jsdom
// Slots NavIcon, Icon and Progress and the Mermaid look, rendered from the theme definition
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import theme from '../src/main.js';
import { WIN95_CORE_ICONS, WIN95_ICONS } from '../src/Win95Icons.js';

afterEach(cleanup);

const NavIcon = theme.slots.NavIcon!;
const Icon = theme.slots.Icon!;
const Progress = theme.slots.Progress!;

describe('Pixel icons "Windows 95"', () => {
  it('has at most 16 rows of 16 palette pixels per icon', () => {
    for (const [name, rows] of Object.entries(WIN95_ICONS)) {
      expect(rows.length, name).toBeLessThanOrEqual(16);
      for (const row of rows) expect(row, name).toMatch(/^[.kwsgyobnrmtcGp]{16}$/);
    }
  });

  it('the slot NavIcon shows the pixel icon of each section', () => {
    const win95 = render(
      <>
        <NavIcon name="board" />
        <NavIcon name="settings" />
      </>,
    );
    expect(win95.container.querySelectorAll('svg.w95-pixel-icon')).toHaveLength(2);
    expect(win95.container.querySelector('.w95-px-y')).toBeTruthy();
  });

  it('has a pixel icon for every icon of the Icon slot', () => {
    for (const icon of Object.values(WIN95_CORE_ICONS)) expect(WIN95_ICONS[icon], icon).toBeDefined();
  });

  it('the slot Icon shows the hint icon for the empty state', () => {
    const { container } = render(<Icon name="empty" />);
    expect(container.querySelectorAll('svg.w95-pixel-icon')).toHaveLength(1);
    expect(container.querySelector('svg.w95-pixel-icon .w95-px-b, svg.w95-pixel-icon rect[class*="w95-px-b"]')).toBeTruthy();
  });

  it('the slot Icon shows pencil and speech bubble as pixel icons', () => {
    const { container } = render(
      <>
        <Icon name="edit" />
        <Icon name="comment" />
      </>,
    );
    expect(container.querySelectorAll('svg.w95-pixel-icon')).toHaveLength(2);
  });

  it('draws Mermaid like raised buttons in the system font', () => {
    const look = theme.mermaid?.();
    expect(look?.theme).toBe('base');
    expect(look?.themeCSS).toContain('drop-shadow');
    expect(Object.keys(look?.themeVariables ?? {})).toEqual(expect.arrayContaining(['primaryColor', 'lineColor', 'fontFamily']));
  });
});

describe('Step progress "Windows 95"', () => {
  it('shows the usage pie with Done, Open and Total', () => {
    const { container } = render(<Progress done={2} total={4} label="Step progress" caption="Steps done" />);
    expect(screen.getByRole('img', { name: 'Step progress: 50 %' })).toBeTruthy();
    expect(screen.getByText('50 % done')).toBeTruthy();
    const values = [...container.querySelectorAll('.w95-pie-legend dd')].map((dd) => dd.textContent);
    expect(values).toEqual(['2', '2', '4']);
    expect(container.querySelector('path.w95-pie-done')).toBeTruthy();
  });

  it('fills the top face when all steps are done and leaves it empty without steps', () => {
    const full = render(<Progress done={3} total={3} label="Steps" caption="done" />);
    expect(full.container.querySelector('ellipse.w95-pie-done')).toBeTruthy();
    full.unmount();
    const empty = render(<Progress done={0} total={0} label="Steps" caption="done" />);
    expect(empty.container.querySelector('.w95-pie-done')).toBeNull();
    expect(empty.container.querySelector('.w95-pie-done-side')).toBeNull();
  });
});
