// theme.css must style the main host selectors; the host source is not here, so only rules count
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..');

// Per group: selector as in a theme.css rule (without prefix); the name is for readable test output
const HOST: Record<string, Record<string, string>> = {
  basics: {
    button: '.btn',
    'primary button': '.btn.primary',
    'danger button': '.btn.danger',
    'disabled button': '.btn:disabled',
    'icon-only button': '.icon-btn',
    'link button': '.link-btn',
    'input field': 'input',
    'text area': 'textarea',
    'select list': 'select',
    'labeled field': '.field',
    checkbox: "input[type='checkbox']",
    switch: ".setting-control > input[type='checkbox']",
    'tab bar': '.tabs',
    tab: '.tab',
    'active tab': '.tab.on',
    'segmented control': '.segmented',
    'filter chip': '.fchip',
    label: '.tag',
    'state badge': '.badge',
    tooltip: '.info-pop',
    'chart tooltip': '.runs-tip',
    menu: '.doc-open-menu',
    'theme store menu': '.theme-install-menu',
    'picker popup': '.branch-combo-list',
    dialog: '.db-modal',
    'small dialog': '.db-dialog',
    backdrop: '.db-modal-backdrop',
    notice: '.banner',
    'success notice': '.notice-ok',
    'error message': '.field-error',
    'empty state': '.state.empty',
    'loading state': '.state.loading',
    'table header': 'th',
    key: 'kbd',
    'connection indicator': '.connection-slot',
    'page title': '.page-title',
    toolbar: '.filters',
  },
  markdown: {
    'markdown heading': '.markdown h2',
    'markdown code block': '.markdown pre',
    'markdown inline code': '.markdown :not(pre) > code',
    'markdown quote': '.markdown blockquote',
    'markdown table': '.markdown table',
    'markdown link': '.markdown a',
  },
  search: {
    search: '.search-dialog',
    'search field': '.search-dialog-input',
    hit: '.search-hit',
    'highlighted hit': '.search-hit.active',
    'hit group title': '.search-group-title',
    'search button': '.global-search',
  },
  board: {
    board: '.page.db-board',
    'board head': '.db-board-head',
    'column row': '.db-columns',
    column: '.db-column',
    'column head': '.db-column .column-head',
    'column dot': '.db-column .column-dot',
    'column counter': '.column-head .count',
    'empty column': '.column-empty',
    'locked column': '.db-column.locked',
    'drop area': '.db-column.drop',
    'blocked drop': '.db-column.drop-blocked',
    card: '.db-card',
    'card on hover': '.db-card:is(:hover, :focus-within)',
    'selected card': '.db-card:focus-within',
    'blocked card': '.db-card:has(.badge.blocked)',
    'waiting card': '.db-card.is-waiting',
    'card while dragging': '.db-card:active',
    'card number': '.card-id',
    'card title': '.card-title',
    'waiting hint': '.card-waiting',
    'progress bar': '.card-steps-bar',
    progress: '.card-steps-fill',
    'question badge on the card': '.db-card .badge.question',
    'planning badge on the card': '.db-card .badge.waiting',
    'new ticket button': '.db-fab-dot',
  },
  'ticket-panel': {
    'ticket panel': '.db-panel',
    'panel head': '.db-panel-head',
    title: '.db-title',
    fields: '.db-fields',
    'check field': '.db-field-check',
    sidebar: '.db-panel-side',
    'sidebar title': '.db-side-title',
    'tab bar': '.db-tablist',
    tab: ".db-tablist [role='tab']",
    'active tab': ".db-tablist [role='tab'].active",
    step: '.db-step',
    'done step': '.db-step.done',
    comment: '.db-entries > .entry',
    'timeline entry': '.tl-body',
    'timeline dot': '.tl-dot',
    dependency: '.dep',
    'open dependency': '.dep.is-open',
    'section title': '.db-drawer-title',
    review: '.db-review',
    'review diff': '.db-review-patch',
  },
  'my-tasks': {
    'page title': '.questions-head > h1',
    list: '.inbox-list',
    entry: '.inbox-row',
    'entry on hover': '.inbox-row:is(:hover, :focus-within)',
    'draggable entry': ".inbox-row[draggable='true']",
    'drop target while dragging': '.inbox-row.drop-target',
    'kind badge': '.badge.inbox-badge',
    title: '.inbox-title',
    number: '.inbox-id',
    detail: '.inbox-detail',
    'filter counter': '.tab-count',
  },
  dashboard: {
    dashboard: '.page.dashboard',
    'page title': '.dash-title > h1',
    head: '.dash-head',
    kpi: '.kpi',
    'kpi name': '.kpi-label',
    'kpi value': '.kpi-value',
    tile: '.dash-card',
    'tile title': '.dash-card h2',
    'bar chart': '.runs-plot',
    bar: '.runs-seg',
    legend: '.chart-legend .dot',
    ladder: '.ladder-bar',
    'abort reason': '.reason-track',
    obstacle: '.obstacle-count',
    'task group': '.todo-group',
    'group head': '.todo-head',
    'group counter': '.todo-count',
    task: '.todo-row',
    'task button': '.todo-action',
    'dashboard notice': '.dashboard-note',
    'note as side sheet': '.note-slide',
  },
  sessions: {
    group: '.card.group',
    'group head': '.group-head',
    session: '.session-row',
    'waiting session': '.session-row.waiting',
    'state dot': '.state-dot',
    'running session': '.state-dot.running',
    title: '.session-title',
    subagent: '.subagents li',
    'detail view': '.sheet.session-panel',
    'detail view head': '.sp-head',
    'session title': '.sheet-head.sp-head h2',
    input: '.tx-bubble',
    'tool call': '.tx-tool',
    'tool call head': '.tx-tool-head',
    output: '.tx-code',
    command: '.tx-command',
    thinking: '.tx-thinking-head',
    'system message': '.tx-system',
    'still running': '.tx-live-dot',
    'file list': '.fc-list',
    'run stat': '.ri-stat',
    'run values': '.ri-list',
  },
  questions: {
    'page head': '.qx-head',
    list: '.qx-list',
    question: '.qx-row',
    'new question': '.qx-row.fresh',
    'selected question': '.qx-row.current',
    title: '.qx-row-title',
    'selected question title': '.qx-title h2',
    references: '.qx-rail',
    button: '.qx-btn',
    chip: '.qx-chip',
    tab: '.qx-tab',
    'segmented control': '.qx-seg-tab',
    decision: '.qx-decide',
    'solution option': '.qx-option',
    'selected option': '.qx-option.on',
    'option title': '.qx-option-title',
    'custom answer': '.qx-custom',
    pros: '.qx-pc.pros .qx-pc-label',
    'decision made': '.qx-outcome',
    'follow-up question': '.qx-followup',
    'earlier research': '.qx-older',
  },
  docs: {
    workbench: '.docs-workbench',
    explorer: '.docs-explorer',
    'explorer head': '.docs-explorer-head',
    counter: '.docs-explorer-count',
    'board switcher': '.docs-boards-trigger',
    'board list': '.docs-boards-pop',
    'drag handle': '.docs-gutter',
    'tree row': '.doc-tree-row',
    'active document': '.doc-tree-row.on',
    'guide line': '.doc-tree-group::before',
    'new document': '.doc-tree-new',
    document: '.doc',
    path: '.doc-path',
    'tool column': '.doc-side',
    tool: '.doc-tool-title',
    'margin comments': '.doc-comments',
    comment: '.doc-comment-item',
    'comment quote': '.doc-comment-quote',
    'highlight in text': 'mark.doc-comment',
    'comment on hover': '.comment-hover',
    'selection popup': '.selection-popover',
    'popup button': '.selection-popover-trigger',
    'ticket at the heading': '.doc-ticket-chip',
    'edit section': '.section-editor',
    'edit heading button': '.heading-edit',
    'draft tile': '.draft-tile',
    'selected draft': '.draft-tile.is-active',
    'draft list': '.draft-tiles-pane',
    'ticket generation running': '.doc-job',
  },
  guide: {
    'jump links': '.guide-nav a',
    phase: '.phase-no',
    step: '.step',
    number: '.num',
    'step title': '.step-title',
    'step location': '.step-place',
    terms: '.terms dt',
    'expandable question': 'summary',
    intro: '.lead',
  },
  settings: {
    navigation: '.settings-nav',
    'navigation entry': '.settings-nav a',
    'active entry': '.settings-nav a.active',
    subnavigation: '.settings-subnav',
    'section title': '.settings-section-title h3',
    surface: '.settings-card',
    row: '.setting-row',
    'setting name': '.setting-title label',
    hint: '.setting-hint',
    'save status': '.save-status',
    footer: '.settings-footer',
    message: '.notice',
    'choice card': '.choice',
    'selected choice card': '.choice.selected',
    project: '.project-row',
    token: '.token-row',
    account: '.account-tile',
    telegram: '.tg-hero',
    'telegram card': '.tg-card',
    'save bar': '.tg-savebar',
    'dispatcher suggestion': '.suggestion-card',
    'dispatcher table': '.dispatch-row.head',
    'board database': '.provider-switch',
  },
  'theme-store': {
    'theme card': '.theme-card',
    'active theme': '.theme-card.active',
    preview: '.theme-preview',
    'current badge': '.theme-badge.current',
    feature: '.theme-chip',
    filter: '.theme-filter',
    'selected filter': ".theme-filter button[aria-pressed='true']",
    'empty list': '.theme-empty',
    'store head': '.theme-modal-head',
    'store card': '.store-card',
    'store preview': '.store-card-preview',
    'install button': '.store-card-btn',
    installed: '.store-card-btn.is-installed',
    version: '.store-card-version',
    'store status': '.store-status',
    'status pill': '.store-pill',
    'store search': '.store-search',
    'store row': '.store-row',
  },
  diff: {
    'diff line': '.diff-line',
    'added line': '.diff-add',
    'line sign': '.diff-sign',
    'line number': '.fd-num',
    hunk: '.fd-hunk-head',
    'file head': '.fc-head',
    'added in review': '.db-review-patch .add',
    'removed in review': '.db-review-patch .del',
    'hunk in review': '.db-review-patch .hunk',
    'file in review': '.db-review-path',
    'revision diff': '.revise-diff',
    'prompt diff': '.prompt-diff',
    command: '.code',
  },
  diagrams: {
    diagram: '.diagram',
    'fullscreen button': '.diagram-expand',
    'fullscreen bar': '.diagram-viewer-bar',
    dependencies: '.dep-graph-head',
    'dependency stage': '.dep-graph-stage',
    node: '.dep-graph-box',
    'node number': '.dep-graph-id',
    legend: '.dep-graph-legend',
    'feature chip': '.dep-graph-chip',
  },
  rest: {
    'full-page error': '.page > .state',
    'loading image': '.loader-n',
    'theme notice': '.theme-notice',
  },
};

