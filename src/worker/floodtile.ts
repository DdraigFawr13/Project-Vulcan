// A flooded tile's page (6F Slice 8, V-306): how deep the water stands and since when, that it
// drains as the river falls, the highest remembered flood's line, the silt to come and the walking
// pace. Words from the weather's state and the engine's answers (GAME-02).
import { content } from '../content/index.ts';
import {
  corridorOf,
  floodWitnesses,
  recordOf,
  TICKS_PER_DAY,
  type WorldState,
} from '../engine/index.ts';
import { dayOf } from './when.ts';
import { plural } from './words.ts';

const m = (cm: number): string => `${Math.floor(cm / 100)}.${Math.floor((cm % 100) / 10)}`;

/** The flood rows of surface tile `i`, none on dry ground off the river's corridor. */
export function tileFlood(w: WorldState, i: number): { flood?: [string, string][] } {
  const map = w.map;
  const over = corridorOf(content, map).over[i]!;
  if (over < 0) return {};
  const dials = content.seasons.river;
  const s = w.systems['weather'] ?? {};
  const rows: [string, string][] = [];
  if (map.wet[i] && !map.water[i]) {
    const deep = Math.max(10, (s['river'] ?? 0) - dials.bank - over);
    const line = recordOf(w, map.tileCauses[i]!);
    const days = line ? Math.floor((w.tick - line.tick) / TICKS_PER_DAY) + 1 : 0;
    const since = line ? ` since ${dayOf(line.tick)} (${plural(days, 'day')})` : '';
    rows.push(['flooded', `under water about ${m(deep)} m${since}; it drains as the river falls`]);
    rows.push(['walking', `wading, at least ${plural(dials.wade, 'minute')} a tile`]);
  }
  const seen = floodWitnesses(w, content);
  if (seen && over < seen.note.over)
    rows.push([
      'flood line',
      `under the flood of Year ${seen.note.year}, which ${seen.note.who} remembers`,
    ]);
  if (map.silt[i])
    rows.push([
      'silt',
      `richer ground: +${map.silt[i]! * dials.silt.gain} fertility, less each year for ${plural(map.silt[i]!, 'year')}`,
    ]);
  return rows.length ? { flood: rows } : {};
}
