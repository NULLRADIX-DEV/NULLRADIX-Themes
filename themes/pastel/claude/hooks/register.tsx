// Claude theme Paper Notes: applies look.ts with the settings NULLRADIX writes.
import type { Register } from 'claude-code'

import { lookFor } from './look'
import { registerLook } from './nullradix-look'
import { settings } from './nullradix-settings'

export const register: Register = on => {
  registerLook(on, lookFor(settings))
}
