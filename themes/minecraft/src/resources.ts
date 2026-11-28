// Loads assets from Mojang's client JAR via the asset proxy; never bundled, the proxy caches them
import { themeAssetUrl } from '@nullradix/theme-sdk';
import { useCallback, useEffect, useState } from 'react';
import { NAV_ITEM_TEXTURE } from './navIcons.js';
import { resolveSoundUrls, type SoundUrls } from './sounds.js';

/** id from manifest.json; the proxy's domain allowlist and cache are per theme */
export const THEME_ID = 'minecraft';

/** Pinned release: texture paths inside the JAR change between versions */
export const MINECRAFT_VERSION = '1.21.4';

/** Mojang's version manifest */
export const MANIFEST_URL = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';

export const FONT_ATLAS = 'assets/minecraft/textures/font/ascii.png';
export const BUTTON = 'assets/minecraft/textures/gui/sprites/widget/button.png';
export const BUTTON_HIGHLIGHTED = 'assets/minecraft/textures/gui/sprites/widget/button_highlighted.png';
export const panorama = (i: number) => `assets/minecraft/textures/gui/title/background/panorama_${i}.png`;
export const HOTBAR = 'assets/minecraft/textures/gui/sprites/hud/hotbar.png';
export const HOTBAR_SELECTION = 'assets/minecraft/textures/gui/sprites/hud/hotbar_selection.png';
export const LOGO = 'assets/minecraft/textures/gui/title/minecraft.png';

/** Client JAR entries the theme needs */
export const MINECRAFT_ENTRIES: readonly string[] = [
  FONT_ATLAS,
  BUTTON,
  BUTTON_HIGHLIGHTED,
  ...[0, 1, 2, 3, 4, 5].map(panorama),
  HOTBAR,
  HOTBAR_SELECTION,
  LOGO,
  ...Object.values(NAV_ITEM_TEXTURE),
];

/** Loading error; `offline` means Mojang is unreachable and retrying helps */
export interface MinecraftResourceError {
  status: number | null;
  code: string;
  message: string;
  offline: boolean;
}

export interface MinecraftResources {
  phase: 'manifest' | 'jar' | 'entries' | 'ready' | 'error';
  done: number;
  total: number;
  /** Proxy URL per MINECRAFT_ENTRIES entry, complete only at `ready` */
  urls: Record<string, string>;
  /** Proxy URL per sound; empty while the asset index is missing, the theme stays silent then */
  soundUrls: SoundUrls;
  error:MinecraftResourceError | null;
  retry: () => void;
}

class ResourceError extends Error implements MinecraftResourceError {
  constructor(
    readonly status: number | null,
    readonly code: string,
    message: string,
    readonly offline: boolean,
  ) {
    super(message);
  }
}

// Turn the proxy's error response, `{ code, message }`, into a readable error
async function proxyError(res: Response): Promise<ResourceError> {
  let code = `http_${res.status}`;
  let detail = res.statusText;
  try {
    const body = (await res.json()) as { code?: unknown; message?: unknown };
    if (typeof body.code === 'string') code = body.code;
    if (typeof body.message === 'string') detail = body.message;
  } catch {
    // not JSON
  }
  if (res.status === 403) {
    return new ResourceError(403, code, `Missing domain permission for Mojang in the manifest (permissions.network): ${detail}`, false);
  }
  if (res.status === 502 || res.status === 504) return new ResourceError(res.status, code, `Mojang unreachable: ${detail}`, true);
  return new ResourceError(res.status, code, detail || `HTTP ${res.status}`, false);
}

// Fetch a resource via the proxy; logs the cache header as evidence of hit/miss
async function proxied(proxyUrl: string, label: string, signal?: AbortSignal): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(proxyUrl, { signal });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new ResourceError(null, 'network', e instanceof Error ? e.message : 'Network error', true);
  }
  if (!res.ok) throw await proxyError(res);
  console.info(`[minecraft] ${label}`, { cache: res.headers.get('X-NULLRADIX-Cache') });
  return res;
}

/** Version JSON, as far as the theme reads it */
export interface VersionJson {
  downloads?: { client?: { url?: string } };
  assetIndex?: { url?: string };
}

/** Client JAR URL of a version: version list → version JSON → `downloads.client.url` */
export async function resolveClientJar(themeId: string, version: string, signal?: AbortSignal): Promise<string> {
  return (await resolveVersion(themeId, version, signal)).jar;
}

// Version JSON and JAR URL; the version JSON is reused to resolve the sounds
async function resolveVersion(themeId: string, version: string, signal?: AbortSignal): Promise<{ jar: string; meta: VersionJson }> {
  const manifest = (await (await proxied(themeAssetUrl(themeId, MANIFEST_URL), 'version list', signal)).json()) as {
    versions?: { id: string; url: string }[];
  };
  const entry = manifest.versions?.find((v) => v.id === version);
  if (!entry) throw new ResourceError(null, 'version_not_found', `Minecraft ${version} is not in Mojang's version list.`, false);
  const meta = (await (await proxied(themeAssetUrl(themeId, entry.url), `version JSON ${version}`, signal)).json()) as VersionJson;
  const jar = meta.downloads?.client?.url;
  if (!jar) throw new ResourceError(null, 'client_jar_missing', `Version JSON ${version} names no client JAR.`, false);
  return { jar, meta };
}

type State = Omit<MinecraftResources, 'retry'>;

const initial = (): State => ({ phase: 'manifest', done: 0, total: MINECRAFT_ENTRIES.length, urls: {}, soundUrls: {}, error: null });

/** Loads all entries; `retry` restarts after an error */
export function useMinecraftResources(): MinecraftResources {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State>(initial);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    const update = (next: Partial<State>) => {
      if (!signal.aborted) setState((prev) => ({ ...prev, ...next }));
    };
    setState(initial());

    (async () => {
      const { jar, meta } = await resolveVersion(THEME_ID, MINECRAFT_VERSION, signal);
      // Sounds load on the side: they don't count toward progress and don't hold up the gate
      void resolveSoundUrls(THEME_ID, meta, signal).then((soundUrls) => update({ soundUrls }));
      update({ phase: 'entries' });
      const urls: Record<string, string> = {};
      // Sequential: the first entry pulls the JAR into the proxy cache, the rest hit it
      for (const [i, entry] of MINECRAFT_ENTRIES.entries()) {
        const url = themeAssetUrl(THEME_ID, jar, { entry });
        const res = await proxied(url, entry, signal);
        void res.body?.cancel().catch(() => {});
        urls[entry] = url;
        update({ done: i + 1, urls: { ...urls } });
      }
      update({ phase: 'ready' });
    })().catch((e: unknown) => {
      if (signal.aborted) return;
      const error =
        e instanceof ResourceError
          ? { status: e.status, code: e.code, message: e.message, offline: e.offline }
          : { status: null, code: 'unknown', message: e instanceof Error ? e.message : String(e), offline: false };
      update({ phase: 'error', error });
    });

    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, retry };
}
