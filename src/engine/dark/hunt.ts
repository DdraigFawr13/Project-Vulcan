// The witch-hunter (P7 Slice 4, V-334 q3 and defaults): the zealot grown into a hunter of real
// magic. A stage that acts `hunt` marks the Gifted whose spell or sign they saw or heard of
// in the last `dark.hunt.days` (gift.json `sheet.tales` and `seen.claims`, the newest held); never
// a child, kin or a friend (`dark.blamed`, the same tale). A stage that acts `test` puts them to
// callings.json `dark.hunt.tests` in turn, one a `season` (`dark.tested`, a memory for the
// tested): iron over the door, salt on the step, a ducking in the cold river; they shame and
// chill, never kill. The naming is the zealot's accusation at the moot (zealot.ts); one cast out
// steps the hunter to the stage that acts `track`: each hour in the dark, `track` per cent, the
// hunter finds the cast-out Gifted at their camp and kills them (the avenger's `kill`, heard
// under the Killing law).
import { TICKS_PER_DAY, pronouns, type EntityRow } from '../core/index.ts';
import { talkersOf } from '../colony/index.ts';
import { alive, darkActs, kinOf, personOf, tableOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { isDark } from '../lamp/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { kill } from './kill.ts';
import { openPaths, secretOf } from './tables.ts';
import { endPath } from './end.ts';
import { blameOn } from './zealot.ts';

/** The living grown-up, not kin or a friend, whose magic `p` holds the newest tale of. */
function giftMark(ctx: SystemContext, p: EntityRow): EntityRow | undefined {
  const { world, content } = ctx;
  const tales = new Set([...content.gift.sheet.tales, ...content.gift.seen.claims]);
  const friends = new Set(talkersOf(world, content, p));
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  const held = new Set(
    tableOf(world, 'tale')
      .filter((t) => t['person'] === p.id)
      .filter((t) => day - (t['heard'] as number) <= content.callings.dark.hunt.days)
      .map((t) => t['story'] as number),
  );
  const ok = (q: EntityRow | undefined): q is EntityRow =>
    !!q &&
    q.id !== p.id &&
    q['status'] === 'alive' &&
    grown(world, content, q) &&
    !kinOf(world, p, q.id) &&
    !friends.has(q.id);
  const stories = tableOf(world, 'story')
    .filter((s) => held.has(s.id) && tales.has(s['tale'] as string))
    .sort((a, b) => (b['event'] as number) - (a['event'] as number));
  for (const s of stories) {
    const q = personOf(world, s['about']);
    if (ok(q)) return q;
  }
  return undefined;
}

/** One of the old tests, if a season has passed since the last. */
function testOne(ctx: SystemContext, row: EntityRow, p: EntityRow, q: EntityRow): void {
  const { world, content, state } = ctx;
  const h = content.callings.dark.hunt;
  const key = `test#${row.id}`;
  if (world.tick - (state[key] ?? -Infinity) < h.season * TICKS_PER_DAY) return;
  const n = state[`${key}#`] ?? 0;
  const t = h.tests[n % h.tests.length];
  if (!t) return;
  const pr = pronouns(q);
  const test = t.word.replace('{name}', q['name'] as string).replace(/\{they\}/g, pr.they);
  const line = ctx.emit('dark.tested', {
    causes: [state[`blame#${row.id}`] ?? 0, row['line'] as number].filter((c) => c > 0),
    actors: [q.id, p.id],
    data: { name: q['name'] as string, hunter: p['name'] as string, test, secret: secretOf(row) },
  });
  addMemory(ctx, q.id, t.memory, line, p.id);
  Object.assign(state, { [key]: world.tick, [`${key}#`]: n + 1 });
}

/** Daily: each witch-hunter marks whom they watch and tests them. */
export function huntDay(ctx: SystemContext): void {
  const { world, content } = ctx;
  for (const row of openPaths(world)) {
    const acts = darkActs(world, content, row['person'] as number);
    if (!acts.hunt) continue;
    const p = personOf(world, row['person'])!;
    if (p['status'] !== 'alive') continue;
    if (!row['about']) {
      const q = giftMark(ctx, p);
      if (q) blameOn(ctx, row, p, q);
      // Ready to name with nobody to name: the witch talk dies away.
      else if (acts.accuse) {
        endPath(ctx, row, 'dry', row['line'] as number, content.callings.dark.accuse.nobody);
        continue;
      }
    }
    const q = personOf(world, row['about']);
    if (acts.test && q?.['status'] === 'alive' && grown(world, content, q)) testOne(ctx, row, p, q);
  }
}

/** Hourly in the dark: a hunter awake finds the cast-out witch at their camp. */
export function huntKillings(ctx: SystemContext): void {
  const { world, content } = ctx;
  if (!isDark(content, world.tick)) return;
  const living = new Set(alive(world).map((x) => x.id));
  for (const row of openPaths(world)) {
    const p = personOf(world, row['person'])!;
    const per = darkActs(world, content, p.id).track ?? 0;
    const v = personOf(world, row['about']);
    if (!per || !living.has(p.id) || p['doing'] === 'sleep' || v?.['status'] !== 'outlaw') continue;
    if (ctx.rng().int(100) >= per) continue;
    kill(ctx, row, p, v);
  }
}
