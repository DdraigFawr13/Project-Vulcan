// The prophet and the cult (6E Slice 4 part B, V-262 q3 A, q8 A): a holder whose stage acts
// `prophesy` names a day (callings.json `dark.prophecy`): what will come grows from a memory
// they hold or from what the valley saw within `recall` days, by lot. Lines that come true are noted as they arrive; at the first moot held after the
// day it is checked in front of everyone: come true (`dark.foretold`, which those there keep as a
// tale and the followers come from), or the path ends `failed`. A stage that acts `cult` founds a
// sect: a new creed named from the faith's `schismNames` (else `folk`), its followers moved to it
// (and back when it is over), a rite every `rite` days, by day under the Strange ways law's
// Welcome and at night otherwise. Under Drive out a known cult's prophet is cast out at the moot.
import { list, TICKS_PER_DAY, today, type EntityRow, type SimEvent } from '../core/index.ts';
import { ringOf, siteApart } from '../build/index.ts';
import { followersOf } from '../calling/index.ts';
import { cameTo } from '../colony/index.ts';
import { castOut } from '../defy/index.ts';
import { addEntity, alive, darkActs, personOf } from '../entity/index.ts';
import { creedOf, creedsOf, faithOf, faithWords, mainCreed } from '../faith/index.ts';
import { grown } from '../family/index.ts';
import { settingOf } from '../law/index.ts';
import { heldMemoriesOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { endPath } from './end.ts';
import { openPaths, pathsOf, roundKey, secretOf } from './tables.ts';
import { STRANGE_WAYS } from './ways.ts';

const key = (row: EntityRow) => `prophecy#${row.id}`;

/** The state key of a cult's stone: its tile index plus one (6E Slice 5). */
export const stoneKey = (creed: number): string => `stone#${creed}`;

/** The cult a path founded, if any. */
export const cultOf = (ctx: SystemContext, row: EntityRow): EntityRow | undefined =>
  creedsOf(ctx.world).find((c) => c['cult'] === row.id);

/** The tick the valley last saw a line of prophecy kind `id` (`foretold` notes it). */
const omenKey = (id: string) => `omen#${id}`;

/** The kind of prophecy `p` makes, by lot among those that grow from a memory they hold and those
 * the valley saw come to pass within `recall` days; else any kind by lot. */
function kindOf(ctx: SystemContext, p: EntityRow): number {
  const { world, content, state } = ctx;
  const { kinds, recall } = content.callings.dark.prophecy;
  const held = new Set(heldMemoriesOf(world, p.id).map((m) => m['memory'] as string));
  const since = world.tick - recall * TICKS_PER_DAY;
  const near = kinds.flatMap((x, i) =>
    x.memories?.some((m) => held.has(m)) || (state[omenKey(x.id)] ?? -Infinity) >= since ? [i] : [],
  );
  return near.length ? near[ctx.rng().int(near.length)]! : ctx.rng().int(kinds.length);
}

/** `p` names a day: what will come, and when. */
function prophesy(ctx: SystemContext, row: EntityRow, p: EntityRow): void {
  const { world, content, state } = ctx;
  const d = content.callings.dark.prophecy;
  const k = kindOf(ctx, p);
  const line = ctx.emit('dark.prophecy', {
    causes: [row['line'] as number],
    actors: [p.id],
    data: {
      ...{ name: p['name'] as string, what: d.kinds[k]!.word, days: d.days },
      secret: secretOf(row),
    },
  });
  Object.assign(state, {
    [key(row)]: world.tick + d.days * TICKS_PER_DAY,
    [`${key(row)}!`]: line,
    [`${key(row)}k`]: k,
    [`${key(row)}?`]: 0,
    [roundKey(row)]: world.tick,
  });
}

/** Whether `e` is a death of old age, which no prophecy foretells (Slice 4 review). */
const oldAge = (ctx: SystemContext, e: SimEvent): boolean =>
  e.type === 'health.died' &&
  ['her', 'him'].some((t) => ctx.content.family.old.cause.replace('{them}', t) === e.data['cause']);

/** A new line that makes a prophecy come true before its day. */
export function foretold(ctx: SystemContext, e: SimEvent): void {
  const { content, state } = ctx;
  if (oldAge(ctx, e)) return;
  for (const kind of content.callings.dark.prophecy.kinds)
    if (kind.events.includes(e.type)) state[omenKey(kind.id)] = e.tick;
  for (const row of openPaths(ctx.world)) {
    const due = state[key(row)];
    if (!due || state[`${key(row)}?`] || e.tick > due) continue;
    const kind = content.callings.dark.prophecy.kinds[state[`${key(row)}k`] ?? 0];
    if (kind?.events.includes(e.type) && e.id > (state[`${key(row)}!`] ?? 0))
      state[`${key(row)}?`] = e.id;
  }
}

/** At a moot held after the day: the prophecy checked in front of everyone there. */
function checked(ctx: SystemContext, row: EntityRow, p: EntityRow, m: EntityRow): void {
  const { world, content, state } = ctx;
  const due = state[key(row)];
  if (!due || (m['at'] as number) < due) return;
  const made = state[`${key(row)}!`] ?? 0;
  const came = state[`${key(row)}?`] ?? 0;
  const kind = content.callings.dark.prophecy.kinds[state[`${key(row)}k`] ?? 0];
  const what = kind?.word ?? '';
  for (const k of ['', '!', 'k', '?']) delete state[`${key(row)}${k}`];
  if (!came) {
    const none = kind?.none ?? 'nothing came of it';
    endPath(ctx, row, 'failed', m['line'] as number, `the day came and went, and ${none}`);
    return;
  }
  const there = cameTo(m).filter((id) => {
    const q = personOf(world, id);
    return id !== p.id && !!q && q['status'] === 'alive' && grown(world, content, q);
  });
  // The next prophecy waits a prophecy's days.
  state[`${key(row)}@`] = world.tick + content.callings.dark.prophecy.days * TICKS_PER_DAY;
  ctx.emit('dark.foretold', {
    causes: [came, made, m['line'] as number],
    actors: [p.id, ...there],
    data: { name: p['name'] as string, what },
  });
}

/** A sect's name: the faith's next unused schism name, else the prophet's folk. */
function sectName(ctx: SystemContext, faith: string, p: EntityRow): string {
  const { world, content } = ctx;
  const used = new Set(creedsOf(world).map((c) => c['name'] as string));
  const def = content.faiths.defs.find((f) => f.id === faith);
  const free = def?.schismNames?.find((n) => !used.has(n));
  return free ?? content.callings.dark.prophecy.folk.replace('{name}', p['name'] as string);
}

/** Moves `q` to the cult, remembering the creed they held. */
function join(world: SystemContext['world'], q: EntityRow, cult: EntityRow): boolean {
  const f = faithOf(world, q.id);
  if (!f || f['creed'] === cult.id) return false;
  Object.assign(f, { was: f['creed'], creed: cult.id });
  return true;
}

/** The followers break away into a sect of their own, with a stone past the town. */
function found(ctx: SystemContext, row: EntityRow, p: EntityRow): void {
  const { world, content } = ctx;
  const from = creedOf(world, p.id);
  if (!from) return;
  const followers = followersOf(world, content, p);
  const sect = sectName(ctx, from['faith'] as string, p);
  const c = content.callings.dark.cell;
  const reach = ringOf(world, content) + c.past;
  const at = siteApart(world, content, { reach, trees: c.trees, near: c.near, water: c.water });
  const line = ctx.emit('dark.cult', {
    causes: [row['line'] as number],
    actors: [p.id, ...followers.map((q) => q.id)],
    data: {
      ...{ name: p['name'] as string, sect, faith: faithWords(from) },
      ...{
        where: at?.where ?? 'woods past the town',
        followers: list(followers.map((q) => q['name'] as string)),
      },
    },
  });
  const id = addEntity(world, 'creed', {
    ...{ faith: from['faith'] as string, name: sect, title: 'Prophet', kind: '', shrine: 0 },
    ...{ line, priest: p.id, named: line, cult: row.id },
  });
  const cult = creedsOf(world).find((x) => x.id === id)!;
  // Its stone's place (6E Slice 5), for the map's mark: the tile index plus one.
  if (at) ctx.state[stoneKey(id)] = at.y * world.map.width + at.x + 1;
  for (const q of [p, ...followers]) join(world, q, cult);
}

/** Followers who come later join the sect, a line each. */
function grows(ctx: SystemContext, p: EntityRow, cult: EntityRow): void {
  for (const q of followersOf(ctx.world, ctx.content, p)) {
    if (!join(ctx.world, q, cult)) continue;
    ctx.emit('dark.joined', {
      causes: [cult['line'] as number],
      actors: [q.id, p.id],
      data: {
        name: q['name'] as string,
        sect: cult['name'] as string,
        prophet: p['name'] as string,
      },
    });
  }
}

/** The cult's rite every `rite` days: by day under Welcome, at night otherwise. */
function rite(ctx: SystemContext, p: EntityRow, cult: EntityRow): void {
  const { world, content } = ctx;
  const holders = faithful(world, cult).filter((q) => q.id !== p.id);
  if (today(world) % content.callings.dark.prophecy.rite !== 0) return;
  const open = settingOf(world, content, STRANGE_WAYS).id === 'welcome';
  ctx.emit('dark.rite', {
    causes: [cult['line'] as number],
    actors: [p.id, ...holders.map((q) => q.id)],
    data: {
      ...{ name: p['name'] as string, sect: cult['name'] as string, n: holders.length + 1 },
      when: open ? 'by day' : 'at night',
    },
  });
}

/** The living who hold `creed` now. */
const faithful = (world: SystemContext['world'], creed: EntityRow): EntityRow[] =>
  alive(world).filter((q) => faithOf(world, q.id)?.['creed'] === creed.id);

/** A cult whose path is over: its followers go back to the creed they held, a line. */
function scatter(ctx: SystemContext, cult: EntityRow): void {
  const { world } = ctx;
  const holders = faithful(world, cult);
  if (!holders.length) return;
  const back = mainCreed(world);
  cult['priest'] = 0;
  for (const q of holders) {
    const f = faithOf(world, q.id)!;
    Object.assign(f, { creed: (f['was'] as number) || back?.id || f['creed'], was: 0 });
  }
  ctx.emit('dark.scattered', {
    causes: [cult['line'] as number],
    actors: holders.map((q) => q.id),
    data: { sect: cult['name'] as string, n: holders.length },
  });
}

/** Daily: prophecies made, sects founded, joined and kept, and sects whose prophet's path ended. */
export function prophetDay(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  for (const row of openPaths(world)) {
    const acts = darkActs(world, content, row['person'] as number);
    const p = personOf(world, row['person'])!;
    const rested = world.tick >= (state[`${key(row)}@`] ?? 0);
    if (acts.prophesy && !state[key(row)] && rested) prophesy(ctx, row, p);
    // A sect once founded keeps its rite while the path lasts, even if its prophet slips back.
    const cult = cultOf(ctx, row);
    if (cult) {
      grows(ctx, p, cult);
      rite(ctx, p, cult);
    } else if (acts.cult) found(ctx, row, p);
  }
  for (const cult of creedsOf(world).filter((c) => c['cult'])) {
    const row = pathsOf(world).find((r) => r.id === cult['cult']);
    if (row?.['ended']) scatter(ctx, cult);
  }
}

/** At a moot: each prophecy whose day has passed is checked; under Drive out, a known cult's
 * prophet is cast out. */
export function prophetMoot(ctx: SystemContext, m: EntityRow): void {
  const { world, content } = ctx;
  const drive = settingOf(world, content, STRANGE_WAYS).id === 'drive';
  for (const row of openPaths(world)) {
    const p = personOf(world, row['person'])!;
    if (p['status'] !== 'alive') continue;
    checked(ctx, row, p, m);
    if (!drive || row['ended'] || !row['known'] || !cultOf(ctx, row)) continue;
    const line = m['line'] as number;
    castOut(ctx, p, [undefined, undefined], line, 'leading a cult');
    endPath(ctx, row, 'cast', line, 'the Strange ways law drives out cults');
  }
}
