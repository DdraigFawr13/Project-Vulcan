// The restless dead, as the page shows them (P8 Slice 7 part 2, V-434 q5): drawn with the wild
// animals while they walk, and the page a tap on one opens. Pure reads of the world and content.
import { content } from '../content/index.ts';
import {
  cairnsOrdered,
  entityOf,
  hostNow,
  recordOf,
  walkersOfHost,
  type EntityRow,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import { facingOf } from './beastview.ts';
import type { LedgerLine } from './protocol.ts';
import type { AnimalPage, AnimalView } from './protocol-wild.ts';

/** Those of the dead abroad now. */
export function walkersView(world: WorldState): AnimalView[] {
  const host = hostNow(world);
  if (!host) return [];
  return walkersOfHost(world, host)
    .filter((w) => w['state'] === 'in' || w['state'] === 'off')
    .map((w) => ({
      ...{ id: w.id, kind: 'dead', x: w['x'] as number, y: w['y'] as number },
      facing: facingOf(world, w),
      moving: (w['path'] as number[]).length > 0,
    }));
}

/** What one is doing, by whom it seeks. */
function doingOf(world: WorldState, w: EntityRow): string {
  if (w['state'] === 'off') return 'Going back to the grave';
  const to = entityOf(world, 'person', w['to'] as number)?.['name'] as string | undefined;
  const why = {
    robber: 'who robbed the grave',
    killer: 'who did the killing',
    kin: 'their own kin',
  };
  const whom = to
    ? `the door of ${to}, ${why[w['goal'] as keyof typeof why]}`
    : 'the green, with nobody left to seek';
  if ((w['path'] as number[]).length) return `Making for ${whom}`;
  return `Standing ${to ? 'at' : 'on'} ${whom}`;
}

/** The page of the walking dead `id`; undefined once they lie still. */
export function walkerPage(
  world: WorldState,
  id: number,
  lineOf: (e: SimEvent | Stub) => LedgerLine,
): AnimalPage | undefined {
  const w = entityOf(world, 'walker', id);
  const host = w && hostNow(world);
  if (!host || w['state'] === 'laid') return undefined;
  const { nights } = content.host;
  const lines = [host['night'], host['rose']]
    .filter((n, i, all) => n && all.indexOf(n) === i)
    .map((n) => recordOf(world, n as number))
    .filter((e) => !!e);
  return {
    id,
    title: (w['name'] as string).replace(/^./, (c) => c.toUpperCase()),
    who: `Risen, night ${Math.min((host['nights'] as number) + 1, nights)} of ${nights}`,
    rows: [
      ['Doing now', doingOf(world, w)],
      ['Strikes', 'Only a grown-up who stands in the way, never a child or their own kin'],
      ['Laid down by', 'Whoever stands and wins, a pyre, or a cairn'],
      ...(cairnsOrdered(world)
        ? ([['Cairns', "Ordered, at the day's end"]] as [string, string][])
        : []),
    ],
    lines: lines.map(lineOf),
  };
}
