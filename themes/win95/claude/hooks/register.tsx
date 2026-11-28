// Claude theme Windows 95: applies colors and scene from look.ts with the NULLRADIX settings.
import type { Register } from 'claude-code'

import { lookFor } from './look'
import { registerLook } from './nullradix-look'
import { settings } from './nullradix-settings'

export const register: Register = on => {
  registerLook(on, lookFor(settings))
}
