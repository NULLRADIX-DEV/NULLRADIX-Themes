// Reads host and theme classes and the styled selectors of a theme.css for the host selector tests
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Env variable with the path of a NULLRADIX-Harness checkout; its web UI is in web/src */
export const HARNESS_ENV = 'NULLRADIX_HARNESS';

/** web/src of the harness checkout from the env, undefined when the variable is not set */
export function harnessWeb(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const root = env[HARNESS_ENV]?.trim();
  return root ? join(root, 'web', 'src') : undefined;
}

/** Classes known to some markup: exact names and prefixes of names built as `prefix-${value}` */
export interface ClassSet {
  names: Set<string>;
  prefixes: Set<string>;
}

export const stripComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '');
const norm = (text: string) => text.replace(/"/g, "'").replace(/\s+/g, ' ').trim();
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function sourceFiles(dir: string, pattern: RegExp): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((file) => pattern.test(file) && !/\.test\.tsx?$/.test(file) && !/(^|[\\/])(test|tests|node_modules|dist)[\\/]/.test(file))
    .map((file) => readFileSync(join(dir, file), 'utf8'));
}

// String contents; template ${...} parts become spaces or prefix markers, their strings count too
export function literals(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/(['"`])((?:(?!\1)[^\\\n]|\\.)*)\1/g)) {
    out.push(
      m[2]!.replace(/\$\{([^}]*)\}/g, (_whole, inner: string, at: number, all: string) => {
        for (const q of inner.matchAll(/(['"])((?:(?!\1)[^\\\n])*)\1/g)) out.push(q[2]!);
        return all[at - 1] === '-' ? '${' : ' ';
      }),
    );
  }
  return out;
}

// The value of each className: a string, or the expression in braces up to the matching brace
export function classValues(source: string): string[] {
  const values: string[] = [];
  for (const m of source.matchAll(/className=/g)) {
    const start = m.index + m[0].length;
    if (source[start] === '"') values.push(source.slice(start, source.indexOf('"', start + 1) + 1));
    else if (source[start] === '{') {
      let depth = 0;
      let end = start;
      for (; end < source.length; end++) {
        if (source[end] === '{') depth++;
        else if (source[end] === '}' && --depth === 0) break;
      }
      values.push(source.slice(start + 1, end));
    }
  }
  return values;
}

function addWords(set: ClassSet, texts: Iterable<string>) {
  for (const text of texts) {
    for (const m of text.matchAll(/[A-Za-z_][\w-]*/g)) set.names.add(m[0]);
    for (const m of text.matchAll(/([A-Za-z_][\w-]*-)\$\{/g)) set.prefixes.add(m[1]!);
  }
}

/** Host classes: className values of the web UI and the classes its own stylesheets define */
export function hostClasses(web: string): ClassSet {
  const set: ClassSet = { names: new Set(), prefixes: new Set() };
  for (const css of sourceFiles(web, /\.css$/)) for (const m of stripComments(css).matchAll(/\.([A-Za-z_][\w-]*)/g)) set.names.add(m[1]!);
  for (const source of sourceFiles(web, /\.tsx?$/)) {
    addWords(set, classValues(source).flatMap(literals));
    // class maps such as the variants of Button
    for (const m of source.matchAll(/_CLASS\b[^=]*=\s*\{[^}]*\}/g)) addWords(set, literals(m[0]));
  }
  return set;
}

/** Classes of a theme's own code: every word of a string below src/ */
export function ownClasses(themeDir: string): ClassSet {
  const set: ClassSet = { names: new Set(), prefixes: new Set() };
  const src = join(themeDir, 'src');
  if (existsSync(src)) addWords(set, sourceFiles(src, /\.tsx?$/).flatMap(literals));
  return set;
}

export function knows(sets: ClassSet[], name: string): boolean {
  return sets.some((set) => set.names.has(name) || [...set.prefixes].some((prefix) => name.startsWith(prefix)));
}

// Parts of a selector list; only commas outside of brackets split
export function topLevel(selector: string): string[] {
  const parts = [''];
  let depth = 0;
  for (const ch of selector) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) parts.push('');
    else parts[parts.length - 1] += ch;
  }
  return parts.map(norm).filter(Boolean);
}

/** Selectors of all rules with declarations, at-rule preludes and keyframe steps left out */
export function selectors(css: string): string[] {
  return [...stripComments(css).matchAll(/([^{};]+)\{([^{}]*)\}/g)]
    .filter((m) => m[2]!.trim() !== '' && !m[1]!.trim().startsWith('@') && !/^(from|to|[\d.]+%)(\s*,|$)/.test(m[1]!.trim()))
    .flatMap((m) => topLevel(m[1]!));
}

/** Class names in the selectors of a stylesheet */
export function cssClasses(css: string): Set<string> {
  const names = new Set<string>();
  for (const selector of selectors(css)) {
    for (const m of selector.replace(/\[[^\]]*\]/g, '').matchAll(/\.([A-Za-z_][\w-]*)/g)) names.add(m[1]!);
  }
  return names;
}

/** The selector without the theme root and its own state attributes, such as [data-gta-style='sa'] */
export function withoutRoot(selector: string, id: string): string {
  const root = new RegExp(`^(:root)?\\[data-theme-mode='${escape(id)}'\\](\\[[^\\]]*\\]|:not\\(\\[[^\\]]*\\]\\))*\\s*`);
  return norm(selector).replace(root, '');
}

// An ancestor before the match (a combinator outside brackets) means the rule styles a special case
function nested(prefix: string): boolean {
  let depth = 0;
  for (const ch of prefix) {
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (depth === 0 && /[\s>+~]/.test(ch)) return true;
  }
  return false;
}

/** A rule starts with the selector (also in an :is() list), not as part of a longer name or under an ancestor */
export function covered(rules: string[], selector: string): boolean {
  const pattern = new RegExp(`(^|[\\s,(])${escape(norm(selector))}(?![\\w-])`, 'g');
  return rules.some((rule) => [...rule.matchAll(pattern)].some((m) => !nested(rule.slice(0, m.index + m[1]!.length))));
}

/** Class names of a selector, without those in :not() */
export function selectorClasses(selector: string): string[] {
  const bare = selector.replace(/\[[^\]]*\]/g, '').replace(/:not\((?:[^()]|\([^()]*\))*\)/g, '');
  return [...bare.matchAll(/\.([A-Za-z_][\w-]*)/g)].map((m) => m[1]!);
}
