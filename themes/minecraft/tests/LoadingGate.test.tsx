// @vitest-environment jsdom
// Loading gate: progress, shell CSS variables at ready, notice when offline; the page stays usable
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LoadingGate } from '../src/LoadingGate.js';
import { MINECRAFT_ENTRIES, type MinecraftResources } from '../src/resources.js';

afterEach(cleanup);

const base: MinecraftResources = { phase: 'entries', done: 3, total: 9, urls: {}, soundUrls: {}, error: null, retry: () => {} };
const page = <button type="button">Page</button>;

describe('LoadingGate', () => {
  it('shows the progress and the page while loading', () => {
    render(<LoadingGate resources={base}>{page}</LoadingGate>);
    const loading = screen.getByTestId('mc-loading');
    expect(loading.textContent).toContain('Loading Minecraft resources… 3/9');
    const bar = loading.querySelector('progress')!;
    expect(bar.value).toBe(3);
    expect(bar.max).toBe(9);
    expect(screen.getByRole('button', { name: 'Page' })).toBeTruthy();
  });

  it('sets the CSS variables to the proxy URLs at ready', () => {
    const urls = Object.fromEntries(MINECRAFT_ENTRIES.map((e, i) => [e, `/api/themes/minecraft/fetch?i=${i}`]));
    render(<LoadingGate resources={{ ...base, phase: 'ready', done: 9, urls }}>{page}</LoadingGate>);
    expect(screen.queryByTestId('mc-loading')).toBeNull();
    const shell = screen.getByTestId('mc-shell');
    expect(shell.style.getPropertyValue('--mc-font-atlas')).toBe('url("/api/themes/minecraft/fetch?i=0")');
    expect(shell.style.getPropertyValue('--mc-button')).toBe('url("/api/themes/minecraft/fetch?i=1")');
    expect(shell.style.getPropertyValue('--mc-button-highlighted')).toBe('url("/api/themes/minecraft/fetch?i=2")');
    expect(shell.style.getPropertyValue('--mc-panorama-0')).toBe('url("/api/themes/minecraft/fetch?i=3")');
    expect(shell.style.getPropertyValue('--mc-panorama-5')).toBe('url("/api/themes/minecraft/fetch?i=8")');
    expect(shell.style.getPropertyValue('--mc-hotbar')).toBe('url("/api/themes/minecraft/fetch?i=9")');
    expect(shell.style.getPropertyValue('--mc-hotbar-selection')).toBe('url("/api/themes/minecraft/fetch?i=10")');
  });

  it('offline: notice with "Try again", the page stays usable', () => {
    const retry = vi.fn();
    const onPage = vi.fn();
    render(
      <LoadingGate resources={{ ...base, phase: 'error', retry, error: { status: null, code: 'network', message: 'x', offline: true } }}>
        <button type="button" onClick={onPage}>
          Page
        </button>
      </LoadingGate>,
    );
    const error = screen.getByTestId('mc-error');
    expect(error.textContent).toContain(
      'No connection to Mojang. The resources are downloaded once on first start. Please check your internet connection and try again.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Page' }));
    expect(onPage).toHaveBeenCalledTimes(1);
  });

  it('on 403 the notice names the missing domain permission', () => {
    const message = 'Missing domain permission for Mojang in the manifest (permissions.network): piston-meta.mojang.com';
    render(
      <LoadingGate resources={{ ...base, phase: 'error', error: { status: 403, code: 'theme_fetch_forbidden', message, offline: false } }}>
        {page}
      </LoadingGate>,
    );
    expect(screen.getByTestId('mc-error').textContent).toContain(message);
  });
});
