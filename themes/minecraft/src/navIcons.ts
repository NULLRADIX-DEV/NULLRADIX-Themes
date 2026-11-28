// Item icon per nav target: client JAR entries (verified against 1.21.4)
import type { NavIconName } from '@nullradix/theme-sdk';

const item = (name: string) => `assets/minecraft/textures/item/${name}.png`;

/** Texture of the item that stands for a nav target in the hotbar */
export const NAV_ITEM_TEXTURE: Record<NavIconName, string> = {
  board: item('map'),
  dashboard: item('clock_00'),
  inbox: item('bundle'),
  sessions: item('writable_book'),
  questions: item('book'),
  docs: item('written_book'),
  search: item('spyglass'),
  guide: item('compass_00'),
  settings: item('redstone'),
};
