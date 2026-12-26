// The Build sheet's Caves row (P8 Slice 7, V-434 q3): the miners' order, each opened cave with
// something in it (how big, where, what is known to live there, whether it is walled), and what
// walling the open ones takes. Pure reads of the engine's answers (GAME-02).
import { content } from '../content/index.ts';
import {
  beastDef,
  beastWords,
  breachesOf,
  breachLine,
  breachNow,
  densOf,
  haveOf,
  wallNeed,
  wallsOrdered,
  type EntityRow,
  type WorldState,
} from '../engine/index.ts';
import type { CavesRow } from './protocol-defence.ts';
import { fromGreen } from './wild.ts';
import { plural } from './words.ts';

/** What the valley knows of the life in cave `d`: its name once a sign or a coming told it. */
function livesIn(world: WorldState, d: EntityRow): string {
  const told = breachesOf(world).some((b) => b['den'] === d.id && (b['sign'] || b['up']));
  if (!told) return 'something lives in it';
  const { who, live } = beastWords(beastDef(content, d), d['left'] as number);
  return `${who} ${live} in it`;
}

/** The Caves row; none until the miners have opened a cave with something in it. */
export function cavesRow(world: WorldState): { caves?: CavesRow } {
  const dens = densOf(world).filter((d) => d['state'] !== 'empty');
  if (!dens.length) return {};
  const wall = wallsOrdered(world);
  const shut = dens.filter((d) => d['state'] === 'walled').length;
  const known = breachLine(world) ? breachNow(world) : undefined;
  const { gaps, stone } = wallNeed(world, content);
  const { item } = content.below.wall;
  const have = haveOf(world, content, item);
  const open = dens.length - shut;
  const counts = [...(open ? [`${open} open`] : []), ...(shut ? [`${shut} walled up`] : [])];
  const stir = known && dens.find((d) => d.id === known['den']);
  return {
    caves: {
      order: wall ? 'wall' : 'open',
      now: stir ? livesIn(world, stir).replace(' in it', ' below') : counts.join(', '),
      ...(stir && { look: true }),
      dens: dens.map((d) => {
        const at = fromGreen(world, d['x'] as number, d['y'] as number);
        const state = d['state'] === 'walled' ? 'Walled up' : 'Open';
        return {
          id: d.id,
          text: `Cave of ${plural(d['size'] as number, 'tile')} on level ${d['z'] as number}, ${at}`,
          state: `${state}; ${livesIn(world, d)}`,
        };
      }),
      ...(gaps && {
        need: `Walling ${open === 1 ? 'it' : 'them'} up takes ${stone} ${item} for ${plural(gaps, 'gap')}; we hold ${have}.`,
      }),
    },
  };
}
