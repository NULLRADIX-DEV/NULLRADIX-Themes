// Layout themes style the harness web UI: host selectors need rules and must exist in its sources
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  HARNESS_ENV,
  classValues,
  compounds,
  covered,
  cssClasses,
  harnessWeb,
  hostClasses,
  isCi,
  knows,
  knowsTogether,
  literals,
  markupClasses,
  ownClasses,
  selectorClasses,
  selectors,
  unionValues,
  withoutRoot,
} from './helpers/hostSelectors';

const themesDir = join(import.meta.dirname, '..', 'themes');

// Host selectors per layout theme as they start a rule of theme.css
const HOST: Record<string, string[]> = {
  gta: [
    // building blocks
    'input', 'textarea', 'select', '.field', '.btn:disabled', 'th', 'summary', '.page-title', '.db-modal',
    '.db-dialog', '.todo-group', '.project-row', '.runs-seg', '.tx-system', '.fc-list', '.qx-decide', '.page > .state',
    '.db-card:active', '.db-card:focus-within', '.db-card:has(.badge.blocked)', ".inbox-row[draggable='true']",
    '.btn', '.btn.primary', '.btn.danger', '.icon-btn', '.link-btn', '.field-hint', '.tag', '.badge', '.panel',
    '.page-section', '.banner', '.state.empty', '.runs-tip', '.theme-notice', '.db-modal-backdrop', '.qx-filter',
    '.qx-filter.on', '.segmented',
    // board
    '.page.db-board', '.db-board-head', '.db-columns', '.db-column', '.db-column.locked', '.column-head',
    '.column-empty', '.db-card', '.db-card.is-waiting', '.card-id', '.card-title', '.card-waiting', '.card-steps',
    '.card-steps-bar', '.card-steps-fill', '.card-steps-fill.complete',
    // ticket panel
    '.db-panel', '.db-panel-head', '.db-panel-meta', '.db-panel-side', '.db-panel-foot', '.db-title', '.db-fields',
    '.db-field-check', '.db-tabs', '.db-tablist', '.db-tab-dot', '.db-side-title', '.db-step', '.db-step.done',
    '.db-step-form', '.db-composer-box', '.db-comment-list', '.db-comment-head', '.db-avatar', '.tl', '.tl-body',
    '.tl-dot', '.tl-day-title', '.dep', '.dep.is-open', '.review', '.review-path', '.review-folder', '.review-badge',
    // inbox
    '.inbox-filters', '.inbox-list', '.inbox-row', '.inbox-row.drop-target', '.inbox-main', '.badge.inbox-badge',
    '.inbox-title', '.inbox-detail',
    // dashboard
    '.page.dashboard', '.dash-head', '.dash-range', '.dashboard-note', '.dash-card', '.kpi', '.kpi-label',
    '.kpi-value', '.chart-legend', '.runs-plot', '.obstacle-count', '.todo-head', '.todo-row', '.todo-count',
    '.todo-action',
    // sessions
    '.session-group-head', '.session-row', '.session-title', '.session-agents', '.sd-tabs', '.tx-bubble', '.tx-tool',
    '.tx-tool.failed', '.tx-tool-name', '.tx-tool-body', '.tx-code', '.tx-thinking', '.tx-live', '.fc-head', '.fd-line',
    '.fd-num',
    // questions
    '.qx-list', '.qx-filters', '.qx-row', '.qx-row.on', '.qx-row-title', '.qx-title', '.qx-option', '.qx-option.on',
    '.qx-option-head', '.qx-proscons', '.qx-decision',
    // settings
    '.account-row', '.dispatcher-row.head', '.theme-row', '.theme-preview',
  ],
  win95: [
    '.btn', '.btn.primary', '.qx-filter', '.segmented', '.panel', '.state.empty', '.progress-bar', '.column',
    '.column-head', '.column-empty', '.db-column', '.db-column.locked', '.card', '.card-steps', '.card-steps-bar',
    '.card-steps-fill', '.db-panel', '.db-panel-head', '.db-tablist', '.inbox-list', '.inbox-row', '.inbox-main',
    '.badge.inbox-badge', '.inbox-title', '.inbox-detail', '.tx-bubble', '.theme-row', '.theme-preview',
  ],
  terminal: [
    '.btn', '.btn.primary', '.btn.danger', '.icon-btn', '.qx-filter', '.segmented', '.tag', '.state.empty',
    '.page-title', '.column', '.column-empty', '.db-column', '.db-card', '.db-panel', '.db-panel-head',
    '.db-tablist', '.theme-row', '.theme-preview',
  ],
  synthwave: [
    '.btn', '.btn.primary', '.btn.danger', '.btn.ghost', '.icon-btn', '.segmented', '.db-modal-backdrop',
    '.db-column', '.db-column.locked', '.card-title', '.db-panel', '.kpi', '.kpi-label', '.kpi-value', '.runs-seg',
    '.runs-tip', '.theme-row', '.theme-preview',
  ],
  // the Minecraft shell keeps the host pages as they are and only sets colors
  minecraft: [],
};

