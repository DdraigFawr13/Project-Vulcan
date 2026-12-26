// The Build sheet's Caves row (P8 Slice 7, V-434 q3): the miners' order, each opened cave with
// something in it (how big, where, what is known to live there, whether it is walled), and what
// walling the open ones takes. Pure reads of the engine's answers (GAME-02).
import { content } from '../content/index.ts';
import {
  breachLine,
  breachNow,
  densOf,
  cutOff,
  haveOf,
  knownWords,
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
  const { who, live } = knownWords(world, content, d);
  return `${who} ${live} in it`;
}

/** The Caves row; none until the miners have opened a cave with something in it. */
export function cavesRow(world: WorldState): { caves?: CavesRow } {
  const dens = densOf(world).filter((d) => d['state'] !== 'empty');
  if (!dens.length) return {};
  const wall = wallsOrdered(world);
  // A cave with no way in from the green lies behind another's walls, or a fall in the mine.
  const state = (d: EntityRow) =>
    d['state'] === 'walled' ? 'Walled up' : cutOff(world, content, d) ? 'Cut off' : 'Open';
  const shut = dens.filter((d) => state(d) !== 'Open').length;
  const known = breachLine(world) ? breachNow(world) : undefined;
  const { gaps, caves, stone } = wallNeed(world, content);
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
        return {
          id: d.id,
          text: `Cave of ${plural(d['size'] as number, 'tile')} on level ${d['z'] as number}, ${at}`,
          state: `${state(d)}; ${livesIn(world, d)}`,
        };
      }),
      ...(gaps && {
        need: `Walling ${caves === 1 ? 'it' : 'them'} up takes ${stone} ${item} for ${plural(gaps, 'gap')}; we hold ${have}.`,
      }),
    },
  };
}
