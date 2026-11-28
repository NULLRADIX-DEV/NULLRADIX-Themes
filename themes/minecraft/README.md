# Minecraft theme

Reference theme for code themes with third-party resources. It replaces the `Shell` and `NavIcon` slots
and loads the font atlas, button textures, panorama, hotbar, logo and item icons from Mojang's
Minecraft client.

## Menu layout

The shell looks like the title screen of the game:

- **Background:** the 6 panorama images as a cube around the viewer, turning slowly. With
  "reduce motion" (`prefers-reduced-motion`) the image stands still. Without resources, a calm
  earth-brown gradient.
- **Hotbar** (bottom, `navigation` "Main navigation"): 9 slots, one per navigation target, each with an
  item icon (map = Board, clock = Dashboard, bundle = My tasks, book and quill = Sessions,
  book = Questions, written book = Documents, spyglass = Search, compass = Guide, redstone =
  Settings). The active slot carries the selection frame, its name is shown above it.
  - Clicking a slot opens the page.
  - Keys **1–9** pick the slot (not while typing in fields, not with Ctrl/Alt).
  - The **mouse wheel** over the hotbar moves to the neighbouring slot and wraps at the ends.
- **Title menu** (`menu` "Main menu"): opens with the "Menu" button at the top left or with **Esc**
  (outside fields and dialogs) and also appears when no page is open. The navigation targets are
  listed as large Minecraft buttons, plus "Search…" for the global search.
  Arrow keys move, Enter opens, Esc closes and returns focus to the "Menu" button.
- **Header:** search, board switcher, Claude usage and the host's connection status.
- **Page:** in a panel on a semi-transparent dark background; body text in the normal font.

Buttons, hotbar names and headings use the bitmap font from `ascii.png` (`src/BitmapText.tsx`).
The text stays in the DOM (invisible above the glyphs), so screen readers and copying work.
Characters outside ASCII (umlauts, "…") and everything before the atlas has loaded appear in a
fallback font.

## No Mojang files in the package

Textures, fonts and the client JAR belong to Mojang (EULA) and are **never** distributed, neither
in the repo nor in the `.nullradix` package, not even as a test fixture. The package holds only
`manifest.json`, `theme.css` and `main.js`. A test (`tests/package.test.ts`) checks this.

## Loading on first start

`src/resources.ts` requests everything through the NULLRADIX asset proxy (`/api/v1/themes/minecraft/fetch`):

1. Version list `piston-meta.mojang.com/mc/game/version_manifest_v2.json`
2. Version JSON of the pinned version (`MINECRAFT_VERSION`, currently 1.21.4) → URL of the client JAR
3. One request per JAR entry (`entry=…`), one after another: the first loads the JAR (about 30 MiB)
   into the proxy cache, the others read from it

Meanwhile the top of the shell shows "Loading Minecraft resources… n/21". Every step is logged to
the browser console as `[minecraft] … { cache: 'miss' | 'hit' }`.

## Cache

The proxy stores the responses under `~/.nullradix/themes/minecraft/cache/`. From the second start
on everything comes from the cache (`cache: hit`) and nothing goes to the network. Deleting the
folder downloads everything again on the next start.

## Offline

Without network (or when Mojang does not answer, proxy status 502) the shell shows the notice
"No connection to Mojang…" with a "Try again" button. The page stays usable, only the textures
are missing; the fallback colors from `theme.css` apply. If the proxy answers 403, the domain is
missing from the manifest's permissions, and the notice says so.

## Sounds

Buttons click, a hotbar slot change (click, keys 1–9, mouse wheel) makes a "pop", and opening the
title menu plays its own sound. The sounds are not in the client JAR but in the version's asset
index: version JSON → `assetIndex.url` → hash → `resources.download.minecraft.net/<ab>/<hash>`,
all through the asset proxy. If the index or an entry is missing, the theme stays silent and fully
usable.

The "Sounds" switch under Settings → Appearance (theme setting `sounds`, on by default) turns the
sounds off; the value is stored per theme.

## Allowed domains

`permissions.network`: `piston-meta.mojang.com`, `piston-data.mojang.com`,
`launchermeta.mojang.com`, `launcher.mojang.com`, `resources.download.minecraft.net` (sounds).
The proxy refuses other domains.

## Build

```
cd themes/minecraft
npm run build
nullradix theme pack dist
```
