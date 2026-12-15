// The marks on the land, gathered each hour from their owners' rows (6E Slice 7, V-327 q5): a
// grave with a wooden marker and a cairn (build `grave`), a gibbet (here), a carved stone (here)
// and a ruin (build `home`). Each with the story it brings back (the tale whose line is its
// event: the death, the ruin; the stone's own) and who it is about.
import type { EntityRow, WorldState } from '../core/index.ts';
import { onGround, ruinsOf } from '../build/index.ts';
import { tableOf } from '../entity/index.ts';
import { storiesOf } from '../tales/index.ts';
import { gibbetsOf, stonesOf } from './tables.ts';

export interface Mark {
  key: string;
  kind: string;
  x: number;
  y: number;
  about: number;
  name: string;
  story: EntityRow | undefined;
  line: number;
}

const storyOf = (world: WorldState, line: number): EntityRow | undefined =>
  line > 0 ? storiesOf(world).find((s) => s['event'] === line) : undefined;

const nameOf = (world: WorldState, id: unknown): string =>
  String(tableOf(world, 'person').find((p) => p.id === id)?.['name'] ?? 'someone');

const diedLine = (world: WorldState, person: unknown): number =>
  (tableOf(world, 'body').find((b) => b['person'] === person)?.['died'] as number) || 0;

function graveMarks(world: WorldState): Mark[] {
  return onGround(world)
    .filter((g) => g['state'] === 'filled' && (g['rite'] === 'cairn' || g['marker'] === 1))
    .map((g) => ({
      key: `g${g.id}`,
      kind: g['rite'] === 'cairn' ? 'cairn' : 'grave',
      x: g['x'] as number,
      y: g['y'] as number,
      about: g['person'] as number,
      name: nameOf(world, g['person']),
      story: storyOf(world, diedLine(world, g['person'])),
      line: g['buried'] as number,
    }));
}

/** Every mark standing now. */
export function marksOf(world: WorldState): Mark[] {
  const gibbets = gibbetsOf(world)
    .filter((r) => !r['fell'])
    .map((r) => ({
      ...{ key: `b${r.id}`, kind: 'gibbet', x: r['x'] as number, y: r['y'] as number },
      ...{ about: r['person'] as number, name: nameOf(world, r['person']) },
      ...{
        story: storyOf(world, diedLine(world, r['person'])) ?? storyOf(world, r['line'] as number),
        line: r['line'] as number,
      },
    }));
  const stones = stonesOf(world).map((r) => ({
    ...{ key: `s${r.id}`, kind: 'stone', x: r['x'] as number, y: r['y'] as number, about: 0 },
    ...{
      name: '',
      story: storiesOf(world).find((s) => s.id === r['story']),
      line: r['line'] as number,
    },
  }));
  const ruins = ruinsOf(world).map((h) => {
    const home = tableOf(world, 'home').find((r) => r['house'] === h.id)!;
    return {
      ...{ key: `r${h.id}`, kind: 'ruin', about: 0 },
      x: (h['x'] as number) + Math.floor((h['w'] as number) / 2),
      y: (h['y'] as number) + Math.floor((h['h'] as number) / 2),
      ...{ name: String(home['was'] ?? ''), story: storyOf(world, home['ruin'] as number) },
      line: home['ruin'] as number,
    };
  });
  return [...graveMarks(world), ...gibbets, ...stones, ...ruins];
}
