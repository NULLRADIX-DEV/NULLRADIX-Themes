# NULLRADIX Themes

Theme packages for [NULLRADIX](https://github.com/NULLRADIX-DEV/NULLRADIX-Harness), built against the theme SDK 2.0.0.
A theme is a folder with a `manifest.json`, a `theme.css` and optionally code (`main.js`), assets and a Claude part.
`nullradix theme pack` turns the folder into an installable `.nullradix` package.

## Layout

```
sdk/                    theme SDK 2.0.0 (copy of sdk/theme of the harness), types, hooks and parts
themes/<id>/            one folder per theme, see themes/README.md
themes/_template/       starting point for a new theme
themes/_claude-kit/     shared files of the Claude parts, copied into every claude/ folder
host-fixtures/          snapshot of the host color variables the tests check themes against
scripts/                build-themes.mjs, sync-sdk.mjs, sync-claude-kit.mjs
tests/                  repo-wide tests: package rules, sync-sdk, the shell test harness
```

## Setup

Node 22.22.2 or newer, 24.15 or newer, or 26 or newer (jsdom 31 sets this range, see `engines`). The repo is an npm workspace (`sdk` and `themes/*`), so one install covers everything:

```
npm ci
```

## Scripts

| Command | What it does |
|---|---|
| `npm run typecheck` | `tsc` for the SDK, every code theme (sources and tests) and the repo tests |
| `npm test` | all vitest suites: the SDK, every theme, `_claude-kit` and the repo tests |
| `npm run build` | builds the SDK, then builds and packs every theme into `dist/themes/<id>.nullradix` |
| `npm run sync-sdk -- <harness>` | compares `sdk/src`, `sdk/tests` and `host-fixtures/` with a harness checkout, exit 1 on drift, `--write` copies |
| `node scripts/sync-claude-kit.mjs [--check]` | copies the Claude kit files and the default settings into every `claude/hooks/` |

`tests/host-selectors.test.ts` checks every theme against the web UI of a harness checkout: each class in a `theme.css`
must be set by a `className` in its `web/src`, defined by a stylesheet of it, or set in the theme's own code, and a
compound such as `.btn.primary` must sit on one element. The layout themes (gta, win95, terminal, synthwave, minecraft)
also need rules for their host selector lists. Point `NULLRADIX_HARNESS` at the checkout, such as
`NULLRADIX_HARNESS=../NULLRADIX-Harness npm test`. Without it the check is skipped with a message; with a truthy `CI` it
fails instead, and both workflows pass their harness checkout.

The host sets `data-theme` to the color scheme and `data-theme-mode` to the theme id, so `tests/scope.test.ts` requires
every rule of every `theme.css` to start with `[data-theme-mode='<id>']`.

## Pack

`npm run build` needs the harness CLI. Point `NULLRADIX_BIN` at the binary, or pass `--nullradix "<command>"` to
`scripts/build-themes.mjs`; without both it uses `nullradix` from `PATH`:

```
NULLRADIX_BIN=/path/to/nullradix npm run build
nullradix theme install dist/themes/gta.nullradix
```

The build packs every folder below `themes/` that holds a `manifest.json`, except folders that start with `_` or `.`.
Code themes (`package.json` with a `build` script) are built by Vite first and their `dist/` is packed.
`nullradix theme pack` checks the package against the same rules the daemon applies, so a pack that works installs.
Code, network domains and Claude parts need the confirmation of a person: use the web UI, or the daemon
refuses the install with `theme-confirmation-required`.

## SDK 2.0

`sdk/` is a verbatim copy of `sdk/theme` of the harness (only `package.json` and `tsconfig.json` are adapted to this
repo). Themes import `@nullradix/theme-sdk` for types, hooks and parts; at run time the host provides React and the SDK.
Compared with 1.x: board ids are strings, `ThemeSettings` is just `{ theme }`, `pid` is the project key of the current
board (empty while there is none), `themeAssetUrl` uses `/api/v1/themes/{id}/fetch`, and the web UI has flat routes
(`/board`, `/inbox`, `/dashboard`, `/questions`, `/sessions`, `/sessions/:id`, `/settings`). A manifest with
`sdkVersion` `^1.x` still packs, but the harness catalog marks such a theme incompatible and the web host does not run its code. Keep the copy current with `npm run sync-sdk -- <harness> --write`.

## Version rule

Whoever changes a theme raises `version` in its `manifest.json` (and in its `package.json`), or users who have it
installed never get the change. A change that breaks installed settings, routes or the SDK range takes a major version.

## Claude theme and preview image

A theme can color Claude Desktop (`claudeTheme` and a `claude/` folder) and brings `assets/preview.png` for the theme
tile; both are described in `themes/README.md`.

## Catalog

The NULLRADIX Harness reads these themes from a catalog index:

```
https://github.com/NULLRADIX-DEV/NULLRADIX-Themes/releases/download/catalog/index.json
```

Add that address as a source in the theme store to browse and install the themes.

On every push to `main` that touches themes, the SDK, scripts or the lock files, `.github/workflows/catalog.yml` builds the harness CLI at a pinned commit, packs every theme with `npm run build` and runs `scripts/catalog-index.mjs`. The script checks every entry with the rules the harness applies to an index and fails the build on a bad one, so a broken index is never published. A second job signs the result and holds the signing key but no token, and a third job with write access publishes it to the release tagged `catalog`. Neither runs repository code:

- `<id>-<version>-<12 hex of the SHA-256>.nullradix`, the package of each theme
- `<id>-<version>-<12 hex>-preview.<png|jpg|webp>`, the preview image, when the theme has a valid one (PNG, JPEG or WebP up to 2 MiB; anything else is dropped with a warning)
- `<file>.minisig`, the signature of each package and preview, see Signing
- `index.json` and `index.json.minisig`, replaced last and only after the new packages and their signatures were downloaded, checked and verified

Asset names carry the content hash, so a published package or preview is never overwritten and clients holding the previous index keep working. The assets of the previous index stay for one more generation, older ones are deleted. A signature is replaced only when its bytes differ, for example after a key change. `ci.yml` runs the same build with a dry run of the index on every pull request.

Run the index tests with `node --test 'scripts/*.test.mjs'`.

Version rule: the harness offers an update only when the `version` in `themes/<id>/manifest.json` is higher than the installed one. Bump `version` (semver, no build metadata) with every change that users should receive. A publish fails when the live index already lists the same id and version with different contents. `sdkVersion` must be `^MAJOR.MINOR` or `^MAJOR.MINOR.PATCH` and accept the SDK version of the pinned harness.

### Signing

`index.json`, every package and every preview are signed with [minisign](https://jedisct1.github.io/minisign/). The signature of a file sits at its address plus `.minisig`: `index.json.minisig` for the index, and `<url>.minisig` for every package `downloadUrl` and every `preview`. The public key is:

```
RWRrFYIGNQ1Y+v/sUvwHsMKR6MxtVZiBDS8+66dCgs1tIQ5BeO7kd9t5
```

To check a download by hand, put the file and its `.minisig` side by side and run `minisign -Vm <file> -P RWRrFYIGNQ1Y+v/sUvwHsMKR6MxtVZiBDS8+66dCgs1tIQ5BeO7kd9t5`.

The key is used only by the signing job on `main`.

The harness does not verify signatures yet: checking them per source and the verified flag in the theme store are still to be built.
