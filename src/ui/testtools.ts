// The test tools row (test mode only, badged TEST MODE): the direct levers kept for trying things
// out, never shown in the ordinary game, where colonists choose their own work (V-015, V-041).
// Cut stairs or sink a shaft, mark a tree to fell, add a tile to the store, and since P3.1 plan
// a part on a tile or order one down (colonists site buildings themselves from P3.7, V-049).
import type { TileView } from '../worker/index.ts';
import { el } from './dom.ts';

export type TestOrder =
  | 'cutStairs'
  | 'sinkShaft'
  | 'findSeam'
  | 'markFell'
  | 'markStore'
  | 'placeBuilding'
  | 'deconstruct'
  | 'raiseRiver'
  | 'raiseMarks'
  | 'holdWay'
  | 'showMagic'
  | 'showFight'
  | 'showRaid'
  | 'showFire'
  | 'showBreach'
  | 'wakeDead'
  | 'showDragon';

/** The parts the row offers to plan, with their buttons' words. */
const PLANS = [
  ['Plan stone wall', 'wall-stone'],
  ['Plan wood wall', 'wall-wood'],
  ['Plan floor (wood)', 'floor-wood'],
  ['Plan door (wood)', 'door-wood'],
  ['Plan stair down (wood)', 'stair-wood'],
  // 6F Slice 8: the joined works' pictures, to look at.
  ['Plan flood bank', 'bank-earth'],
  ['Plan terrace', 'terrace-drystone'],
] as const;

/** The row for `tile`, or nothing when no tool applies there; `depth` levels lie below. */
export function testTools(
  tile: TileView,
  depth: number,
  order: (kind: TestOrder, arg?: number | string) => void,
): HTMLElement[] {
  const tools: HTMLElement[] = [];
  const add = (label: string, kind: TestOrder, arg?: number | string) => {
    const button = el('button', { type: 'button' }, label);
    button.addEventListener('click', () => order(kind, arg));
    tools.push(button);
  };
  if (tile.z < depth && !tile.ways?.down && !tile.plan) {
    add('Cut stairs down', 'cutStairs');
    add(`Sink a shaft to −${depth}`, 'sinkShaft', depth);
  }
  if (tile.tree && !tile.marked) add('Mark to fell', 'markFell');
  if (tile.open) add('Add to store', 'markStore');
  if (tile.z === 0 && !tile.plan) {
    for (const [label, part] of PLANS) add(label, 'placeBuilding', part);
    // Ores are hidden (V-215): the nearest iron seam found, as if spotted.
    add('Find an iron seam', 'findSeam', 'iron');
    // The river rises 2.5 m at once (6F Slice 8): a spate and a flood to look at.
    add('Raise the river', 'raiseRiver', 250);
    // One of each mark on the land, east from here (6E Slice 8): real ones are rare.
    add('Raise every mark', 'raiseMarks');
    add('Make it the hard town', 'holdWay');
    // P7 Slice 9: the magic the screens show, laid at once (real Gifted are rare).
    add('Show the magic', 'showMagic');
    // P8 Slice 3 part 4: a fight on the map, laid at once (real ones wait on a hungry pack).
    add('Show a fight', 'showFight');
    // P8 Slice 5: a hostile neighbour's raid begun at once.
    add('Bring raiders', 'showRaid');
    // P8 Slice 6: the thatched house nearest the green set alight.
    add('Set a fire', 'showFire');
    // P8 Slice 7: a cave opened if none is, and what lives in it up at once.
    add('Bring beasts up', 'showBreach');
    // And the restless dead, up from their graves at once.
    add('Wake the dead', 'wakeDead');
    // P8 Slice 9: a dragon down by the green at once.
    add('Bring a dragon', 'showDragon');
  }
  if (tile.plan && tile.plan.state !== 'down') add('Take down', 'deconstruct');
  if (!tools.length && !tile.marked) return [];
  const head = el('p', {}, 'Test tools');
  head.append(el('span', { class: 'tag', 'data-testid': 'test-mode' }, 'TEST MODE'));
  const row = el('div', { class: 'row' });
  row.append(...tools);
  return [
    head,
    ...(tile.marked
      ? [el('p', { class: 'note' }, 'Marked to fell: the next free feller takes it.')]
      : []),
    row,
    el(
      'p',
      { class: 'muted' },
      'Direct orders for testing only. In the game the band chooses its own work from the Stock levels.',
    ),
  ];
}
