# Themes

Every folder `themes/<id>/` is the source of one theme package. NULLRADIX ships four built-in themes (NULLRADIX, System,
Light, Dark); they are not here. Everything in this folder is installed as a package.

## Folder

```
themes/<id>/
  manifest.json   required; "id" must equal the folder name
  theme.css       required; no @import, no backslash, url() only relative or data:
  main.js         optional, ESM; the build output of src/ for code themes
  assets/**       optional (images, fonts, sounds)
  claude/**       optional, only with "claudeTheme": true; the mod for Claude Desktop (see below)
```

Hidden files and folders (a leading dot) and symbolic links are not allowed. The daemon refuses `\` and carriage
returns anywhere in `theme.css`; write special characters as themselves (the GTA theme holds a literal non-breaking
space where CSS would take `\00a0`). Folders that start with `_` (the template and the Claude kit) are never packed.

The host loads `main.js` only when `slots` of the manifest names at least one slot. A theme that only brings the Mermaid
look (`ThemeDefinition.mermaid`) still needs a slot; `dracula` and `alucard` take `Progress` for that.

## Manifest

Fields the daemon checks (`crates/domain/src/theme.rs` of the harness): `id` (2 to 40 characters from `a-z`, `0-9`, `-`),
`name`, `version` (semver), `author`, `sdkVersion` (`^2.0` here), `colorScheme` (`light` or `dark`), `startColor` (hex),
`preview` (relative png, jpg, webp or svg path), `slots` (plain, unique names), `permissions.network` (host names that
the asset proxy may fetch from), `settingsSchema` (up to 50 `boolean` or `select` settings) and `claudeTheme`.
Names, labels, hints and option labels are shown to users and are English. `tests/packages.test.ts` runs these rules
over every theme.

Whoever changes a theme raises its `version` (and the one in `package.json`); a package change that breaks installed
settings takes a major version.

## Build and test

Code themes (`win95`, `minecraft`, `terminal`, `synthwave`, `dracula`, `alucard`, `gta`) are npm workspaces with a
Vite build (`src/main.tsx` to `dist/main.js`); the CSS-only themes (`catppuccin`, `pastel`, `signal`) are packed from
their folder. From the repo root:

```
npm run build -w @nullradix-themes/gta     # one theme into themes/gta/dist
npm test                                   # everything
npx vitest run themes/gta                  # one theme
```

The build marks `react`, `react/jsx-runtime`, `react-dom` and `@nullradix/theme-sdk` as external; the host provides
them through an import map, and bundling them would run two Reacts.

## Host contract in the CSS

Themes set the color variables of the host (`--bg`, `--surface`, `--accent`, ...) under
`:root[data-theme-mode='<id>']`. `host-fixtures/variables.css` is a snapshot of the variables of the harness web UI;
`npm run sync-sdk -- <harness>` reports when it drifts. The package tests of `dracula`, `alucard`, `synthwave`, `terminal` and `win95` check
that those themes set only known variables (`dracula` and `alucard` also every color variable).
The host sets `data-theme` to the color scheme (`light` or `dark`) and `data-theme-mode` to the theme id, so every rule of a
theme starts with `[data-theme-mode='<id>']`; `tests/scope.test.ts` checks that for all themes.
Every theme styles classes of the web UI; those selectors follow the web UI of the harness and need a review
when it changes its markup. `tests/host-selectors.test.ts` flags classes and compounds the web UI no longer has.

## Claude theme

A theme can color Claude Desktop too. The manifest says `"claudeTheme": true` and `claude/` holds a Claude Code mod:

```
claude/hooks/
  hooks.json             { "modules": ["./register.tsx"] }
  register.tsx           calls registerLook(on, lookFor(settings))
  look.ts                lookFor(settings): colors (input of makeColors) and optionally a scene
  scene.ts               optional: the scene as SVG text
  nullradix-look.tsx     ┐
  make-colors.js         ├ copies from themes/_claude-kit/, do not edit by hand
  make-colors.d.ts       ┘
  nullradix-settings.ts  defaults of the settingsSchema; the host overwrites it with the chosen values
```

`.ts` and `.tsx` are allowed below `claude/`; without `claudeTheme` nothing may be there, with it
`claude/hooks/hooks.json` is required (`nullradix theme pack` checks both). A `claudeTheme` needs an `sdkVersion`
that accepts no SDK before 1.3. The kit files and `nullradix-settings.ts` are synced by a script, and `--check`
reports drift with exit code 1:

```
node scripts/sync-claude-kit.mjs [--check]
```

While the theme is chosen in NULLRADIX and the user setting `claudeTheme` is on, the daemon writes `claude/` as a plugin
to `<Claude folder>/skills/nullradix-theme/` (`CLAUDE_CONFIG_DIR`, else `~/.claude`) with the chosen theme settings in
`hooks/nullradix-settings.ts`. Colors: `makeColors` must report no line starting with "Desktop won't paint" (tested per
theme). Scenes are art of their own at the edge, never behind text or inputs, have a `viewBox` with
`preserveAspectRatio="xMidYMid slice"` and stay below 131,072 characters. `claude plugin validate <folder>` checks a
built slot (Claude Code 2.1.325 or newer).

## Preview image

Every theme ships `assets/preview.png` and names it in the manifest (`"preview": "assets/preview.png"`): the board
"Nova Shop" from made-up demo data, 640 x 320 pixels, at most 300 KB. Settings show it on the tile of the theme. A theme
with foreign resources (`permissions.network`, such as Minecraft with Mojang textures) gets no image: with the textures
it must not enter the repo or the package, and without them it would show only the fallback view. A new image is a
package change, so raise `version`.
