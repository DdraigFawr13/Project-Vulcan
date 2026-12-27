// The defence system (P8 Slice 3, V-378, docs/THREAT_LEVERS.md): the alarm bell and the safe
// place, two of the player's standing levers (V-041). `ringBell {on: 1 | 0}` rings the bell or stands it
// down, each a line naming who and why; `setSafe {house}` names the safe place (0: each to their
// own home). Every minute while it rings, it notes whether a foe is in sight of anyone on the
// surface, and stands down `defence.quiet` minutes after the last one went out of sight. Each
// person answers it in their own round (bell.ts).
import { upWords } from '../below/index.ts';
import { cheb, type EntityRow } from '../core/index.ts';
import { people, spotOf } from '../band/index.ts';
import { foesIn, isNight, partyOf, predatorsOf, upAndAbout } from '../herding/index.ts';
import { linesAfter } from '../log/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { packOf } from '../wild/index.ts';
import { forFire } from './bell.ts';
import { guardOn } from './guard.ts';
import { safeNamed } from './refuge.ts';
import { springTraps, tendGate } from './fence.ts';
import { showFight } from './testfight.ts';
import { planDefences, whereOf } from './works.ts';

/** The foes the bell answers: raiders and cave beasts coming in (Slices 5, 7), then predators away from their den. */
const foesOf = (ctx: SystemContext) => [...foesIn(ctx.world), ...predatorsOf(ctx)];

/** The foe in sight of anyone up and about on the surface nearest one of them, if any. */
function foeInSight(ctx: SystemContext): { x: number; y: number } | undefined {
  const folk = ctx.content.wild.folk;
  const sight = isNight(ctx) ? folk.sight.night : folk.sight.day;
  const up = people(ctx.world).filter((p) => upAndAbout(ctx, p));
  for (const a of foesOf(ctx))
    if (up.some((p) => cheb(spotOf(p), spotOf(a)) <= sight))
      return { x: a['x'] as number, y: a['y'] as number };
  return undefined;
}

const dragonWords = ({ content }: SystemContext, d: EntityRow): string =>
  content.dragon.words['bell']!.replace('{name}', d['name'] as string);

/** Why the bell is rung now: the pack in sight and where, else no foe in sight. */
function whyNow(ctx: SystemContext, foe: { x: number; y: number } | undefined): string {
  const words = ctx.content.fight.defence.words;
  const { world } = ctx;
  const pack = packOf(world);
  const raider = foesIn(ctx.world)[0];
  if (foe && raider)
    return (
      (raider['breach'] ? upWords(world, ctx.content, 'bell') : undefined) ??
      (raider['host'] ? ctx.content.host.words['bell'] : undefined) ??
      (raider['lair'] ? dragonWords(ctx, raider) : undefined) ??
      words.raiders.replace('{neighbour}', raider['home'] as string)
    );
  if (!foe && (world.entities['blaze'] ?? []).some((b) => b['state'] === 'burning'))
    return words.fire;
  if (!foe || !pack) return words.none;
  const where = whereOf(ctx.world, ctx.content);
  return words.seen.replace('{pack}', pack['name'] as string).replace('{where}', where);
}

/** Rings the bell: a `defence.rang` line citing `cause` and the sighting it answers. `by` is the
 * one who rang it (the guard, Part 2, with the foe they saw), none for the player. */
export function ringBell(
  ctx: SystemContext,
  cause: number,
  by?: string,
  seen?: { x: number; y: number },
  why?: string,
): void {
  const { state, world } = ctx;
  if (state['ring']) return;
  const foe = seen ?? foeInSight(ctx);
  const sighted = (world.systems['people']?.['sighted'] ?? 0) as number;
  const fresh = world.tick - ((world.systems['people']?.['sightedAt'] ?? 0) as number) <= 60;
  const words = ctx.content.fight.defence.words;
  const line = ctx.emit('defence.rang', {
    causes: [cause, ...(foe && fresh && sighted ? [sighted] : [])].filter((c) => c > 0),
    data: { by: by ? words.by.replace('{name}', by) : '', why: why ?? whyNow(ctx, foe) },
  });
  Object.assign(state, {
    ring: line,
    rungAt: world.tick,
    seenAt: foe ? world.tick : 0,
    x: foe?.x ?? -1,
    y: foe?.y ?? -1,
  });
}

/** Stands the bell down: a `defence.down` line saying why, citing the ring. */
function standDown(ctx: SystemContext, why: string, cause?: number): void {
  const { state } = ctx;
  if (!state['ring']) return;
  ctx.emit('defence.down', {
    causes: [state['ring'], ...(cause ? [cause] : [])],
    data: { why },
  });
  Object.assign(state, { ring: 0, x: -1, y: -1 });
}

