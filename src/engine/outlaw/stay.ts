// Who goes to the woods instead of the road (6E Slice 3, V-261 q1 A, q4 A). Someone cast out at
// the moot, or leaving in anger over the Lord law, makes camp if kin still live here or they hold
// a grudge for life against someone here; anyone else takes the road as before. Young grown-ups
// as angry (at the ladder's take step) who are kin or close friends of an outlaw may slip away to
// join them: one a season, six at the camp at most. No child ever goes.
import { list, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { talkersOf } from '../colony/index.ts';
import { atLeast, leavingOf } from '../defy/index.ts';
import {
  addEntity,
  alive,
  kinOf,
  personOf,
  removeEntity,
  tableOf,
  ofPerson,
  entityOf,
} from '../entity/index.ts';
import { ageOf, grown } from '../family/index.ts';
import { settingOf } from '../law/index.ts';
import { bandOf, heldMemoriesOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { siteCamp } from './site.ts';
import { liveCamp, outlawsOf, secretOf } from './tables.ts';

const here = (ctx: SystemContext, q: EntityRow, but: number): boolean =>
  q.id !== but && q['status'] === 'alive' && !leavingOf(ctx.world, q.id);

/** Why `p` stays near: kin still here, else a grudge for life against someone here; '' for
 * neither. */
export function reasonToStay(ctx: SystemContext, p: EntityRow): string {
  const { world, content } = ctx;
  const kin = alive(world).filter((q) => here(ctx, q, p.id) && kinOf(world, p, q.id));
  if (kin.length) return `${list(kin.map((q) => q['name'] as string))} still here`;
  const grudge = heldMemoriesOf(world, p.id).find((m) => {
    const def = content.memories.find((d) => d.id === m['memory']);
    const q = personOf(world, m['about']);
    return (
      bandOf(content, m['weight'] as number) === 'lasting' &&
      (def?.mood ?? 0) < 0 &&
      !!q &&
      here(ctx, q, p.id)
    );
  });
  return grudge ? `a grudge for life against ${personOf(world, grudge['about'])!['name']}` : '';
}

/** The camp lived in now, else a new one sited; undefined when the map has nowhere. */
function campFor(ctx: SystemContext): EntityRow | undefined {
  const { world, content } = ctx;
  const live = liveCamp(world);
  if (live) return live;
  const at = siteCamp(world, content);
  if (!at) return undefined;
  const id = addEntity(world, 'camp', {
    ...{ ...at, line: 0, since: world.tick, food: 0, known: 0, hungry: 0, raided: 0, poached: 0 },
    ...{ helped: 0, joined: world.tick, tell: [], tellLines: [], told: 0, toldBy: 0, ended: 0 },
    deeds: '',
  });
  return entityOf(world, 'camp', id);
}

/** `p` goes to camp for `why` (`cast`, `lord`, `follow`), citing `cause`; the line. */
function toCamp(
  ctx: SystemContext,
  p: EntityRow,
  [why, act, leader]: [string, string, number],
  cause: number,
  words: { event: string; data: Record<string, string> },
): number {
  const { world, content } = ctx;
  const camp = campFor(ctx);
  if (!camp) return 0;
  const line = ctx.emit(words.event, {
    causes: [cause].filter((c) => c > 0),
    actors: [p.id, ...(leader ? [leader] : [])],
    data: {
      name: p['name'] as string,
      where: camp['where'] as string,
      secret: secretOf(camp),
      ...words.data,
    },
  });
  if (!camp['line']) camp['line'] = line;
  camp['food'] = (camp['food'] as number) + content.defy.outlaw.food.start;
  const setting = settingOf(world, content, content.lord.tithe.law).id;
  addEntity(world, 'outlaw', {
    ...{ person: p.id, camp: camp.id, why, act, line, since: world.tick, state: 'going' },
    ...{ setting, leader, heard: 0, begged: 0 },
  });
  return line;
}

/** Each minute: someone just set to leave (defy `leave.ts`) who may camp does so instead. */
export function lookAtLeavers(ctx: SystemContext): void {
  const { world, content } = ctx;
  for (const r of [...tableOf(world, 'leaving')]) {
    if (r['looked'] || ofPerson(world, 'outlaw', r['person']).length > 0) continue;
    r['looked'] = 1;
    const p = personOf(world, r['person']);
    if (!p || p['status'] !== 'alive' || !grown(world, content, p)) continue;
    const cast = (r['sent'] as number) > 0;
    if (!cast && r['law'] !== content.lord.tithe.law) continue;
    const stay = reasonToStay(ctx, p);
    if (!stay) continue;
    const why = cast ? `cast out, with ${stay}` : `angry at the lord, with ${stay}`;
    const words = { event: 'outlaw.camped', data: { why } };
    const act = (r['act'] as string) || '';
    if (toCamp(ctx, p, [cast ? 'cast' : 'lord', act, 0], r['line'] as number, words))
      removeEntity(world, 'leaving', r.id);
  }
}

/** Whether `q` would follow outlaw row `o`: kin or a close friend of theirs. */
function tiedTo(ctx: SystemContext, q: EntityRow, o: EntityRow): boolean {
  const p = personOf(ctx.world, o['person']);
  return !!p && (kinOf(ctx.world, q, p.id) || talkersOf(ctx.world, ctx.content, q).includes(p.id));
}

/** Daily: one young grown-up as angry, tied to someone at the camp, may slip away to it. */
export function followers(ctx: SystemContext, camp: EntityRow): void {
  const { world, content } = ctx;
  const j = content.defy.outlaw.join;
  const members = outlawsOf(world).filter((r) => r['camp'] === camp.id);
  if (members.length >= j.max) return;
  const last = camp['joined'] as number;
  if (last && world.tick - last < j.every * TICKS_PER_DAY) return;
  const free = new Set(members.map((r) => r['person'] as number));
  for (const q of alive(world)) {
    if (free.has(q.id) || leavingOf(world, q.id) || !grown(world, content, q)) continue;
    if (ageOf(world, content, q) >= j.age || !atLeast(world, content, q.id, 'take')) continue;
    const o = members.find((r) => tiedTo(ctx, q, r));
    if (!o) continue;
    const leader = personOf(world, o['person'])!;
    const kin = kinOf(world, q, leader.id);
    const why = `young, as angry, and ${kin ? 'kin' : 'a close friend'} of ${leader['name'] as string}`;
    const words = { event: 'outlaw.joined', data: { leader: leader['name'] as string, why } };
    if (toCamp(ctx, q, ['follow', '', leader.id], o['line'] as number, words)) {
      camp['joined'] = world.tick;
      return;
    }
  }
}
