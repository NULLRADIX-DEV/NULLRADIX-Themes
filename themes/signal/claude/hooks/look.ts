// Signal for Claude: cool grey, white surfaces, petrol accent.
// Roles come from the base variables. Values from theme.css; surface-3 equals surface-2.
import type { NullradixLook, NullradixSettings } from './nullradix-look'

/** Settings this Claude theme reads */
export const CLAUDE_SETTINGS = [] as const

export function lookFor(_settings: NullradixSettings): NullradixLook {
  return {
    colors: {
      label: 'Signal',
      only: 'light',
      roles: { accent: '#0e7490', danger: '#f04438', success: '#12b76a', warning: '#f79009', pro: '#12343d' },
      light: {
        gray: {
          anchors: {
            'surface-0': '#f4f6f8',
            'surface-1': '#f8fafc',
            'surface-2': '#ffffff',
            'surface-3': '#ffffff',
            'text-primary': '#0f172a',
            'text-secondary': '#334155',
            'text-muted': '#64748b',
          },
        },
      },
      codeTheme: { light: 'github-light' },
    },
  }
}