const ROOT = ":root[data-theme='gta']";
const stripComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '');
const norm = (text: string) => text.replace(/"/g, "'").replace(/\s+/g, ' ').trim();
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Parts of a selector list: only commas outside parentheses split
function topLevel(selector: string): string[] {
  const parts = [''];
  let depth = 0;
  for (const ch of selector) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) parts.push('');
    else parts[parts.length - 1] += ch;
  }
  return parts.map(norm);
}

// All selectors of non-empty rules (no @-rules), without the theme and style prefix
function selectors(text: string): string[] {
  return [...stripComments(text).matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((m) => m[2]!.trim() !== '' && !m[1]!.trim().startsWith('@'))
    .flatMap((m) => topLevel(m[1]!))
    .map((s) => s.replace(/^:root\[data-theme='gta'\](:not\(\[data-gta-style='sa'\]\)|\[data-gta-style='sa'\])?/, '').trim());
}

// An ancestor before the match (top-level combinator) means the rule styles only a special case
function nested(prefix: string): boolean {
  let depth = 0;
  for (const ch of prefix) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if (depth === 0 && /[\s>+~]/.test(ch)) return true;
  }
  return false;
}

// The selector starts a rule (also in :is()), not as a longer name's prefix or under an ancestor
function covered(rules: string[], selector: string): boolean {
  const pattern = new RegExp(`(^|[\\s,(])${escape(norm(selector))}(?![\\w-])`, 'g');
  return rules.some((rule) => [...rule.matchAll(pattern)].some((m) => !nested(rule.slice(0, m.index + m[1]!.length))));
}

