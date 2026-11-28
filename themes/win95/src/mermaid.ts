import type { MermaidLook } from '@nullradix/theme-sdk';

// Win95 Mermaid look: silver nodes with a drop shadow like raised buttons; colours from theme.css
export function win95Mermaid(): MermaidLook {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  const [face, field, shadow, dark, tooltip, navy] = ['--w95-face', '--w95-field', '--w95-shadow', '--w95-dark', '--w95-tooltip', '--w95-navy'].map(v);
  return {
    theme: 'base',
    themeVariables: {
      // No quotes: Mermaid puts the font name in an SVG attribute to measure labels, quotes break it
      fontFamily: v('--font-sans').replace(/['"]/g, ''), fontSize: '12px', background: field,
      primaryColor: face, primaryBorderColor: shadow, primaryTextColor: dark, mainBkg: face, nodeBorder: shadow,
      secondaryColor: face, secondaryBorderColor: shadow, tertiaryColor: field, tertiaryBorderColor: shadow,
      lineColor: dark, textColor: dark, titleColor: dark, edgeLabelBackground: face,
      clusterBkg: field, clusterBorder: shadow, noteBkgColor: tooltip, noteBorderColor: dark, noteTextColor: dark,
      actorBkg: face, actorBorder: shadow, actorTextColor: dark, signalColor: dark, signalTextColor: dark, labelBoxBkgColor: face,
    },
    // Labels sit in <p>; without a set size the page's paragraph font overflows the measured boxes
    themeCSS: `
      foreignObject p { margin: 0; font-size: 12px; line-height: 1.35; }
      .node rect, .node polygon, .node circle, .node ellipse, .node path, rect.actor, .note { filter: drop-shadow(1px 1px 0 ${dark}); }
      .cluster rect { rx: 0; ry: 0; }
      .cluster-label, .cluster-label span, .cluster text { color: ${navy}; fill: ${navy}; font-weight: 700; }
      .edgeLabel, .edgeLabel p, .edgeLabel rect { background-color: ${face}; fill: ${face}; }
    `,
  };
}
