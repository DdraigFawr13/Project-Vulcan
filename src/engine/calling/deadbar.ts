// P7 Slice 8's tests for the necromancer (V-357 q1): `mourns`, `p` holds a fresh memory of losing
// one close (callings.json `dark.dead.close`), come within `from` days, whose grave or cairn is on
// the ground, filled, a grown-up's, citing the memory, {n} the dead's name; `deadbook`, `p` holds a book
// of the dead (`dark.dead.book`), or one lies in the valley unowned.
import type { CallingTest, EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { TICKS_PER_DAY } from '../core/index.ts';
import { onGround } from '../build/index.ts';
import { itemsOf } from '../goods/index.ts';
import { personName } from '../entity/index.ts';
import { memoriesOf } from '../needs/index.ts';
import type { Measure } from './bar.ts';

interface Seen {
  world: WorldState;
  content: EngineContent;
}

const none = (): Measure => ({ pass: false, score: 0, word: '', skill: '', cite: 0 });

/** The grave `p` mourns: the dead of a fresh `close` memory begun within `from` days. */
function mournsTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const { world, content } = s;
  const close = new Set(content.callings.dark.dead.close);
  const since = world.tick - (t.from ?? 0) * TICKS_PER_DAY;
  const graves = new Map(
    onGround(world)
      .filter((g) => g['state'] === 'filled' && !g['young'])
      .map((g) => [g['person'] as number, g]),
  );
  const m = memoriesOf(world, p.id)
    .filter((x) => close.has(x['memory'] as string) && (x['since'] as number) >= since)
    .filter((x) => graves.has(x['about'] as number))
    .sort((a, b) => (b['line'] as number) - (a['line'] as number))[0];
  if (!m) return none();
  const about = m['about'] as number;
  const word = t.word.replace('{n}', personName(world, about));
  return { pass: true, score: 1, word, skill: '', cite: m['line'] as number, about };
}

/** A book of the dead held by `p`, or lying unowned. */
function deadbookTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const kind = s.content.callings.dark.dead.book;
  const book = itemsOf(s.world).find(
    (i) => i['kind'] === kind && (i['owner'] === p.id || !i['owner']),
  );
  if (!book) return none();
  return { pass: true, score: 1, word: t.word, skill: '', cite: 0 };
}

/** The tests this file answers. */
export const DEAD = new Set(['mourns', 'deadbook']);

/** One of `DEAD`'s tests. */
export const deadTest = (
  world: WorldState,
  content: EngineContent,
  p: EntityRow,
  t: CallingTest,
): Measure =>
  t.test === 'mourns'
    ? mournsTest({ world, content }, p, t)
    : deadbookTest({ world, content }, p, t);
