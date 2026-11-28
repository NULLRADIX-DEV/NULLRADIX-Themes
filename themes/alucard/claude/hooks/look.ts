// Alucard for Claude: light Dracula with lilac ground and violet accent, values from theme.css.
import type { NullradixLook, NullradixSettings } from './nullradix-look'

/** Settings this Claude theme reads */
export const CLAUDE_SETTINGS = [] as const

export function lookFor(_settings: NullradixSettings): NullradixLook {
  return {
    colors: {
      label: 'Alucard',
      only: 'light',
      roles: { accent: '#644ac9', danger: '#cb3a2a', success: '#14710a', warning: '#a34d14', pro: '#644ac9' },
      light: {
        gray: {
          anchors: {
            'surface-0': '#f7f5fc',
            'surface-1': '#faf8fe',
            'surface-2': '#fefefe',
            'surface-3': '#fefefe',
            'text-primary': '#1f1f1f',
            'text-secondary': '#3d3a4c',
            'text-muted': '#635f80',
          },
        },
      },
    },
  }
}
