// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { gtaMermaid } from '../src/mermaid.js';
import gtaTheme from '../src/main.js';

const VARIABLES = ['--gta-bg', '--gta-text', '--gta-text-dim', '--gta-line', '--gta-accent', '--gta-accent-ink', '--gta-warn', '--gta-font-ui', '--gta-font-title'];

afterEach(() => {
  for (const name of VARIABLES) document.documentElement.style.removeProperty(name);
});

describe('gtaMermaid', () => {
  it('uses theme base, dark mode and the style font', () => {
    const look = gtaMermaid();
    expect(look.theme).toBe('base');
    expect(look.themeVariables?.darkMode).toBe(true);
    expect(look.fontFamily).toContain('Barlow');
    expect(look.themeVariables?.fontFamily).toBe(look.fontFamily);
  });

  it('falls back to the GTA V tokens without set variables', () => {
    const look = gtaMermaid();
    expect(look.themeVariables?.background).toBe('#07050c');
    expect(look.themeVariables?.primaryColor).toBe('#000000');
    expect(look.themeVariables?.primaryTextColor).toBe('#ffffff');
    expect(look.themeVariables?.primaryBorderColor).toBe('#65b4d4');
    expect(look.themeVariables?.nodeBorder).toBe('#65b4d4');
    expect(look.themeVariables?.lineColor).toBe('#ffffff');
    expect(look.themeCSS).toContain('#65b4d4');
    expect(look.themeCSS).toContain('Barlow Condensed');
  });

  it('takes the set --gta-* tokens (style and accent) into variables and themeCSS', () => {
    const style = document.documentElement.style;
    style.setProperty('--gta-accent', '#74c85a');
    style.setProperty('--gta-bg', '#010203');
    style.setProperty('--gta-text', '#e1e1e1');
    style.setProperty('--gta-font-ui', "'Arimo', sans-serif");
    style.setProperty('--gta-font-title', "'Michroma', sans-serif");
    const look = gtaMermaid();
    expect(look.themeVariables?.primaryBorderColor).toBe('#74c85a');
    expect(look.themeVariables?.clusterBorder).toBe('#74c85a');
    expect(look.themeVariables?.background).toBe('#010203');
    expect(look.themeVariables?.lineColor).toBe('#e1e1e1');
    expect(look.fontFamily).toBe("'Arimo', sans-serif");
    expect(look.themeCSS).toContain('#74c85a');
    expect(look.themeCSS).toContain("'Michroma', sans-serif");
    expect(look.themeCSS).not.toContain('#65b4d4');
  });

  it('styles nodes as black boxes, edges, labels and groups', () => {
    const css = gtaMermaid().themeCSS ?? '';
    expect(css).toContain('.node rect');
    expect(css).toContain('.node polygon');
    expect(css).toContain('.edgePath path');
    expect(css).toContain('.flowchart-link');
    expect(css).toContain('.edgeLabel');
    expect(css).toContain('.cluster rect');
    expect(css).toContain('.cluster-label');
    expect(css).toMatch(/\.node rect[^}]*fill: #000000/);
  });

  it('loads nothing external and does not move', () => {
    const css = gtaMermaid().themeCSS ?? '';
    expect(css).not.toMatch(/url\(|@import|https?:/);
    expect(css).not.toMatch(/animation|@keyframes|transition/);
  });

  it('is registered in the theme as mermaid', () => {
    expect(gtaTheme.mermaid).toBe(gtaMermaid);
  });
});