/** The `setSafe` lever: `{ house }`, a safe place's id, or 0 for each to their own home. */
function setSafe(ctx: SystemContext, data: Readonly<Record<string, unknown>>, cause: number): void {
  const house = typeof data['house'] === 'number' ? data['house'] : -1;
  const place = house === 0 ? undefined : safeNamed(ctx.world, ctx.content, house);
  if (house !== 0 && !place) {
    ctx.emit('command.refused', {
      causes: [cause],
      data: { kind: 'setSafe', reason: 'not a safe place' },
    });
    return;
  }
  if ((ctx.state['safe'] ?? 0) === house) return;
  const words = ctx.content.fight.defence.words;
  ctx.state['safeLine'] = ctx.emit('defence.safe', {
    causes: [cause],
    data: { place: place ? `the ${place.name}` : words.home },
  });
  ctx.state['safe'] = house;
}

/** Raiders or cave beasts coming in: whoever first sees them raises the cry (V-381 Warning),
 * citing their coming; once a party, so a bell the player stands down stays down. */
function cryRaiders(ctx: SystemContext): void {
  const raider = foesIn(ctx.world)[0];
  if (!raider) return;
  const party = partyOf(ctx.world, raider);
  if (ctx.state['cried'] === party.key) return;
  const folk = ctx.content.wild.folk;
  const sight = isNight(ctx) ? folk.sight.night : folk.sight.day;
  const seer = people(ctx.world).find(
    (p) => upAndAbout(ctx, p) && cheb(spotOf(p), spotOf(raider)) <= sight,
  );
  if (!seer) return;
  const at = { x: raider['x'] as number, y: raider['y'] as number };
  ctx.state['cried'] = party.key;
  ringBell(ctx, party.line, seer['name'] as string, at);
}

/** The guard at their post sees a foe within their sight: they ring the bell (V-378 q3). */
function guardSees(ctx: SystemContext): void {
  const g = guardOn(ctx);
  if (!g) return;
  const foe = foesOf(ctx).find((a) => cheb(spotOf(g.p), spotOf(a)) <= g.sight);
  if (foe)
    ringBell(ctx, g.line, g.p['name'] as string, { x: foe['x'] as number, y: foe['y'] as number });
}

/** An outlaw seen raiding (6E, P8 Slice 2) rings the bell in the seer's name (V-381 Warning). */
function caughtRaiding(ctx: SystemContext): void {
  const { state, world } = ctx;
  const last = world.log.at(-1)?.id ?? 0;
  if ((state['read'] ?? 0) >= last) return;
  const fresh = linesAfter(world.log, state['read'] ?? 0);
  state['read'] = last;
  const seen = fresh.find((e) => e.type === 'outlaw.raided' && e.data['seen']);
  if (!seen) return;
  // The line's second actor is who saw it.
  const by = people(world).find((p) => p.id === seen.actors[1])?.['name'] as string | undefined;
  ringBell(ctx, seen.id, by, undefined, ctx.content.fight.defence.words.outlaw);
}

export const defenceSystem: System = {
  id: 'defence',
  every: 'minute',
  emits: [
    'defence.rang',
    'defence.down',
    'defence.safe',
    'defence.led',
    'defence.guard',
    'defence.drill',
    'defence.gateShut',
    'defence.gateOpen',
    'defence.trapWounded',
    'defence.trapKilled',
  ],
  initialState: {
    ring: 0,
    rungAt: 0,
    seenAt: 0,
    x: -1,
    y: -1,
    safe: 0,
    safeLine: 0,
    raidLine: 0,
    gateShut: 0,
    read: 0,
    cried: 0,
  },
  refs: ['ring', 'safeLine', 'raidLine', 'gateShut'],
  commands: {
    ringBell: (ctx, command, cause) => {
      if (command.data['on'] === 0) standDown(ctx, ctx.content.fight.defence.words.player, cause);
      else ringBell(ctx, cause);
    },
    setSafe: (ctx, command, cause) => setSafe(ctx, command.data, cause),
    // Test mode only (part 4): a fight laid at once for the map's check.
    showFight: (ctx, command, cause) => showFight(ctx, command.data, cause),
  },
  run(ctx) {
    const { state, world } = ctx;
    caughtRaiding(ctx);
    // Hourly, the Defences row's works (Part 2).
    if (world.tick % 60 === 0) planDefences(ctx);
    springTraps(ctx);
    tendGate(ctx);
    if (!state['ring']) cryRaiders(ctx);
    if (!state['ring']) return guardSees(ctx);
    const foe = foeInSight(ctx);
    const fire = forFire(world, state['ring']);
    if (fire && !(world.entities['blaze'] ?? []).some((b) => b['state'] === 'burning'))
      return standDown(ctx, ctx.content.fight.defence.words.fireOut);
    // However long it burns, the bell stands until the fire is out.
    if (fire && !foe) return;
    if (foe) Object.assign(state, { seenAt: world.tick, x: foe.x, y: foe.y });
    const last = Math.max(state['seenAt'] ?? 0, state['rungAt'] ?? 0);
    const words = ctx.content.fight.defence.words;
    if (world.tick - last >= ctx.content.fight.defence.quiet)
      standDown(ctx, state['seenAt'] ? words.quiet : words.calm);
  },
};
