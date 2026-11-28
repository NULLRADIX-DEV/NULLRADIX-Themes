// Paper Notes for Claude: warm dotted paper, indigo accent; surface order differs from theme.css.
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
