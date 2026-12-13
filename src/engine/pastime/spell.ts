// A grown-up's spare minute (6U Slice 2, V-273, V-267 q4): with no work of their priorities to
// take up (the mind tries work first, every minute, so a pastime gives way the minute work
// appears), they keep at a pastime for a spell of its kind's minutes, `doing: pastime`. After
// work hours only `evening` per cent of spells are pastimes, the rest taking it easy; in winter
// and after dark only indoor kinds; on a winter evening none (they sit by a fire, people evening.ts). A spell
// tries their favourites, practice for an ambition, then the fallbacks, the first that can start.
import type { EntityRow } from '../core/index.ts';
import { grown } from '../family/index.ts';
import { openWounds } from '../health/index.ts';
import { isDark } from '../lamp/index.ts';
import { isWinter } from '../law/index.ts';
import { needOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { playing } from './child.ts';
import { startTend, tending, startHand, helping, startVisit, visiting } from './help.ts';
import { startMend, mending, startPractice, practising, startWhittle, whittling } from './home.ts';
import { fishing, snaring, startFish, startSnare, startWalk, walking } from './out.ts';
import { beginLine, choicesOf, kindOf } from './pick.ts';
import { spareTally } from './spare.ts';

/** A spell of taking it easy, or of finding nothing to take up: no pastime until it ends. */
const REST = 'rest';
/** Minutes before someone who could start no pastime looks again. */
const AGAIN = 30;

type Start = (ctx: SystemContext, p: EntityRow) => boolean;
type Minute = (ctx: SystemContext, p: EntityRow, line: number) => boolean;

const KINDS: Readonly<Record<string, { start: Start; minute: Minute }>> = {
  walk: { start: startWalk, minute: walking },
  snare: { start: startSnare, minute: snaring },
  fish: { start: startFish, minute: fishing },
  whittle: { start: startWhittle, minute: whittling },
  mend: { start: startMend, minute: mending },
  practice: { start: startPractice, minute: practising },
  tend: { start: startTend, minute: tending },
  hand: { start: startHand, minute: helping },
  visit: { start: startVisit, minute: visiting },
};

/** Whether only indoor pastimes may be had: in winter, after dark or below ground (V-273). */
const indoorsOnly = (ctx: SystemContext, p: EntityRow): boolean =>
  isWinter(ctx.world, ctx.content) || isDark(ctx.content, ctx.world.tick) || p['z'] !== 0;

/** Whether `p`'s warmth is under its warning line. */
function chilled({ world, content }: SystemContext, p: EntityRow): boolean {
  const line = content.life.needs.find((n) => n.id === 'warmth')?.low ?? 0;
  const row = needOf(world, p.id, 'warmth');
  return !!row && (row['value'] as number) < line;
}

/** Rests (or waits) for `minutes`: no pastime until then. */
function rest(ctx: SystemContext, p: EntityRow, minutes: number): false {
  Object.assign(p, { pastime: REST, pastUntil: ctx.world.tick + minutes, pastAt: 0 });
  return false;
}

/** A new spell: the first of their choices that can start now. */
function begin(ctx: SystemContext, p: EntityRow, after: boolean): boolean {
  const { world, content } = ctx;
  if (after && ctx.rng().int(100) >= content.pastimes.evening) return rest(ctx, p, 60);
  const indoors = indoorsOnly(ctx, p);
  for (const id of choicesOf(ctx, p)) {
    const def = kindOf(content, id);
    const kind = KINDS[id];
    if (!def || !kind || (indoors && !def.indoor)) continue;
    Object.assign(p, { pastAt: 0, pastWork: 0 });
    if (!kind.start(ctx, p)) continue;
    const until = world.tick + ctx.rng().between(def.spell[0]!, def.spell[1]!);
    Object.assign(p, { pastime: id, pastUntil: until, doing: 'pastime' });
    p['pastLine'] = beginLine(ctx, p, id);
    spareTally(ctx, p, id);
    return true;
  }
  return rest(ctx, p, AGAIN);
}

/** One spare minute of `p`'s: true when it went to a pastime (or a child's play). `leisure` is
 * the mind's free time, `after` after work hours. */
export function pastiming(ctx: SystemContext, p: EntityRow, leisure: boolean, after: boolean) {
  const { world, content } = ctx;
  if (!grown(world, content, p)) return playing(ctx, p, leisure);
  if (isWinter(world, content) && isDark(content, world.tick)) return false;
  // An open wound keeps them about the camp, where the healers can find them to dress it.
  if (openWounds(world, p.id).length) return false;
  // Warmth first: a cold person looks for a fire, not a pastime (a fire is lit for a room in use).
  if (chilled(ctx, p)) return false;
  const kind = p['pastime'] as string;
  const on = world.tick < (p['pastUntil'] as number);
  if (on && kind === REST) return false;
  const def = kindOf(content, kind);
  const going = on && !!def && p['doing'] === 'pastime' && (def.indoor || !indoorsOnly(ctx, p));
  if (going && KINDS[kind]!.minute(ctx, p, p['pastLine'] as number)) {
    p['doing'] = 'pastime';
    spareTally(ctx, p, kind);
    return true;
  }
  return begin(ctx, p, after);
}
