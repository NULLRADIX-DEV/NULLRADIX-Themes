// Paper Notes for Claude: warm dotted paper, fineliner ink text, indigo accent.
// Differs from theme.css: --surface-alt is darker than --bg, but surface-0 must be the darkest.
// So paper tone is surface-0, --bg surface-1, --surface surface-2 and surface-3.
// The yellow --nav-active-bg breaks the order and is dropped; --primary marker yellow is pro.
import type { NullradixLook, NullradixSettings } from './nullradix-look'

/** Settings this Claude theme reads */
export const CLAUDE_SETTINGS = [] as const

export function lookFor(_settings: NullradixSettings): NullradixLook {
  return {
    colors: {
      label: 'Paper Notes',
      only: 'light',
      roles: { accent: '#55518c', danger: '#a43b58', success: '#6ebd90', warning: '#966a20', pro: '#ffeb85' },
      light: {
        gray: {
          anchors: {
            'surface-0': '#f5f0df',
            'surface-1': '#faf8f0',
            'surface-2': '#fffdf5',
            'surface-3': '#fffdf5',
            'text-primary': '#292e43',
            'text-secondary': '#414557',
            'text-muted': '#676777',
          },
        },
      },
    },
  }
}
