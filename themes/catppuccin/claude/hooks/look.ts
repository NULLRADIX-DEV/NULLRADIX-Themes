// Catppuccin Mocha for Claude: Crust, Mantle, Base and Surface 0 as surfaces, Mauve accent.
// Values from theme.css; warning uses Yellow instead of Peach to stay amber.
import type { NullradixLook, NullradixSettings } from './nullradix-look'

/** Settings this Claude theme reads */
export const CLAUDE_SETTINGS = [] as const

export function lookFor(_settings: NullradixSettings): NullradixLook {
  return {
    colors: {
      label: 'Catppuccin',
      only: 'dark',
      roles: { accent: '#cba6f7', danger: '#f38ba8', success: '#a6e3a1', warning: '#f9e2af', pro: '#b4befe' },
      dark: {
        gray: {
          anchors: {
            'surface-0': '#11111b',
            'surface-1': '#181825',
            'surface-2': '#1e1e2e',
            'surface-3': '#313244',
            'text-primary': '#cdd6f4',
            'text-secondary': '#bac2de',
            'text-muted': '#9399b2',
          },
        },
      },
      codeTheme: { dark: 'catppuccin-mocha' },
    },
  }
}
