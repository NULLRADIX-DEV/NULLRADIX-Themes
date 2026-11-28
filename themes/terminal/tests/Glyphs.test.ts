// Every glyph has a Nerd Font and a Unicode form; Nerd forms live in the private use area
import { describe, expect, it } from 'vitest';
import { GLYPHS, glyphFor } from '../src/glyphs.js';

const NAV = ['board', 'dashboard', 'inbox', 'sessions', 'questions', 'docs', 'search', 'guide', 'settings'];
const CORE = ['doc', 'plan', 'glossary', 'adr', 'file', 'folder', 'folderOpen', 'empty', 'edit', 'comment'];

describe('Terminal icons', () => {
  it('covers all navigation and core icons of the SDK', () => {
    for (const name of [...NAV, ...CORE]) {
      expect(GLYPHS.nerd).toHaveProperty(name);
      expect(GLYPHS.unicode).toHaveProperty(name);
    }
  });

  it('uses only private use area characters for Nerd Font (where the symbol font glyphs live)', () => {
    for (const glyph of Object.values(GLYPHS.nerd)) {
      const code = glyph.codePointAt(0)!;
      expect(code >= 0xe000 && code <= 0xf8ff || code >= 0xf0000).toBe(true);
    }
  });

  it('picks the form by the setting', () => {
    expect(glyphFor('docs', 'nerd')).toBe('\u{f405}');
    expect(glyphFor('docs', 'unicode')).toBe('≡');
    expect(glyphFor('docs', 'off')).toBeNull();
  });
});
