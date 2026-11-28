// @vitest-environment jsdom
// Slots NavIcon, Icon and Progress and the Mermaid look of the package: rendered straight from the theme definition
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import theme from '../src/main.js';
import { WIN95_CORE_ICONS, WIN95_ICONS } from '../src/Win95Icons.js';

afterEach(cleanup);

const NavIcon = theme.slots.NavIcon!;
const Icon = theme.slots.Icon!;
const Progress = theme.slots.Progress!;

describe('Pixel-Symbole „Windows 95“', () => {
  it('hat je Symbol höchstens 16 Zeilen zu je 16 Pixeln aus der Palette', () => {
    for (const [name, rows] of Object.entries(WIN95_ICONS)) {
      expect(rows.length, name).toBeLessThanOrEqual(16);
      for (const row of rows) expect(row, name).toMatch(/^[.kwsgyobnrmtcGp]{16}$/);
    }
  });

  it('zeigt im Slot NavIcon das Pixel-Symbol jedes Bereichs', () => {
    const win95 = render(
      <>
        <NavIcon name="board" />
        <NavIcon name="settings" />
      </>,
    );
    expect(win95.container.querySelectorAll('svg.w95-pixel-icon')).toHaveLength(2);
    expect(win95.container.querySelector('.w95-px-y')).toBeTruthy();
  });

  it('hat für jedes Symbol des Slots „Icon“ ein Pixel-Symbol', () => {
    for (const icon of Object.values(WIN95_CORE_ICONS)) expect(WIN95_ICONS[icon], icon).toBeDefined();
  });

  it('zeigt im Slot Icon für den Leerzustand das Hinweis-Symbol', () => {
    const { container } = render(<Icon name="empty" />);
    expect(container.querySelectorAll('svg.w95-pixel-icon')).toHaveLength(1);
    expect(container.querySelector('svg.w95-pixel-icon .w95-px-b, svg.w95-pixel-icon rect[class*="w95-px-b"]')).toBeTruthy();
  });

  it('zeigt im Slot Icon für die Textauswahl Bleistift und Sprechblase als Pixel-Symbole', () => {
    const { container } = render(
      <>
        <Icon name="edit" />
        <Icon name="comment" />
      </>,
    );
    expect(container.querySelectorAll('svg.w95-pixel-icon')).toHaveLength(2);
  });

  it('zeichnet Mermaid wie erhabene Knöpfe in der Systemschrift', () => {
    const look = theme.mermaid?.();
    expect(look?.theme).toBe('base');
    expect(look?.themeCSS).toContain('drop-shadow');
    expect(Object.keys(look?.themeVariables ?? {})).toEqual(expect.arrayContaining(['primaryColor', 'lineColor', 'fontFamily']));
  });
});

describe('Schrittanzeige „Windows 95“', () => {
  it('zeigt die Belegungs-Torte mit Erledigt, Offen und Gesamt', () => {
    const { container } = render(<Progress done={2} total={4} label="Fortschritt der Schritte" caption="Schritte erledigt" />);
    expect(screen.getByRole('img', { name: 'Fortschritt der Schritte: 50 %' })).toBeTruthy();
    expect(screen.getByText('50 % erledigt')).toBeTruthy();
    const values = [...container.querySelectorAll('.w95-pie-legend dd')].map((dd) => dd.textContent);
    expect(values).toEqual(['2', '2', '4']);
    expect(container.querySelector('path.w95-pie-done')).toBeTruthy();
  });

  it('füllt die Oberseite bei allen Schritten ganz und lässt sie ohne Schritte leer', () => {
    const full = render(<Progress done={3} total={3} label="Schritte" caption="erledigt" />);
    expect(full.container.querySelector('ellipse.w95-pie-done')).toBeTruthy();
    full.unmount();
    const empty = render(<Progress done={0} total={0} label="Schritte" caption="erledigt" />);
    expect(empty.container.querySelector('.w95-pie-done')).toBeNull();
    expect(empty.container.querySelector('.w95-pie-done-side')).toBeNull();
  });
});
