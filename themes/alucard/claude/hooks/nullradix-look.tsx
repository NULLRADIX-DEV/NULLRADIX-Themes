// nullradix-look.tsx: shared flow of the Claude themes of NULLRADIX. Copy of themes/_claude-kit/,
// synced by scripts/sync-claude-kit.mjs - do not edit here.
import type { Register, ThemeBackdropGlass, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

/** What `makeColors` takes: anchors and roles per mode */
export type ColorsInput = Parameters<typeof makeColors>[0]

/** A scene behind the conversation: SVG document, description and glass of the panels above */
export type NullradixScene = { svg: string; alt: string; glass?: ThemeBackdropGlass }

/** What a Claude theme of NULLRADIX draws */
export type NullradixLook = { colors: ColorsInput; scene?: NullradixScene }

/** Theme setting values as NULLRADIX writes them to `nullradix-settings.ts` */
export type NullradixSettings = Readonly<Record<string, string | boolean>>

/** Name of the scene in `backdrop.scene`; the backdrop hook draws only this one */
export const SCENE_NAME = 'nullradix'

type On = Parameters<Register>[0]

/** Sets the look at every session start (and reload) and draws the scene if there is one; call once from `register` */
export function registerLook(on: On, look: NullradixLook): void {
  const { theme } = makeColors(look.colors)
  const scene = look.scene
  const args: ThemeSetArgs = scene
    ? { colors: theme, backdrop: { scene: SCENE_NAME, glass: scene.glass ?? {} } }
    : { colors: theme }

  on('session.start', async ($, e, next) => {
    await $.theme.set(args)
    return next(e)
  })

  if (scene === undefined) return

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') return next(e)
    if (e.props.scene !== SCENE_NAME) return next(e)
    const { Svg } = $.ui.resolve(e)
    return <Svg source={scene.svg} alt={scene.alt} isInteractive />
  })
}

/** Wert einer Auswahl-Einstellung; Unbekanntes wird zum Standard */
export function choice<T extends string>(settings: NullradixSettings, key: string, allowed: readonly T[], fallback: T): T {
  const value = settings[key]
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback
}

/** Value of a switch; anything unknown falls back to the default */
export function flag(settings: NullradixSettings, key: string, fallback: boolean): boolean {
  const value = settings[key]
  return typeof value === 'boolean' ? value : fallback
}

/** Pauses all CSS animations of a scene (setting "still"); scenes animate through CSS only */
export function freezeScene(svg: string): string {
  const open = svg.indexOf('>', svg.indexOf('<svg'))
  if (open < 0) return svg
  const style = '<style>*,*::before,*::after{animation-play-state:paused!important}</style>'
  return svg.slice(0, open + 1) + style + svg.slice(open + 1)
}
