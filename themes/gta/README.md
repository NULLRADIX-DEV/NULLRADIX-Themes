# GTA theme

Code theme that makes NULLRADIX look like part of the game. It replaces the slots `Shell`, `NavIcon`, `Icon`,
`Progress` and `StartAnimation`; the real NULLRADIX pages stay and are styled in the same look through CSS. Two styles,
switchable under **Settings → Appearance → Theme settings**:

- **GTA V** (default): pause menu with a tab row, HUD at the top right (board, clock, stars, money), square minimap at
  the bottom left with three bars.
- **San Andreas**: menu list on the left, gothic page title, HUD block at the top right (fist, clock, armor, health,
  money, stars), round radar at the bottom left.

## Settings

| Setting | Values | Effect |
|---|---|---|
| Style | GTA V, San Andreas | Frame in the look of GTA V (pause menu) or San Andreas (menu list) |
| Accent color | Blue, Green, Orange | Color of the selection in menu and tabs |
| Radar | on/off | Minimap or radar at the bottom left with the tickets of the board |
| Banners | on/off | Mission Passed, Busted, Wasted and phone messages about new questions |
| Loading screen | on/off | Loading screen when the interface opens |
| Cheats | on/off | Key sequences such as HESOYAM; they change the display only |

The stored values of the accent color are still `blau`, `gruen` and `orange`, so installed settings keep working.

## What the displays mean

- **Money** is game money, not real cost: 40,000 per finished ticket, 2,500 per finished step of open tickets.
  Tickets that are not needed do not count.
- **Stars:** number of blocked tickets (at most five in GTA V, six in San Andreas).
- **Bars:** in GTA V below the minimap the board progress (share of finished tickets) and what is left of Claude's
  5-hour and 7-day quota; in San Andreas armor and health stand for the two quotas.
- **Radar or minimap:** one dot per open ticket of the board; blocked tickets stand out.
- **Banners:** "Mission Passed" when a ticket is finished, "Busted" when one is blocked (with the reason), "Wasted" when
  the 5-hour quota is used up.
- **Phone:** reports new questions; answering opens the "Questions" page.
- **Stats menu:** board figures in the look of the game's statistics page.

## Keys

- **Q** / **E** (GTA V): previous or next tab.
- **Y** / **N** (San Andreas, only during a call): answer the call (to the "Questions" page) or decline it.
- **Cheats** (type the letters one after another, outside fields):
  - `HESOYAM`, `TURTLE`: 250,000 more game money until the next reload.
  - `AEZAKMI`, `LAWYERUP`: stars to zero.
  - `BRINGITON`, `FUGITIVE`: all stars (five in GTA V, six in San Andreas).

  The stars hold until the number of blocked tickets changes. Cheats change the display only, never the board.

Keys are never read in fields or with Ctrl/Alt/Meta; they rest while a dialog, a sheet, a menu or the search is open or
the loading screen runs. Tab and the arrow keys stay free. There are no sounds. With "reduce motion"
(`prefers-reduced-motion`) animations stand still.

## Origin

The fonts are in `assets/fonts` (latin subset, from Google Fonts):

| Style | Family | License |
|---|---|---|
| GTA V | Barlow, Barlow Condensed | SIL Open Font License 1.1 |
| GTA V | Lilita One | SIL Open Font License 1.1 |
| GTA V | Yellowtail | Apache License 2.0 |
| San Andreas | Arimo | SIL Open Font License 1.1 |
| San Andreas | Michroma | SIL Open Font License 1.1 |
| San Andreas | Passion One | SIL Open Font License 1.1 |
| San Andreas | Pirata One | SIL Open Font License 1.1 |

The authors are named in the header comment of `theme.css`. Copyright and license per font and the full text of both
licenses are in the package under `assets/fonts/licenses.json`. The wordmarks are paths generated from these free fonts
(`src/shared/wordmarks.ts`); scenes, icons, radar, fist and phone are hand-drawn SVG/CSS. The package holds **no
original material** from the game and loads nothing at run time (`permissions.network` is empty).

"Grand Theft Auto" is a trademark of Take-Two Interactive. This theme is a fan project with no connection to
Rockstar Games.

## Develop

```
cd themes/gta
npm run build        # Vite build into dist/
npm run typecheck
npx vitest run themes/gta   # from the repo root
nullradix theme pack dist
```

Pack all themes at once (from the repo root): `npm run build`.
