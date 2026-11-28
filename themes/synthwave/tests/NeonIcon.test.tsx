// @vitest-environment jsdom
// Neon icons for the NavIcon and Icon slots: line SVG in currentColor, hidden from screen readers
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import type { IconName, NavIconName } from '@nullradix/theme-sdk';
import { NeonIcon } from '../src/NeonIcon.js';

afterEach(cleanup);

const NAV: NavIconName[] = ['board', 'dashboard', 'inbox', 'sessions', 'questions', 'docs', 'search', 'guide', 'settings'];
const ICONS: IconName[] = ['doc', 'plan', 'glossary', 'adr', 'file', 'folder', 'folderOpen', 'empty', 'edit', 'comment'];

describe('NeonIcon', () => {
  it.each([...NAV, ...ICONS])('returns an aria-hidden SVG with at least one path for "%s"', (name) => {
    const { container } = render(<NeonIcon name={name} />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg!.getAttribute('aria-hidden')).toBe('true');
    expect(svg!.querySelectorAll('path').length).toBeGreaterThan(0);
    expect(svg!.getAttribute('stroke')).toBe('currentColor');
  });

  it('the empty state shows "NO SIGNAL"', () => {
    const { container } = render(<NeonIcon name="empty" />);
    expect(container.querySelector('svg.synth-empty')?.textContent).toContain('NO SIGNAL');
  });

  it('unknown names render nothing', () => {
    const { container } = render(<NeonIcon name={'doesnotexist' as IconName} />);
    expect(container.innerHTML).toBe('');
  });
});
