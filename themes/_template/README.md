# Theme template

Starting point for your own NULLRADIX themes: colors in `theme.css`, optionally your own code in `src/main.tsx`
(here an example shell for the slot `Shell`). Vite builds `dist/` from it, `nullradix theme pack` turns that into an
installable `.nullradix` file.

## Steps

1. **Copy**: copy the folder to `themes/<id>`.
2. **Change the id**: replace `my-theme` in all three places with your own id (`^[a-z0-9-]{2,40}$`):
   - `manifest.json`: `id` (and `name`, `author`, `version`, `startColor`)
   - `src/main.tsx`: `id` of the `ThemeDefinition`
   - `theme.css`: the selector `[data-theme-mode='my-theme']`
3. **Install**: `npm install` in the repo root (the theme is an npm workspace through `themes/*`).
4. **Build**: `npm run build -w <package name>` gives `dist/` with `main.js`, `manifest.json`, `theme.css` and `assets/`.
5. **Pack**: `nullradix theme pack dist` gives the package (or build and pack everything with `npm run build`).
6. **Install the package**: `nullradix theme install <file>` or upload it in the web UI under Settings, then confirm
   the notice about code and choose the theme.

## What a theme may do

- **Slots**: only what `slots` of the `ThemeDefinition` holds and the manifest lists under `slots` is replaced (such as
  `Shell`, `Button`, `Card`, `page:dashboard`); everything else stays default. The parts (`SearchButton`,
  `BoardSwitcher`, `UsageMeter`, `NavLink`, `Outlet`) and hooks come from `@nullradix/theme-sdk`.
- **sdkVersion**: semver range of the SDK the theme was built against, `^2.0` for this repo. The harness refuses
  themes that do not match its SDK version.
- **Errors**: every slot runs in an error boundary; on an error the default component takes over. With `?safe-theme`
  in the address NULLRADIX starts without theme code.
- **Network**: foreign resources only through the proxy `/api/v1/themes/<id>/fetch` (SDK: `useThemeAsset`,
  `themeAssetUrl`); every domain must be listed in `permissions.network` of the manifest, such as
  `"permissions": { "network": ["fonts.example.com"] }`. No `@import`, no backslash and no `url(http...)` in `theme.css`.

## CSS-only theme

Without code: leave `slots` out of `manifest.json`, put `manifest.json`, `theme.css` (and optionally `assets/`) in a
folder of its own and pack that: `nullradix theme pack <folder>`. The folder may hold package files only; a `README.md`,
`.gitignore` or `src/` is refused when packing.
