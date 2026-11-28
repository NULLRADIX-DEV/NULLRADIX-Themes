// Windows 95 for Claude: silver grey surfaces, navy accent, plus the teal scene from scene.ts.
// Values from theme.css, tuned for light: cards and panels slightly lighter than the page.
// The page is #c0c0c0 and surface-0 must be darkest in light mode, with surface-2 = surface-3.
// --nav-active-bg is navy, no use as a surface. --muted #808080 is too weak on silver, darker now.
// pro is magenta instead of --primary, grey without a hue.
import type { NullradixLook, NullradixSettings } from './nullradix-look'
import { SCENE_SVG } from './scene'

/** Settings this Claude theme reads */
export const CLAUDE_SETTINGS = [] as const

export function lookFor(_settings: NullradixSettings): NullradixLook {
  return {
    colors: {
      label: 'Windows 95',
      only: 'light',
      roles: { accent: '#000080', danger: '#c00000', success: '#008000', warning: '#a07800', pro: '#800080' },
      light: {
        gray: {
          anchors: {
            'surface-0': '#c0c0c0',
            'surface-1': '#c8c8c8',
            'surface-2': '#d4d4d4',
            'surface-3': '#d4d4d4',
            'text-primary': '#000000',
            'text-secondary': '#202020',
            'text-muted': '#505050',
          },
        },
        // Darker than the defaults so diff text stays readable on silver grey
        git: {
          added: '#006000',
          removed: '#900000',
          modified: '#705000',
          merged: '#700070',
          closed: '#900000',
          conflicting: '#904000',
          draft: '#484848',
        },
      },
    },
    scene: {
      svg: SCENE_SVG,
      alt: 'Teal ground like a nineties desktop, finely dithered upward, with slowly drifting pixel clouds',
      // Flat, nearly opaque silver grey instead of heavy frosted glass
      glass: { blur: 2, tint: '#c0c0c0', opacity: 0.8 },
    },
  }
}
