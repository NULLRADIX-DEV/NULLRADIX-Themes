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

/** True when the env marks a CI run: any value except empty, 0 and false */
export function isCi(env: NodeJS.ProcessEnv = process.env): boolean {
  return !['', '0', 'false'].includes((env['CI'] ?? '').trim().toLowerCase());
}

/** Classes of one className value: exact names and prefixes of names built as `prefix-${value}` */
export interface ClassGroup {
  names: Set<string>;
  prefixes: Set<string>;
}

/** Classes known to some markup, all of them and per className value */
export interface ClassSet extends ClassGroup {
  groups: ClassGroup[];
}

export const stripComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '');
export const norm = (text: string) => text.replace(/"/g, "'").replace(/\s+/g, ' ').trim();
export const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Code without comments: quotes in a comment must not pair up with the strings of the code
function withoutCodeComments(source: string): string {
  return source.replace(/(['"`])(?:(?!\1)[^\\\n]|\\.)*\1|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (all) => (all[0] === '/' ? ' ' : all));
}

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

// Each className with its value: a string, or the expression in braces up to the matching brace
function classProps(source: string): { value: string; tag: string }[] {
  const props: { value: string; tag: string }[] = [];
  for (const m of source.matchAll(/className=/g)) {
    const start = m.index + m[0].length;
    let value: string | undefined;
    if (source[start] === '"') value = source.slice(start, source.indexOf('"', start + 1) + 1);
    else if (source[start] === '{') {
      let depth = 0;
      let end = start;
      for (; end < source.length; end++) {
        if (source[end] === '{') depth++;
        else if (source[end] === '}' && --depth === 0) break;
      }
      value = source.slice(start + 1, end);
    }
    const tag = /^<([A-Za-z][\w.]*)/.exec(source.slice(source.lastIndexOf('<', m.index)));
    if (value !== undefined) props.push({ value, tag: tag?.[1] ?? '' });
  }
  return props;
}

/** The value of each className: a string, or the expression in braces up to the matching brace */
export const classValues = (source: string): string[] => classProps(source).map((prop) => prop.value);

const newGroup = (): ClassGroup => ({ names: new Set(), prefixes: new Set() });

function addWords(group: ClassGroup, texts: Iterable<string>) {
  for (const text of texts) {
    for (const m of text.matchAll(/[A-Za-z_][\w-]*/g)) group.names.add(m[0]);
    for (const m of text.matchAll(/([A-Za-z_][\w-]*-)\$\{/g)) group.prefixes.add(m[1]!);
  }
}

// Strings behind a className built from a variable: its declaration, unions and class maps
function dynamicParts(value: string, source: string): string[] {
  const ids = [...value.matchAll(/(?:^\s*|\$\{\s*)(?!className\b)([A-Za-z_]\w*)\s*(?:[.[}]|$)/g)].map((m) => m[1]!);
  if (ids.length === 0) return [];
  const parts = [...source.matchAll(/\btype\s+\w+\s*=[^;]*;|\b\w*_CLASS(?:ES)?\b[^=;]*=\s*\{[^}]*\}/g)].map((m) => m[0]);
  for (const id of ids) parts.push(...[...source.matchAll(new RegExp(`\\b(?:const|let|var)\\s+${id}\\b[^;]*;`, 'g'))].map((m) => m[0]));
  return parts;
}

// One group per className value; a value that passes className on takes what callers hand in
export function markupClasses(files: string[], data: Record<string, string[]> = {}): ClassSet {
  const set: ClassSet = { ...newGroup(), groups: [] };
  const sources = files.map(withoutCodeComments);
  const handed = new Map<string, ClassGroup>();
  for (const source of sources) {
    for (const prop of classProps(source)) {
      if (/^[A-Z]/.test(prop.tag)) addWords(handed.get(prop.tag) ?? handed.set(prop.tag, newGroup()).get(prop.tag)!, literals(prop.value));
    }
  }
  const groups = sources.flatMap((source) =>
    classValues(source).map((value) => {
      const group = newGroup();
      addWords(group, literals(value));
      const parts = dynamicParts(value, source);
      addWords(group, parts.flatMap(literals));
      if (group.names.size > 0 && /\bclassName\b/.test(`${value} ${parts.filter((part) => /^(const|let|var)/.test(part)).join(' ')}`)) {
        for (const [, name] of source.matchAll(/\bfunction\s+([A-Z]\w*)/g)) addWords(group, handed.get(name!)?.names ?? []);
      }
      return group;
    }),
  );
  for (const [base, values] of Object.entries(data)) {
    const group = newGroup();
    addWords(group, [base, ...values]);
    groups.push(group);
  }
  for (const group of groups) {
    set.groups.push(group);
    group.names.forEach((name) => set.names.add(name));
    group.prefixes.forEach((prefix) => set.prefixes.add(prefix));
  }
  return set;
}

/** Values of a string union in the generated API types, such as DiffLineKindDto */
export function unionValues(web: string, type: string): string[] {
  const text = readFileSync(join(web, 'shared', 'api', 'schema.ts'), 'utf8');
  const union = new RegExp(`\\b${escape(type)}:\\s*((?:"[\\w-]+"\\s*\\|?\\s*)+);`).exec(text);
  if (!union) throw new Error(`${type} is not a string union in the API types of the web UI`);
  return [...union[1]!.matchAll(/"([\w-]+)"/g)].map((m) => m[1]!);
}

/** Host classes: className values of the web UI and the classes its own stylesheets define */
export function hostClasses(web: string, data: Record<string, string[]> = {}): ClassSet {
  const set = markupClasses(sourceFiles(web, /\.tsx?$/), data);
  for (const css of sourceFiles(web, /\.css$/)) for (const m of stripComments(css).matchAll(/\.([A-Za-z_][\w-]*)/g)) set.names.add(m[1]!);
  return set;
}

/** Classes of a theme's own code: the className values below src/ */
export function ownClasses(themeDir: string): ClassSet {
  const src = join(themeDir, 'src');
  return markupClasses(existsSync(src) ? sourceFiles(src, /\.tsx?$/) : []);
}

export function knows(sets: ClassGroup[], name: string): boolean {
  return sets.some((set) => set.names.has(name) || [...set.prefixes].some((prefix) => name.startsWith(prefix)));
}

/** Whether one className value carries all classes of a compound such as btn and primary */
export function knowsTogether(sets: ClassSet[], names: string[]): boolean {
  return sets.some((set) => set.groups.some((group) => names.every((name) => knows([group], name))));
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

/** The selector without the theme root and its state attributes such as data-gta-style */
export function withoutRoot(selector: string, id: string): string {
  const root = new RegExp(`^(:root)?\\[data-theme-mode='${escape(id)}'\\](\\[[^\\]]*\\]|:not\\(\\[[^\\]]*\\]\\))*\\s*`);
  return norm(selector).replace(root, '');
}

// A combinator before the match means the rule is a special case under an ancestor
export function nested(prefix: string): boolean {
  let depth = 0;
  for (const ch of prefix) {
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (depth === 0 && /[\s>+~]/.test(ch)) return true;
  }
  return false;
}

/** A rule starts with the selector, also inside :is, and not under an ancestor */
export function covered(rules: string[], selector: string): boolean {
  const pattern = new RegExp(`(^|[\\s,(])${escape(norm(selector))}(?![\\w-])`, 'g');
  return rules.some((rule) => [...rule.matchAll(pattern)].some((m) => !nested(rule.slice(0, m.index + m[1]!.length))));
}

// Selector without attributes, :not and pseudo class names: .a:hover.b stays one run
function plain(selector: string): string {
  return selector
    .replace(/\[[^\]]*\]/g, '')
    .replace(/:not\((?:[^()]|\([^()]*\))*\)/g, '')
    .replace(/::?[A-Za-z-]+(?!\(|[A-Za-z-])/g, '');
}

/** Class names of a selector, without those under :not */
export function selectorClasses(selector: string): string[] {
  return [...plain(selector).matchAll(/\.([A-Za-z_][\w-]*)/g)].map((m) => m[1]!);
}

/** Classes of a selector that sit on one element, such as btn and primary in .btn.primary */
export function compounds(selector: string): string[][] {
  return [...plain(selector).matchAll(/(?:\.[A-Za-z_][\w-]*){2,}/g)].map((m) => m[0].slice(1).split('.'));
}
