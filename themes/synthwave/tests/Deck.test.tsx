// @vitest-environment jsdom
// Deck bar: VU meter for Claude usage and the ON AIR sign for the live connection
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ThemeHostProvider, type ThemeHost, type UsageState } from '@nullradix/theme-sdk';
import { litSegments, VuMeter } from '../src/VuMeter.js';
import { OnAir } from '../src/OnAir.js';
import { SynthShell } from '../src/SynthShell.js';

afterEach(cleanup);

const OFF: UsageState = { enabled: false, available: false, reason: null, fiveHour: null, sevenDay: null };

function fakeHost(usage: UsageState = OFF): ThemeHost {
  const parts = {
    search: <button type="button">part-search</button>,
    boardSwitcher: <span>part-board</span>,
    usage: <span>part-usage</span>,
    navItems: {},
    outlet: <span>part-page</span>,
    connection: <span>part-banner</span>,
    status: <span className="live">part-status</span>,
  };
  return {
    nav: [],
    boards: { current: null, projects: [], boards: [], loading: false, choose: vi.fn() },
    usage,
    settings: { values: null, loading: true, update: vi.fn(async () => {}) },
    themeSettings: { values: {}, loading: false, set: vi.fn(async () => {}) },
    colorScheme: { scheme: 'dark', themeId: 'synthwave', mode: 'synthwave' },
    navigate: vi.fn(),
    openSearch: vi.fn(),
    parts,
  };
}

function usage(percent: number): UsageState {
  return {
    enabled: true,
    available: true,
    reason: null,
    fiveHour: { percent, resetsAt: '2026-11-10T15:30:00' },
    sevenDay: { percent: 20, resetsAt: null },
  };
}

function renderWith(node: React.ReactNode, host = fakeHost()) {
  return render(<ThemeHostProvider value={host}>{node}</ThemeHostProvider>);
}

describe('litSegments', () => {
  it.each([
    [0, 0],
    [1, 1],
    [45, 5],
    [80, 10],
    [100, 12],
    [140, 12],
  ])('%i %% gives %i lit segments', (percent, lit) => {
    expect(litSegments(percent)).toBe(lit);
  });
});

describe('VU meter', () => {
  it.each([
    [0, 0],
    [45, 5],
    [80, 10],
    [100, 12],
  ])('at %i %% shows %i of 12 segments lit', (percent, lit) => {
    renderWith(<VuMeter />, fakeHost(usage(percent)));
    const meter = screen.getByRole('meter', { name: 'Claude usage 5 hours' });
    expect(meter.getAttribute('aria-valuenow')).toBe(String(percent));
    expect(meter.querySelectorAll('i')).toHaveLength(12);
    expect(meter.querySelectorAll('i[data-on]')).toHaveLength(lit);
    expect(meter.querySelectorAll('i[data-zone="warn"]')).toHaveLength(2);
    expect(meter.querySelectorAll('i[data-zone="peak"]')).toHaveLength(2);
  });

  it('names the reset time in the title', () => {
    renderWith(<VuMeter />, fakeHost(usage(45)));
    const meter = screen.getByRole('meter', { name: 'Claude usage 5 hours' });
    expect(meter.getAttribute('title')).toContain('15:30');
  });

  it('shows the 7-day window as a second row', () => {
    renderWith(<VuMeter />, fakeHost(usage(45)));
    expect(screen.getByRole('meter', { name: 'Claude usage 7 days' }).getAttribute('aria-valuenow')).toBe('20');
  });

  it('renders nothing when usage is disabled', () => {
    const { container } = renderWith(<VuMeter />, fakeHost({ ...usage(45), enabled: false }));
    expect(container.innerHTML).toBe('');
  });

  it('shows no meter without values, only the reason', () => {
    renderWith(<VuMeter />, fakeHost({ ...OFF, enabled: true, reason: 'no account' }));
    expect(screen.queryByRole('meter')).toBeNull();
    expect(screen.getByTitle('no account').textContent).toBe('VU –');
  });
});

describe('ON AIR sign', () => {
  it('wraps the host connection dot and the text', () => {
    renderWith(<OnAir />);
    const sign = document.querySelector('.synth-onair') as HTMLElement;
    expect(sign.querySelector('.live')?.textContent).toBe('part-status');
    expect(sign.querySelector('.synth-onair-text')?.textContent).toBe('ON AIR');
    expect(sign.querySelector('.synth-onair-text')?.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('Deck bar of the shell', () => {
  it('contains the VU meter and the sign', () => {
    renderWith(<SynthShell pid="p1" nav={null} content={<main>page</main>} parts={fakeHost().parts} />, fakeHost(usage(45)));
    const deck = document.querySelector('footer.synth-deck') as HTMLElement;
    expect(deck.querySelector('.synth-vu[role="meter"]')).toBeTruthy();
    expect(deck.querySelector('.synth-onair')).toBeTruthy();
  });
});
