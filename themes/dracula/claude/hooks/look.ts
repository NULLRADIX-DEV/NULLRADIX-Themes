// Dracula for Claude: values from theme.css, surface-3 darker than --nav-active-bg for contrast.
import type { NullradixLook, NullradixSettings } from './nullradix-look'

/** Settings this Claude theme reads */
export const CLAUDE_SETTINGS = [] as const

export function lookFor(_settings: NullradixSettings): NullradixLook {
  return {
    colors: {
      label: 'Dracula',
      only: 'dark',
      roles: { accent: '#bd93f9', danger: '#ff5555', success: '#50fa7b', warning: '#ffb86c', pro: '#ff79c6' },
      dark: {
        gray: {
          anchors: {
            'surface-0': '#21222c',
            'surface-1': '#252631',
            'surface-2': '#282a36',
            'surface-3': '#383a4c',
            'text-primary': '#f8f8f2',
            'text-secondary': '#e2e2dc',
            'text-muted': '#a4acd4',
          },
        },
      },
      codeTheme: { dark: 'dracula' },
    },
  }
}
