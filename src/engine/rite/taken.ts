// Taken by the Fair Folk (P7 Slice 8 part 2, V-357 q5): on reaching the path's last stage the
// fey-touched goes out to the old place and does not come back (`rite.feyTaken`; their bed and
// work empty, status `gone`; the path ends `taken`). After `dark.fey.away` days (a year and a
// day): if grown kin of theirs still live, one keeps watch on the last night and they come home
// changed (a gift woken at `tier`, or a gift they had made a step stronger; the path's end turns
// `home`); with nobody to watch, `never` in 100 they never come home, mourned with no grave
// (friends hold `grief`); else they come home changed all the same. Nobody under grown is taken:
// the path opens only on the grown, and a taken parent's children stay with their kin.
import { pronouns, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { bedOwnedBy, householdOf } from '../build/index.ts';
import { talkersOf } from '../colony/index.ts';
import { addEntity, alive, kinOf, personOf, tableOf, entityOf } from '../entity/index.ts';
import type { Schemas } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { giftOf, isGifted, wakeGift } from '../gift/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';

export const TAKEN_TABLE: Schemas = {
  /** One taken: `person` from the `place` (in words) at tick `at`, due back at `back`; `line`
   * the taking, `path` the path row, `done` the line that ended it. */
  taken: {
    ...{ person: 'entity', place: 'text', at: 'int', back: 'int', line: 'event' },
    ...{ path: 'entity', done: 'event' },
  },
};

/** `p` is taken from the old place `place`. */
export function take(ctx: SystemContext, row: EntityRow, p: EntityRow, place: string): void {
  const { world, content } = ctx;
  const line = ctx.emit('rite.feyTaken', {
    causes: [row['line'] as number],
    actors: [p.id],
    data: { name: p['name'] as string, place },
  });
  const f = content.callings.dark.fey;
  const back = world.tick + f.away * TICKS_PER_DAY;
  const at = world.tick;
  addEntity(world, 'taken', { person: p.id, place, at, back, line, path: row.id, done: 0 });
  Object.assign(row, { ended: world.tick, end: 'taken' });
  for (const id of householdOf(world, p.id).filter((id) => id !== p.id))
    addMemory(ctx, id, f.grief, line, p.id);
  // Their children are left on this line: family's growing day passes them to the other parent,
  // else to a foster couple ("left here"), citing the taking.
  for (const c of childrenOf(ctx, p)) if (!c['left']) c['left'] = line;
  Object.assign(p, { status: 'gone', job: '', what: '', target: -1, work: 0, path: [] });
  Object.assign(p, { doing: 'idle' });
  const bed = bedOwnedBy(world, p.id);
  if (bed) bed['owner'] = 0;
}

/** `p`'s children still growing. */
const childrenOf = (ctx: SystemContext, p: EntityRow): EntityRow[] =>
  alive(ctx.world).filter(
    (c) => (c['mother'] === p.id || c['father'] === p.id) && !grown(ctx.world, ctx.content, c),
  );

/** Each taken whose year and a day is up: home changed, or never. */
export function back(ctx: SystemContext): void {
  const { world } = ctx;
  for (const t of tableOf(world, 'taken').filter((r) => !r['done'])) {
    const p = personOf(world, t['person']);
    if (!p || world.tick < (t['back'] as number)) continue;
    const kin = alive(world)
      .filter((q) => grown(world, ctx.content, q) && kinOf(world, q, p.id))
      .sort((a, b) => a.id - b.id)[0];
    if (!kin && ctx.rng().int(100) < ctx.content.callings.dark.fey.never) never(ctx, t, p);
    else home(ctx, t, p, kin);
  }
}

/** Gone for good: a line, and their friends' grief. */
function never(ctx: SystemContext, t: EntityRow, p: EntityRow): void {
  const { world, content } = ctx;
  const f = content.callings.dark.fey;
  const friends = talkersOf(world, content, p);
  const line = ctx.emit('rite.feyNever', {
    causes: [t['line'] as number],
    actors: [p.id],
    data: {
      ...{ name: p['name'] as string, place: t['place'] as string, watch: f.words.alone },
      they: pronouns(p).they,
    },
  });
  t['done'] = line;
  for (const id of friends)
    if (personOf(world, id)?.['status'] === 'alive') addMemory(ctx, id, f.grief, line, p.id);
}

/** Home on the green, changed: a gift woken or made stronger. */
function home(ctx: SystemContext, t: EntityRow, p: EntityRow, kin: EntityRow | undefined): void {
  const { world, content } = ctx;
  const f = content.callings.dark.fey;
  const pro = pronouns(p);
  const watch = kin
    ? f.words.watched
        .replace('{kin}', kin['name'] as string)
        .replace('{place}', t['place'] as string)
    : f.words.alone;
  Object.assign(p, { status: 'alive', x: world.map.startX, y: world.map.startY, z: 0 });
  Object.assign(p, { doing: 'idle', path: [] });
  const say = (change: string) =>
    ctx.emit('rite.feyHome', {
      causes: [t['line'] as number],
      actors: [p.id, ...(kin ? [kin.id] : [])],
      data: { name: p['name'] as string, place: t['place'] as string, change, watch },
    });
  const g = giftOf(world, p.id);
  let line = 0;
  if (g && isGifted(content, g['tier'] as string)) {
    g['power'] = (g['power'] as number) + 1;
    const school = content.schools.find((s) => s.id === g['school'])?.name ?? '';
    line = say(
      f.words.stronger.replace('{their}', pro.their).replace('{school}', school.toLowerCase()),
    );
  } else if (g) {
    wakeGift(ctx, g, p, f.tier, 'fey', (school) => {
      line = say(f.words.woke.replace('{school}', school).replace('{them}', pro.them));
      return line;
    });
  } else line = say(f.words.same);
  t['done'] = line;
  const row = entityOf(world, 'path', t['path'] as number);
  if (row) row['end'] = 'home';
  addMemory(ctx, p.id, f.back, line);
  for (const c of childrenOf(ctx, p)) c['household'] = p.id; // their children come home to them
}
