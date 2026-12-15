// P7 Slice 6's tests for the bargain-witch: `taught`, a taught and grown Gifted of one of the
// schools in `id` ("mind|life"), citing the line they were taught; `station`, a furniture piece
// of kind `id` (the still) stands in the valley, citing the line that made it.
import type { CallingTest, EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { lower } from '../core/index.ts';
import { piecesOf } from '../build/index.ts';
import { grown } from '../family/index.ts';
import { giftOf, isGifted } from '../gift/index.ts';
import type { Measure } from './bar.ts';

const none = (word = ''): Measure => ({ pass: false, score: 0, word, skill: '', cite: 0 });

/** Taught in one of the schools of `t.id`; {n} the school. */
function taughtTest(
  world: WorldState,
  content: EngineContent,
  p: EntityRow,
  t: CallingTest,
): Measure {
  const g = giftOf(world, p.id);
  const school = (g?.['school'] as string) ?? '';
  if (!g?.['taught'] || !isGifted(content, g['tier'] as string)) return none();
  if (!grown(world, content, p) || !(t.id ?? '').split('|').includes(school)) return none();
  const name = lower(content.schools.find((s) => s.id === school)?.name ?? school);
  return { pass: true, score: 1, word: t.word.replace('{n}', name), skill: '', cite: 0 };
}

/** A piece of kind `t.id` is made and stands. */
function stationTest(world: WorldState, t: CallingTest): Measure {
  const piece = piecesOf(world, t.id)[0];
  if (!piece) return none();
  return { pass: true, score: 1, word: t.word, skill: '', cite: (piece['line'] as number) ?? 0 };
}

/** The tests this file answers. */
export const CUNNING = new Set(['taught', 'station']);

/** One of `CUNNING`'s tests. */
export const cunningTest = (
  world: WorldState,
  content: EngineContent,
  p: EntityRow,
  t: CallingTest,
): Measure => (t.test === 'taught' ? taughtTest(world, content, p, t) : stationTest(world, t));
