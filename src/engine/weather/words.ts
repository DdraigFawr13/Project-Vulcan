// The words for the valley's weather: each forked kind's entry in seasons.json, by temperature.
import type { EngineContent } from '../core/index.ts';

/** The words for a spell of weather kind `kind` (an index into content.weather) at `temp`. */
export function weatherWords(content: EngineContent, kind: number, temp: number): string {
  const def = seasonal(content, kind);
  return (def.words.find((w) => temp < w.below) ?? def.words.at(-1)!).words;
}

export const seasonal = (content: EngineContent, kind: number) => {
  const id = content.weather[kind]!.id;
  const def = content.seasons.kinds.find((k) => k.weather === id);
  if (!def) throw new Error(`seasons.json has no entry for the weather "${id}".`);
  return def;
};
