// P7 Slice 6's tests for the bargain-witch: `taught`, a taught and grown Gifted of one of the
// schools in `id` ("mind|life"), citing the line they were taught; `station`, a furniture piece
// of kind `id` (the still) stands in the valley, citing the line that made it. Part 4b's turns:
// `kindness`, she holds a fresh memory of `id` ("a|b") about one she cursed (the `curse` table,
// read as data); `pedlar`, at her path's last stage, her trade known (the path's `known`, or a
// curse of hers traced), a pedlar's cart (the market's `cart` table) came since the stage began.
// P7 Slice 8's `mourns` and `deadbook` are answered by deadbar.ts.
// P7 Slice 7 part 3, the weather-caller: `sky`, a drought `from` days past its start for a Gifted
// of water, a hard frost for one of air (entity `skyNeed`), citing the drought or the spell.
import type { CallingTest, EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { lower } from '../core/index.ts';
import { piecesOf } from '../build/index.ts';
import { holyStone, pathOf, personOf, skyNeed, stoneName } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { giftOf, isGifted } from '../gift/index.ts';
import type { Measure } from './bar.ts';
import { DEAD, deadTest } from './deadbar.ts';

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

const cursesBy = (world: WorldState, p: EntityRow): EntityRow[] =>
  (world.entities['curse'] ?? []).filter((r) => r['witch'] === p.id);

/** She holds a memory of one of `t.id` about one she cursed; {about} their name. */
function kindnessTest(world: WorldState, p: EntityRow, t: CallingTest): Measure {
  const cursed = new Set(cursesBy(world, p).map((r) => r['target'] as number));
  const ids = (t.id ?? '').split('|');
  const m = (world.entities['memory'] ?? [])
    .filter((x) => x['person'] === p.id && (x['until'] as number) > world.tick)
    .filter((x) => ids.includes(x['memory'] as string) && cursed.has(x['about'] as number))
    .sort((a, b) => (b['line'] as number) - (a['line'] as number))[0];
  const who = m && personOf(world, m['about']);
  if (!m || !who) return none();
  const word = t.word.replace('{about}', who['name'] as string);
  return { pass: true, score: 1, word, skill: '', cite: m['line'] as number };
}

/** At her path's last stage, known, a cart came since the stage began; cites the cart. */
function pedlarTest(world: WorldState, content: EngineContent, p: EntityRow, t: CallingTest) {
  const row = pathOf(world, p.id);
  const def = row && content.callings.callings.find((c) => c.id === row['path']);
  if (!row || !def || (row['stage'] as number) < def.stages.length - 1) return none();
  const known = (row['known'] as number) > 0 || cursesBy(world, p).some((r) => r['traced']);
  const cart = (world.entities['cart'] ?? [])
    .map((c) => c['line'] as number)
    .filter((l) => l > (row['line'] as number))
    .sort((a, b) => b - a)[0];
  if (!known || !cart) return none();
  return { pass: true, score: 1, word: t.word, skill: '', cite: cart };
}

/** What the sky asks of their school now; {n} the drought or the frost in words. */
function skyTest(world: WorldState, content: EngineContent, p: EntityRow, t: CallingTest) {
  const school = (giftOf(world, p.id)?.['school'] as string) ?? '';
  const need = skyNeed(world, content, school, t.from ?? content.callings.dark.sky.after);
  if (!need) return none();
  const words = content.callings.dark.sky.words[need.kind]
    .replace('{days}', String(need.days))
    .replace('{temp}', String(need.temp));
  return { pass: true, score: 1, word: t.word.replace('{n}', words), skill: '', cite: need.cite };
}

/** Part 4: the hungry stone's ground stands (entity `holyStone`); {n} it in words, citing its
 * finishing. */
function stoneTest(world: WorldState, content: EngineContent, t: CallingTest): Measure {
  const s = holyStone(world, content);
  if (!s) return none();
  const words = content.callings.dark.stone.words.stone
    .replace('{what}', stoneName(content, s.row))
    .replace('{school}', lower(content.schools.find((x) => x.id === s.school)?.name ?? s.school));
  const word = t.word.replace('{n}', words);
  return { pass: true, score: 1, word, skill: '', cite: (s.row['ended'] as number) ?? 0 };
}

/** The tests this file answers. */
export const CUNNING = new Set([
  'taught',
  'station',
  'kindness',
  'pedlar',
  'sky',
  'stone',
  ...DEAD,
]);

/** One of `CUNNING`'s tests. */
export function cunningTest(
  world: WorldState,
  content: EngineContent,
  p: EntityRow,
  t: CallingTest,
): Measure {
  if (DEAD.has(t.test)) return deadTest(world, content, p, t);
  if (t.test === 'taught') return taughtTest(world, content, p, t);
  if (t.test === 'kindness') return kindnessTest(world, p, t);
  if (t.test === 'pedlar') return pedlarTest(world, content, p, t);
  if (t.test === 'sky') return skyTest(world, content, p, t);
  if (t.test === 'stone') return stoneTest(world, content, t);
  return stationTest(world, t);
}
