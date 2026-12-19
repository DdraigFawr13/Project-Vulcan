// A dark path's days (6E Slice 1, V-250 q2, V-253): daily at callings.json `hour`, each path
// walked is looked at. A holder dead or gone ends it (no line: their going is one). A turning
// point met with something new since the stage began (or, with `fed`, since the last feed; with
// `stage`, only from that stage on) steps them back one stage, or ends it (with `odds`, only that
// many times in 100 a day). With
// no feed in `dark.starve` days they step back on their own; past the first stage, the path ends
// (`dry`). After `hold` days on a stage, fed since it began, and passing the next stage's bar,
// they go down a stage: the line names the feed and the days. A stash past `dark.rich.count`
// held `rich.days` at the last stage ends it quietly rich.
import { list, TICKS_PER_DAY, type CallingDef, type EntityRow } from '../core/index.ts';
import { byTrust, measure, type Seen } from '../calling/index.ts';
import { talkersOf } from '../colony/index.ts';
import { alive, pathOf, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { itemsOf } from '../goods/index.ts';
import { addMemory, heldMemoriesOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { causesOf } from './open.ts';
import { daysSince, endPath, nameThem, stepBack, unhoard } from './end.ts';
import { chest, robbed } from './hoard.ts';
import { laidOtherwise } from './laid.ts';
import { reached, victimGone } from './reach.ts';
import { defOf, openPaths, secretOf } from './tables.ts';

/** The tick and line of `row`'s last feed: an `event` feed's (written as lines come in, watch.ts),
 * or the newest refresh of a `memory` feed. */
function lastFed(ctx: SystemContext, row: EntityRow, def: CallingDef): [number, number] {
  const feed = def.stages[row['stage'] as number]?.feed;
  let fed: [number, number] = [row['fed'] as number, row['feedLine'] as number];
  if (feed?.memory) {
    const m = heldMemoriesOf(ctx.world, row['person'] as number).find(
      (x) => x['memory'] === feed.memory,
    );
    const at = ((m?.['last'] as number) ?? -1) * TICKS_PER_DAY;
    if (m && at > fed[0]) fed = [at, m['line'] as number];
  }
  return fed;
}

/** A turning point met with something new since the stage began: back a stage, or the end. */
function turned(s: Seen, ctx: SystemContext, row: EntityRow, def: CallingDef, p: EntityRow) {
  const stage = row['stage'] as number;
  const hold = def.stages[stage]?.hold ?? ctx.content.callings.dark.hold;
  for (const t of def.turns ?? []) {
    if (stage < (t.stage ?? 0)) continue;
    const m = measure(s, p, t);
    const since = t.fed ? Math.max(row['line'] as number, lastFed(ctx, row, def)[1]) : row['line'];
    const fresh =
      m.cite > 0 ? m.cite > (since as number) : daysSince(ctx, row['since'] as number) >= hold;
    if (!m.pass || !fresh || (t.odds !== undefined && ctx.rng().int(100) >= t.odds)) continue;
    if (t.byname)
      nameThem(
        ctx,
        p,
        t.byname,
        `${p['name'] as string} ${m.word}.`,
        m.cite || (row['line'] as number),
      );
    if (t.end) endPath(ctx, row, t.end, m.cite, m.word);
    else stepBack(ctx, row, m.word, m.cite);
    return true;
  }
  return false;
}

/** On reaching a stage with `teach`, a friend not on a path gets its memory about them. */
function teach(ctx: SystemContext, p: EntityRow, memory: string | undefined, line: number): void {
  const { world, content } = ctx;
  if (!memory) return;
  const friend = talkersOf(world, content, p)
    .map((id) => personOf(world, id)!)
    .filter((q) => q && q['status'] === 'alive' && grown(world, content, q) && !pathOf(world, q.id))
    .sort((a, b) => a.id - b.id)[0];
  if (friend) addMemory(ctx, friend.id, memory, line, p.id);
}

/** Down a stage, once its hold is served, fed since and the next bar passed. */
function climb(s: Seen, ctx: SystemContext, row: EntityRow, def: CallingDef, p: EntityRow) {
  const stage = row['stage'] as number;
  const now = def.stages[stage]!;
  const next = def.stages[stage + 1];
  const days = daysSince(ctx, row['since'] as number);
  const [fedAt, fedLine] = lastFed(ctx, row, def);
  // A stage that hunts one cast out is reached only at the moot (zealot.ts), never by days.
  if (
    !next ||
    next.acts?.track ||
    days < (now.hold ?? ctx.content.callings.dark.hold) ||
    (now.feed && fedAt <= (row['since'] as number))
  )
    return;
  const m = next.bar.map((t) => measure({ ...s, foe: row['about'] as number }, p, t));
  if (!m.every((x) => x.pass)) return;
  const words = list([now.feed?.word ?? '', ...m.map((x) => x.word)].filter(Boolean));
  const why = words ? `${words}; ${days} days on` : `${days} days on`;
  const line = ctx.emit('dark.stage', {
    causes: [fedLine, row['line'] as number, ...(m.length ? causesOf(ctx, p, m) : [])].filter(
      (c) => c > 0,
    ),
    actors: [p.id],
    data: {
      ...{ name: p['name'] as string, path: def.id, sign: next.sign, why, words, days },
      secret: secretOf(row),
    },
  });
  Object.assign(row, { stage: stage + 1, since: ctx.world.tick, line });
  teach(ctx, p, next.teach, line);
  reached(ctx, row, next, p, line);
}

/** A stash past `rich.count` held `rich.days` at the last stage: quietly rich. */
function rich(ctx: SystemContext, row: EntityRow, def: CallingDef): boolean {
  const r = ctx.content.callings.dark.rich;
  if (!def.ends?.['rich'] || (row['stage'] as number) < def.stages.length - 1) return false;
  const hid = itemsOf(ctx.world)
    .filter((i) => i['owner'] === row['person'] && i['state'] === 'hid')
    .reduce((n, i) => n + (i['count'] as number), 0);
  if (hid < r.count) row['rich'] = 0;
  else if (!row['rich']) row['rich'] = ctx.world.tick;
  else if (daysSince(ctx, row['rich'] as number) >= r.days) {
    endPath(ctx, row, 'rich', row['line'] as number, `${hid} hidden away`);
    return true;
  }
  return false;
}

/** The day's look at every path walked. */
export function pathDay(ctx: SystemContext): void {
  const { world, content } = ctx;
  const living = new Set(alive(world).map((p) => p.id));
  const s: Seen = { world, content, state: ctx.state, trust: byTrust(world, content) };
  for (const row of openPaths(world)) {
    const p = personOf(world, row['person'])!;
    if (!living.has(p.id)) {
      if (chest(ctx, row)) continue;
      Object.assign(row, { ended: world.tick, end: p['status'] === 'dead' ? 'died' : 'gone' });
      unhoard(ctx, p.id);
      continue;
    }
    const def = defOf(content, row);
    const over = turned(s, ctx, row, def, p) || rich(ctx, row, def) || robbed(ctx, row, p);
    if (over || laidOtherwise(ctx, row, def)) continue;
    if (victimGone(ctx, row, def)) continue;
    const [fedAt, fedLine] = lastFed(ctx, row, def);
    const fed = def.stages[row['stage'] as number]?.feed;
    if (fed && daysSince(ctx, fedAt) >= (def.starve ?? content.callings.dark.starve)) {
      const lack = def.stages[row['stage'] as number]?.feed?.lack ?? 'has let it lie for {n} days';
      stepBack(ctx, row, lack.replace('{n}', String(daysSince(ctx, fedAt))), fedLine);
      continue;
    }
    climb(s, ctx, row, def, p);
  }
}
