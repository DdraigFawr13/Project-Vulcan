// Shafts as the page shows them (Bundle 2): the faint plans on the map, a plan's tile page, the
// signal that the Mining row may show and the ore asides on the Stock sheet. Every value is the
// engine's answer put into words (GAME-02); nothing here picks a tile or a person (V-041). Pure
// reads of the world, like fields.ts.
import { content } from '../content/index.ts';
import {
  haveOf,
  isAdit,
  recordOf,
  shaftsOf,
  type SimEvent,
  type Stub,
  type WorldState,
  itemName,
} from '../engine/index.ts';
import type { LedgerLine, TileView } from './protocol.ts';
import type { GoodsView } from './protocol-goods.ts';

const mine = content.work.mine;

/** Shafts planned or being sunk, for the map's faint plan layer. */
export const shaftPlans = (world: WorldState): GoodsView['shafts'] =>
  shaftsOf(world)
    .filter((s) => s['state'] === 'planned' || s['state'] === 'sinking')
    .map((s) => ({
      x: s['x'] as number,
      y: s['y'] as number,
      z: 0,
      state: s['state'] as string,
    }));

/** Any shaft has been planned and not sent back (or is done): the Mining row may show. */
export const miningShown = (world: WorldState): boolean =>
  shaftsOf(world).some((s) => s['state'] !== 'sent');

/** Minutes as hours in words: "4", or "1.5". */
const hours = (minutes: number): string => String(Math.round(minutes / 6) / 10);

/** What a shaft or adit plan is, the work it takes and what its digger is doing, in words; an
 * adit is driven in at a face by stairs, with no ladder (V-307). */
function shaftWords(adit: boolean, from: number, to: number, begun: boolean | undefined) {
  const ladder =
    adit || from
      ? ''
      : Object.entries(mine.ladder)
          .map(([kind, n]) => `${n} ${itemName(content, kind)}`)
          .join(' and ');
  const jobName = content.jobs.find((j) => j.id === mine.job)?.name ?? 'mining';
  const kind = adit ? 'adit' : 'shaft';
  return {
    adit,
    what: from
      ? `the ${kind} here sunk on down from level ${from} to level ${to}`
      : adit
        ? `an adit driven in at the face, down by stairs to level ${to}`
        : `a shaft${ladder ? ' with a ladder' : ''}, down to level ${to}`,
    work:
      `about ${hours(mine.shaft)} hours a level, ${hours(mine.shaft * (to - from))} in all, by whoever ` +
      `takes up ${jobName}${ladder ? `; ${ladder} for the ladder` : ''}`,
    doing: `${begun ? (adit ? 'driving' : 'sinking') : 'starting'} the ${kind}`,
  };
}

/** The shaft plan on surface tile (x, y), for its page. */
export function tileShaft(
  world: WorldState,
  x: number,
  y: number,
  lineOf: (e: SimEvent | Stub) => LedgerLine,
): Pick<TileView, 'shaft'> {
  const s = shaftsOf(world).find(
    (r) => r['x'] === x && r['y'] === y && (r['state'] === 'planned' || r['state'] === 'sinking'),
  );
  if (!s) return {};
  const to = s['to'] as number;
  // A mine sunk on deeper has the row of the mine it was, at the same place (V-434 q4).
  const was = shaftsOf(world).find((r) => r.id < s.id && r['x'] === x && r['y'] === y);
  const from = was && (s['depth'] as number) > 0 ? (was['to'] as number) : 0;
  const who = (world.entities['person'] ?? []).find(
    (p) => p['job'] === mine.job && p['task'] === 'sink' && p['plan'] === s.id,
  );
  const placed = recordOf(world, s['line'] as number);
  const words = shaftWords(isAdit(world, s.id), from, to, who && (s['depth'] as number) > 0);
  return {
    shaft: {
      id: s.id,
      state: s['state'] as string,
      ...(words.adit && { adit: true }),
      what: words.what,
      why: s['why'] as string,
      work: words.work,
      ...(who && { here: `${who['name'] as string}, ${words.doing}` }),
      back: s['state'] === 'planned' && !s['depth'] && !s['sentBack'] && !who,
      ...(placed && { placed: lineOf(placed) }),
    },
  };
}

/** An ingot plate's aside: `{ore}` in its note is the ore held, from the engine. */
export const stockNote = (world: WorldState, good: string, note: string): string =>
  note.replace('{ore}', String(haveOf(world, content, good.replace(/-ingot$/, '-ore'))));
