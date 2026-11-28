// @vitest-environment jsdom
// Wordmarks: outlined paths as SVG in the text color; an image with a label, decorative without
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Wordmark } from '../src/shared/Wordmark.js';
import { WORDMARKS, type WordmarkName } from '../src/shared/wordmarks.js';

afterEach(cleanup);

const NAMES: WordmarkName[] = ['nullradix', 'missionPassed', 'missionPassedSa', 'respect', 'wasted', 'busted', 'alert'];

describe('Wordmarks', () => {
  it('knows exactly the marks of both previews, shared entries only once', () => {
    expect(Object.keys(WORDMARKS).sort()).toEqual([...NAMES].sort());
    expect(WORDMARKS.nullradix.box).toEqual([2, -80, 413, 80]);
    expect(WORDMARKS.missionPassed.box).toEqual([2, -80, 663, 100]);
    expect(WORDMARKS.missionPassedSa.box).toEqual([2, -80, 690, 100]);
    expect(WORDMARKS.nullradix.d.startsWith('M49.3 0L49.3 -55.8')).toBe(true);
  });

  it.each(NAMES)('%s renders the path with a padded viewBox', (name) => {
    const { container } = render(<Wordmark name={name} />);
    const svg = container.querySelector('svg')!;
    const [x, y, w, h] = WORDMARKS[name].box;
    expect(svg.getAttribute('viewBox')).toBe(`${x - 9} ${y - 9} ${w + 18} ${h + 18}`);
    expect(svg.querySelector('path')?.getAttribute('d')).toBe(WORDMARKS[name].d);
    expect(svg.getAttribute('fill')).toBe('currentColor');
    expect(svg.getAttribute('class')).toBe('gta-wordmark');
    expect(svg.getAttribute('data-wordmark')).toBe(name);
  });

  it('is hidden from screen readers without a label', () => {
    const { container } = render(<Wordmark name="wasted" />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.hasAttribute('role')).toBe(false);
    expect(svg.hasAttribute('aria-label')).toBe(false);
  });

  it('with a label it is a named image and keeps its own classes', () => {
    render(<Wordmark name="nullradix" label="NULLRADIX" className="gta-logo" />);
    const svg = screen.getByRole('img', { name: 'NULLRADIX' });
    expect(svg.hasAttribute('aria-hidden')).toBe(false);
    expect(svg.getAttribute('class')).toBe('gta-wordmark gta-logo');
  });
});