// Selectors from one style's section only (without its prefix)
const STYLE_PREFIX = { v: ":root[data-theme='gta']:not([data-gta-style='sa'])", sa: ":root[data-theme='gta'][data-gta-style='sa']" };
function styleSelectors(text: string, style: keyof typeof STYLE_PREFIX): string[] {
  const prefix = STYLE_PREFIX[style];
  return [...stripComments(text).matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((m) => m[2]!.trim() !== '')
    .flatMap((m) => topLevel(m[1]!))
    .filter((s) => s.startsWith(prefix) && !s.startsWith(`${prefix}[`))
    .map((s) => s.slice(prefix.length).trim());
}

// Board and ticket panel get their own look in each style, not just the shared shape
const PER_STYLE = ['.db-column .column-head', '.column-head .count', '.db-card', '.db-card:is(:hover, :focus-within)', '.card-id', '.card-title', '.card-steps-bar', '.card-waiting', '.db-fab-dot', '.db-title', ".db-tablist [role='tab'].active",
  // My tasks, dashboard, sessions and questions
  '.inbox-row', '.badge.inbox-badge', '.kpi-value', '.dash-card', '.todo-head', '.session-row', '.tx-tool', '.qx-row', '.qx-option', '.qx-option.on',
  // Docs, guide, settings and theme store
  '.doc-tree-row', '.doc-tree-row.on', '.doc', '.guide-nav a', '.step', '.settings-nav a', '.settings-nav a.active', '.setting-row', '.theme-card', '.theme-card.active', '.store-card'];

// Kinds of the entries of the inbox and the color theme.css sets per kind
const inboxKinds = ['question', 'accept', 'merge', 'setup', 'blocked', 'planning', 'note'];
function kindColor(text: string, kind: string, prefix = ''): string | undefined {
  const rule = stripComments(text).match(new RegExp(`${escape(prefix)}\\s*\\.inbox-row\\.kind-${kind}(?![\\w-])[^{]*\\{([^}]*)\\}`));
  return rule?.[1]!.match(/--inbox-color:\s*([^;]+)/)?.[1]!.trim();
}

// Kind color in a style: style rule before the shared one, tokens from the style's first block
function kindValue(text: string, kind: string, style: keyof typeof STYLE_PREFIX): string | undefined {
  const prefix = STYLE_PREFIX[style];
  const tokens = stripComments(text).match(new RegExp(`${escape(prefix)}\\s*\\{([^}]*)\\}`))![1]!;
  const color = kindColor(text, kind, prefix) ?? kindColor(text, kind);
  const name = color?.match(/^var\((--gta-[\w-]+)\)$/)?.[1];
  return name ? tokens.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1]!.trim().toLowerCase() : color;
}