// Every theme with a stylesheet, the colour themes too
const ALL = readdirSync(themesDir).filter((id) => existsSync(join(themesDir, id, 'theme.css')));

const css = (id: string) => readFileSync(join(themesDir, id, 'theme.css'), 'utf8');
const rules = (id: string) => selectors(css(id)).map((selector) => withoutRoot(selector, id));
const entries = Object.entries(HOST).flatMap(([id, list]) => list.map((selector) => ({ id, selector })));

describe('host selectors of the layout themes have rules', () => {
  it('every layout theme is listed and scoped to its data-theme-mode', () => {
    for (const id of Object.keys(HOST)) {
      expect(existsSync(join(themesDir, id, 'theme.css')), id).toBe(true);
      expect(css(id), id).toContain(`[data-theme-mode='${id}']`);
      expect(css(id), id).not.toMatch(/\[data-theme=['"]/);
    }
  });

  it.each(entries)('$id styles $selector', ({ id, selector }) => {
    expect(covered(rules(id), selector)).toBe(true);
  });
});

const web = harnessWeb();
const MISSING = `${HARNESS_ENV} is not set, so the host selectors are not checked against the harness web UI; set it to a NULLRADIX-Harness checkout`;

if (web === undefined && isCi()) {
  describe('host selectors against the harness web UI', () => {
    it(`needs ${HARNESS_ENV} in CI`, () => {
      throw new Error(MISSING);
    });
  });
} else if (web === undefined) {
  process.stderr.write(`\n${MISSING}\n\n`);
  describe.skip(`host selectors against the harness web UI (skipped: ${MISSING})`, () => {
    it('needs the harness sources', () => undefined);
  });
} else {
  describe('host selectors against the harness web UI', () => {
    it(`${HARNESS_ENV} points at a harness checkout`, () => {
      expect(existsSync(join(web, 'app', 'routes.tsx')), `${web}/app/routes.tsx`).toBe(true);
    });
    const host = existsSync(web)
      ? hostClasses(web, {
          'fd-line': unionValues(web, 'DiffLineKindDto'),
          'tx-system': unionValues(web, 'SystemLevelDto'),
        })
      : { names: new Set<string>(), prefixes: new Set<string>(), groups: [] };
    const read = (path: string) => readFileSync(join(web, path), 'utf8');
    const quoted = (text: string) => [...text.matchAll(/'([\w-]+)'/g)].map((m) => m[1]!);

    it.each(entries)('$id: the classes of $selector exist in the web UI', ({ selector }) => {
      const missing = selectorClasses(selector).filter((name) => !knows([host], name));
      expect(missing).toEqual([]);
      expect(compounds(selector).filter((names) => !knowsTogether([host], names))).toEqual([]);
    });

    it.each(ALL)('every class in %s/theme.css exists in the web UI or the theme code', (id) => {
      const known = [host, ownClasses(join(themesDir, id))];
      const stale = [...cssClasses(css(id))].filter((name) => !knows(known, name)).sort();
      expect(stale).toEqual([]);
    });

    it.each(ALL)('every compound selector in %s/theme.css sits on one element of the markup', (id) => {
      const known = [host, ownClasses(join(themesDir, id))];
      const all = new Set(selectors(css(id)).flatMap((selector) => compounds(selector).map((names) => `.${names.join('.')}`)));
      const stale = [...all].filter((compound) => !knowsTogether(known, compound.slice(1).split('.'))).sort();
      expect(stale).toEqual([]);
    });

    it.each(ALL)('board columns in %s/theme.css are columns of the web UI', (id) => {
      const columns = quoted(read('features/tickets/labels.ts').match(/COLUMNS[^=]*=\s*\[([^\]]*)\]/)![1]!);
      expect(columns).toContain('in-progress');
      const used = [...css(id).matchAll(/data-status='([\w-]+)'/g)].map((m) => m[1]!).filter((v) => v !== 'fail');
      expect(used.filter((status) => !columns.includes(status))).toEqual([]);
    });

    it.each(ALL)('inbox kinds in %s/theme.css are kinds of the web UI, all of them when one is', (id) => {
      const kinds = quoted(read('features/inbox/queries.ts').match(/INBOX_KINDS[^=]*=\s*\[([^\]]*)\]/)![1]!);
      expect(kinds).toContain('question');
      const used = new Set([...css(id).matchAll(/\.inbox-row\.kind-([\w-]+)/g)].map((m) => m[1]!));
      expect([...used].filter((kind) => !kinds.includes(kind))).toEqual([]);
      if (used.size > 0) expect(kinds.filter((kind) => !used.has(kind))).toEqual([]);
    });
  });
}

describe('the helpers of the host selector check', () => {
  it('finds missing selectors and ones that only start a longer name or sit under an ancestor', () => {
    expect(covered(['.btn.primary:hover'], '.btn.primary')).toBe(true);
    expect(covered([':is(.tab, .qx-filter).on'], '.qx-filter')).toBe(true);
    expect(covered(['.btn-group'], '.btn')).toBe(false);
    expect(covered(['.db-search input:focus'], 'input')).toBe(false);
    expect(covered([':is(.a, .b) > .c', '.inbox-row .card-id'], '.inbox-row')).toBe(true);
  });

  it('strips the root of the theme and its own state attributes', () => {
    expect(withoutRoot(":root[data-theme-mode='gta'][data-gta-style='sa'] .db-card", 'gta')).toBe('.db-card');
    expect(withoutRoot(":root[data-theme-mode='gta']:not([data-gta-style='sa']) .x", 'gta')).toBe('.x');
    expect(withoutRoot("[data-theme-mode='win95'] .btn", 'win95')).toBe('.btn');
  });

  it('reads class names and template prefixes from className values', () => {
    const source = 'const a = <li className={`inbox-row kind-${item.kind}${on ? " on" : ""}`} title="x y" />;';
    const words = classValues(source).flatMap(literals).join(' ');
    expect(words).toContain('inbox-row');
    expect(words).toContain('kind-${');
    expect(words).toContain('on');
    expect(words).not.toContain('title');
  });

  it('takes a compound from one className value, with values of a variable and passed on classes', () => {
    const set = markupClasses([
      'type Tone = "up" | "down"; const a = <i className={`live ${tone}`} />; const b = <p className="btn other" />;',
      'function Btn({ className }) { return <button className={`btn${className ? ` ${className}` : ""}`} />; }',
      'const c = <Btn className="small" />;',
    ]);
    expect(knowsTogether([set], ['live', 'down'])).toBe(true);
    expect(knowsTogether([set], ['btn', 'small'])).toBe(true);
    expect(knowsTogether([set], ['live', 'off'])).toBe(false);
    expect(knowsTogether([set], ['btn', 'down'])).toBe(false);
    expect(knowsTogether([set], ['other', 'small'])).toBe(false);
  });

  it('reads the classes of a compound and ignores pseudo classes between them', () => {
    expect(compounds('.a:hover.b .c:not(.d) .e')).toEqual([['a', 'b']]);
    expect(compounds(":is(.tab, .qx-filter).on .db-card:has(.badge.blocked)")).toEqual([['badge', 'blocked']]);
  });

  it('counts only a truthy CI value as CI', () => {
    expect([undefined, '', '0', 'false', 'FALSE'].map((CI) => isCi({ CI }))).toEqual([false, false, false, false, false]);
    expect(['1', 'true', 'yes'].map((CI) => isCi({ CI }))).toEqual([true, true, true]);
  });

  it('leaves keyframe steps and at-rule preludes out of the selectors', () => {
    const sheet = '@keyframes k { from { opacity: 0; } 50% { opacity: 1; } } @media (width > 1px) { .a { color: red; } }';
    expect(selectors(sheet)).toEqual(['.a']);
  });
});
