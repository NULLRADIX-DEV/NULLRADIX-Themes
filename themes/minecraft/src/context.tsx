// Proxy URLs of the loaded Minecraft resources (font, logo, item icons, sounds) below the shell
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { SoundUrls } from './sounds.js';

/** Shell sounds: proxy URLs and the Audio objects, created once per URL */
interface Sounds {
  urls: SoundUrls;
  players: Map<string, HTMLAudioElement>;
}

const ResourcesContext = createContext<Record<string, string>>({});
const SoundsContext = createContext<Sounds>({ urls: {}, players: new Map() });

const NO_SOUNDS: SoundUrls = {};

export function ResourcesProvider({
  urls,
  soundUrls = NO_SOUNDS,
  children,
}: {
  urls: Record<string, string>;
  soundUrls?: SoundUrls;
  children?: ReactNode;
}) {
  const [players] = useState(() => new Map<string, HTMLAudioElement>());
  const sounds = useMemo(() => ({ urls: soundUrls, players }), [soundUrls, players]);
  return (
    <ResourcesContext.Provider value={urls}>
      <SoundsContext.Provider value={sounds}>{children}</SoundsContext.Provider>
    </ResourcesContext.Provider>
  );
}

/** Proxy URL of a JAR entry, or undefined while missing (loading, offline, outside the shell) */
export function useResourceUrl(entry: string): string | undefined {
  return useContext(ResourcesContext)[entry];
}

/** Sound proxy URLs (empty while the asset index is missing) and the shell's audio cache */
export function useSounds(): Sounds {
  return useContext(SoundsContext);
}