const rules = selectors(readFileSync(join(root, 'theme.css'), 'utf8'));
const entries = Object.entries(HOST).flatMap(([group, list]) => Object.entries(list).map(([name, selector]) => ({ group, name, selector })));

describe('Coverage of host selectors in theme.css', () => {
  it('the list is not empty and theme.css has theme rules', () => {
    expect(entries.length).toBeGreaterThan(40);
    expect(rules.length).toBeGreaterThan(100);
    expect(readFileSync(join(root, 'theme.css'), 'utf8')).toContain(ROOT);
  });

  it.each(entries)('$group: $name ($selector) has a rule', ({ selector }) => {
    expect(covered(rules, selector)).toBe(true);
  });

  it.each((['v', 'sa'] as const).flatMap((style) => PER_STYLE.map((selector) => ({ style, selector }))))('style $style styles $selector', ({ style, selector }) => {
    expect(covered(styleSelectors(readFileSync(join(root, 'theme.css'), 'utf8'), style), selector)).toBe(true);
  });

  it('every My tasks kind has a color that differs from the others in each style', () => {
    const css = readFileSync(join(root, 'theme.css'), 'utf8');
    expect(inboxKinds).toEqual(expect.arrayContaining(['question', 'accept', 'merge', 'blocked', 'planning', 'note']));
    for (const kind of inboxKinds) expect(kindColor(css, kind), kind).toMatch(/^var\(--gta-/);
    for (const style of ['v', 'sa'] as const) {
      const colors = inboxKinds.map((kind) => kindValue(css, kind, style));
      for (const color of colors) expect(color, style).toMatch(/^#[0-9a-f]{6}$/);
      expect(new Set(colors).size, `${style}: ${colors.join(', ')}`).toBe(inboxKinds.length);
    }
  });

  it('reads the style sections separately', () => {
    const css = ":root[data-theme='gta']:not([data-gta-style='sa']) .a { color: red; } :root[data-theme='gta'][data-gta-style='sa'] .b { color: red; } :root[data-theme='gta'] .c { color: red; }";
    expect(styleSelectors(css, 'v')).toEqual(['.a']);
    expect(styleSelectors(css, 'sa')).toEqual(['.b']);
  });

  it('the check spots missing and merely prefixed selectors', () => {
    expect(covered(['.btn.primary:hover'], '.btn.primary')).toBe(true);
    expect(covered([':is(.tab, .fchip).on'], '.tab')).toBe(true);
    expect(covered(['.btn-group'], '.btn')).toBe(false);
    expect(covered(['.search-hit-head'], '.search-hit')).toBe(false);
    expect(covered(['.db-search input:focus'], 'input')).toBe(false);
    expect(covered(['.gta-v kbd'], 'kbd')).toBe(false);
    expect(covered([':is(.a, .b) > .c', '.markdown h2'], '.markdown h2')).toBe(true);
  });
});
