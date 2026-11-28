// Checks each Claude theme in themes/<id>/claude/: layout, kit copies, colours, scenes, register
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { describe, expect, it, vi } from 'vitest';

// @ts-expect-error plain JavaScript without types
import { claudeThemes, defaultsOf, expectedFiles } from '../../../scripts/sync-claude-kit.mjs';
import { checkColors, makeColors } from '../make-colors.js';
import type { NullradixLook, NullradixSettings } from '../nullradix-look';

const ROOT = resolve(import.meta.dirname, '../../..');
/** Maximum scene length (SvgProps.source) */
const MAX_SCENE = 131072;

type Spec = { type: 'boolean'; default: boolean } | { type: 'select'; default: string; options: { value: string }[] };
type Manifest = { id: string; colorScheme: 'light' | 'dark'; settingsSchema?: Record<string, Spec> };
type LookModule = { CLAUDE_SETTINGS: readonly string[]; lookFor: (settings: NullradixSettings) => NullradixLook };

const themes: { dir: string; manifest: Manifest }[] = claudeThemes(ROOT);

/** All combinations of the keys the Claude theme reads; other settings stay default */
function combinations(manifest: Manifest, keys: readonly string[]): NullradixSettings[] {
  const schema = manifest.settingsSchema ?? {};
  let combos: Record<string, string | boolean>[] = [defaultsOf(schema)];
  for (const key of keys) {
    const spec = schema[key];
    if (!spec) throw new Error(`CLAUDE_SETTINGS names ${key}, settingsSchema does not`);
    const values = spec.type === 'boolean' ? [false, true] : spec.options.map((option) => option.value);
    combos = combos.flatMap((combo) => values.map((value) => ({ ...combo, [key]: value })));
  }
  return combos;
}

function label(settings: NullradixSettings): string {
  return Object.entries(settings).map(([key, value]) => `${key}=${value}`).join(' ') || 'default';
}

async function importHooks<T>(dir: string, file: string): Promise<T> {
  return (await import(pathToFileURL(join(dir, 'claude', 'hooks', file)).href)) as T;
}

it('at least one theme ships a Claude theme', () => {
  expect(themes.length).toBeGreaterThan(0);
});

describe.each(themes.map((theme) => [theme.manifest.id, theme] as const))('Claude theme %s', (_id, { dir, manifest }) => {
  it('has hooks.json with register.tsx as its only module', () => {
    const hooks = JSON.parse(readFileSync(join(dir, 'claude', 'hooks', 'hooks.json'), 'utf8'));
    expect(hooks).toEqual({ modules: ['./register.tsx'] });
    expect(existsSync(join(dir, 'claude', 'hooks', 'register.tsx'))).toBe(true);
    expect(existsSync(join(dir, 'claude', 'hooks', 'look.ts'))).toBe(true);
  });

  it('carries the kit and the defaults unchanged (fix with node scripts/sync-claude-kit.mjs)', () => {
    for (const [name, content] of expectedFiles(ROOT, manifest) as Map<string, string>) {
      expect(readFileSync(join(dir, 'claude', 'hooks', name), 'utf8'), name).toBe(content);
    }
  });

  it('every variant paints in Claude Desktop, only in the colour scheme of the theme', async () => {
    const { CLAUDE_SETTINGS, lookFor } = await importHooks<LookModule>(dir, 'look.ts');
    for (const settings of combinations(manifest, CLAUDE_SETTINGS)) {
      const look = lookFor(settings);
      expect(look.colors.only, label(settings)).toBe(manifest.colorScheme);
      const { theme, problems } = makeColors(look.colors);
      expect(problems.filter((line) => line.startsWith("Desktop won't paint")), label(settings)).toEqual([]);
      expect(checkColors(theme).filter((line) => line.startsWith("Desktop won't paint")), label(settings)).toEqual([]);
    }
  });

  it('every scene is a standalone SVG without scripts or external URLs', async () => {
    const { CLAUDE_SETTINGS, lookFor } = await importHooks<LookModule>(dir, 'look.ts');
    for (const settings of combinations(manifest, CLAUDE_SETTINGS)) {
      const scene = lookFor(settings).scene;
      if (!scene) continue;
      const where = label(settings);
      expect(scene.svg.length, where).toBeLessThanOrEqual(MAX_SCENE);
      expect(scene.svg.trimStart().startsWith('<svg'), where).toBe(true);
      expect(scene.svg, where).toMatch(/viewBox="/);
      expect(scene.svg, where).toMatch(/preserveAspectRatio="xMidYMid slice"/);
      expect(scene.svg, where).not.toMatch(/<script|on[a-z]+="|<foreignObject|<image/i);
      expect(scene.svg.replaceAll('http://www.w3.org/', ''), where).not.toMatch(/https?:|\/\//);
      expect(scene.alt.trim().length, where).toBeGreaterThan(0);
      if (scene.glass?.tint !== undefined) expect(scene.glass.tint, where).toMatch(/^(#[0-9a-f]{6}|rgba?\()/i);
    }
  });

  it('register sets the look on session start and draws the scene only on desktop and mobile', async () => {
    const { lookFor } = await importHooks<LookModule>(dir, 'look.ts');
    const look = lookFor(defaultsOf(manifest.settingsSchema));
    const { register } = await importHooks<{ register: (on: unknown) => void }>(dir, 'register.tsx');

    const hooks: Record<string, (...args: unknown[]) => unknown> = {};
    register((event: string, matcherOrHook: unknown, hook?: unknown) => {
      hooks[event] = (hook ?? matcherOrHook) as (...args: unknown[]) => unknown;
    });

    const set = vi.fn(async () => ({ isDrawn: true }));
    const next = vi.fn(async () => ({}));
    await hooks['session.start']({ theme: { set } }, { cwd: '/' }, next);
    expect(set).toHaveBeenCalledTimes(1);
    const args = (set.mock.calls[0] as unknown[])[0] as { colors: unknown; backdrop?: { scene: string } };
    expect(args.colors).toEqual(makeColors(look.colors).theme);
    expect(next).toHaveBeenCalled();

    if (!look.scene) {
      expect(args.backdrop).toBeUndefined();
      expect(hooks['ui.render']).toBeUndefined();
      return;
    }
    expect(args.backdrop?.scene).toBe('nullradix');
    const Svg = () => null;
    const $ = { ui: { resolve: () => ({ Svg }) } };
    const drawn = hooks['ui.render']($, { surface: 'desktop', props: { scene: 'nullradix' } }, next) as {
      props: { source: string; alt: string };
    };
    expect(drawn.props.source).toBe(look.scene.svg);
    const passed = vi.fn(() => 'engine');
    expect(hooks['ui.render']($, { surface: 'terminal', props: { scene: 'nullradix' } }, passed)).toBe('engine');
    expect(hooks['ui.render']($, { surface: 'desktop', props: { scene: 'other' } }, passed)).toBe('engine');
  });
});
