// UI sounds live in the version's asset index, not the JAR; fetched via proxy, silent if missing
import { themeAssetUrl } from '@nullradix/theme-sdk';

/** Mojang's object server for the files listed in the asset index */
export const RESOURCES_URL = 'https://resources.download.minecraft.net';

/** Asset index key per sound */
export const MINECRAFT_SOUNDS = {
  click: 'minecraft/sounds/random/click.ogg',
  menuOpen: 'minecraft/sounds/random/wood_click.ogg',
  hotbar: 'minecraft/sounds/random/pop.ogg',
} as const;

export type SoundKey = keyof typeof MINECRAFT_SOUNDS;

/** Proxy URL per sound; missing sounds are left out */
export type SoundUrls = Partial<Record<SoundKey, string>>;

/** Reads the asset index named in the version JSON and returns sound proxy URLs; any error yields {} */
export async function resolveSoundUrls(themeId: string, versionJson: { assetIndex?: { url?: string } }, signal?: AbortSignal): Promise<SoundUrls> {
  const index = versionJson.assetIndex?.url;
  if (!index) return {};
  try {
    const res = await fetch(themeAssetUrl(themeId, index), { signal });
    if (!res.ok) return {};
    const objects = ((await res.json()) as { objects?: Record<string, { hash?: string }> }).objects ?? {};
    const urls: SoundUrls = {};
    for (const [key, path] of Object.entries(MINECRAFT_SOUNDS) as [SoundKey, string][]) {
      const hash = objects[path]?.hash;
      if (hash && /^[0-9a-f]{40}$/.test(hash)) urls[key] = themeAssetUrl(themeId, `${RESOURCES_URL}/${hash.slice(0, 2)}/${hash}`);
    }
    return urls;
  } catch {
    return {};
  }
}
