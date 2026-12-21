// The pack's attacks (P5.4a, V-109, V-111): when the pack has gone `attackAfter` days without a
// meal, by night, a wolf goes for a person who is alone in the open, or the last of a fleeing
// group still short of shelter; it walks towards one within `prowl` tiles and, beside them,
// fights: up to `rounds` blows. Each blow a standing, armed person beside the target strikes
// first (a chance by hunting skill and weapon): a hit hurts the wolf, which flees limping, and a
// second kills it (wild `woundPredator`); a miss, and the wolf may bite (`bite.chance`), the part
// and depth drawn by weight into the health system. One line, `wild.attacked`, tells it all and
// cites the sighting; the pack then draws off to its den. Witnesses within `witness` remember.
import { streamFor, type EntityRow, list, cheb } from '../core/index.ts';
import { charmHeld } from '../entity/index.ts';
import { people, spotOf } from '../band/index.ts';
import { isDown, pronouns, wound } from '../health/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { housesOf, middensOf } from '../build/index.ts';
import {
  animalsOf,
  approach,
  drawOff,
  markAttack,
  packOf,
  setLures,
  woundPredator,
} from '../wild/index.ts';
import { isNight, sheltered, shelterFor, upAndAbout } from './flee.ts';
import { armedWith } from './courage.ts';
import { strikeChance } from './strike.ts';
import { arrowFor, useArrow } from '../goods/index.ts';
import { armourOf, blowOn, type Blow, recordFight, weaponName } from './blows.ts';
import { cryMinute, startCry } from './cry.ts';
import { grown } from '../family/index.ts';

/** Whether `t` stands on the ground of a home warded against beasts (P7 Slice 6): within
 * `ward.ground` tiles of its door. A dead beast raised to guard a home (P7 Slice 8, engine rite's
 * `raised` table, read as data) wards it the same, till its `until`. */
function wardedGround(ctx: SystemContext, t: EntityRow): boolean {
  const { world, content } = ctx;
  const width = world.map.width;
  const near = content.cunning.ward.ground;
  const raised = (world.entities['raised'] ?? [])
    .filter((r) => r['kind'] === 'beast' && (r['until'] as number) > world.tick)
    .map((r) => ({ house: r['home'], against: 'beasts', state: 'carved', ended: 0 }));
  return [...(world.entities['ward'] ?? []), ...raised].some((w) => {
    if (w['against'] !== 'beasts' || w['state'] !== 'carved' || w['ended']) return false;
    const door = (housesOf(world).find((h) => h.id === w['house'])?.['door'] as number) ?? -1;
    return (
      door >= 0 && cheb(spotOf(t), { x: door % width, y: Math.floor(door / width), z: 0 }) <= near
    );
  });
}

/** Whether a wolf may go for `t`: out of shelter, not standing, and alone or the last of those
 * fleeing to shelter. */
function exposed(ctx: SystemContext, t: EntityRow): boolean {
  const { world, content } = ctx;
  if (t['status'] !== 'alive' || t['z'] !== 0 || t['doing'] === 'stand' || sheltered(ctx, t))
    return false;
  // A beast never goes for a child (V-250 q6, V-376 q5): someone grown takes them in.
  if (!grown(world, content, t)) return false;
  // Nobody strikes one who is down (V-376 q2): a wolf leaves the fallen it has bitten.
  if (isDown(world, t.id)) return false;
  // A mind-enchanted tool's holder is never caught off guard (P7 Slice 6, V-343).
  if (content.cunning.enchant.schools[charmHeld(world, t.id)]?.gift === 'beasts') return false;
  if (wardedGround(ctx, t)) return false;
  const mates = people(world).filter(
    (q) =>
      q.id !== t.id &&
      q['status'] === 'alive' &&
      q['z'] === 0 &&
      cheb(spotOf(q), spotOf(t)) <= content.wild.folk.alone,
  );
  return (
    !mates.length ||
    (t['doing'] === 'flee' && mates.every((q) => sheltered(ctx, q) || q['doing'] === 'stand'))
  );
}

/** The midden is where a hungry pack goes first (V-072): told to wild when one is sited. */
export function syncLures(ctx: SystemContext): void {
  const { world, state } = ctx;
  const middens = middensOf(world);
  if ((state['lured'] ?? 0) === middens.length) return;
  state['lured'] = middens.length;
  setLures(
    ctx,
    'midden',
    middens.map((m) => ({ tile: m.y * world.map.width + m.x, where: 'midden', rank: 1 })),
  );
}

/** Each minute: a hungry pack by night prowls towards, and falls on, the exposed. */
export function attacksMinute(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  if (state['fWolf']) return cryMinute(ctx, (wolf, t) => fight(ctx, wolf, t));
  const folk = content.wild.folk;
  const pack = packOf(world);
  if (!pack || (pack['hunger'] as number) < folk.attackAfter || !isNight(ctx)) return;
  const wolves = animalsOf(world).filter(
    (a) => a['pack'] && !(a['path'] as number[]).length && a['state'] !== 'flee',
  );
  if (!wolves.length) return;
  const prey = people(world).filter((t) => t['status'] === 'alive' && t['z'] === 0);
  const memo = new Map<number, boolean>();
  for (const wolf of wolves) {
    const near = prey
      .filter((t) => cheb(spotOf(t), spotOf(wolf)) <= folk.prowl)
      .sort((a, b) => cheb(spotOf(a), spotOf(wolf)) - cheb(spotOf(b), spotOf(wolf)) || a.id - b.id);
    for (const t of near) {
      if (!memo.has(t.id)) memo.set(t.id, exposed(ctx, t));
      if (!memo.get(t.id)) continue;
      // Arrows meet a wolf closing on someone; one struck turns away limping.
      if (volley(ctx, wolf)) break;
      if (cheb(spotOf(t), spotOf(wolf)) <= 1) return fallOn(ctx, wolf, t);
      if (world.tick % content.wild.move.trot === 0)
        approach(ctx, wolf, t['x'] as number, t['y'] as number);
      break;
    }
  }
}

/** The wolf falls on `t`: those in earshot answer their cry (cry.ts), else the fight is now. */
function fallOn(ctx: SystemContext, wolf: EntityRow, t: EntityRow): void {
  if (!startCry(ctx, wolf, t, whyWords(ctx, t), attackCause(ctx))) fight(ctx, wolf, t);
}

/** What the attack lines cite: the cry, else the sighting, else the pack's own line. */
const attackCause = (ctx: SystemContext): number =>
  ctx.state['fCry'] || ctx.state['sighted'] || (packOf(ctx.world)!['line'] as number);

/** Why the wolf could go for `t`: "last to the {house} door" or "alone in the open". */
function whyWords(ctx: SystemContext, t: EntityRow): string {
  const words = ctx.content.wild.folk.words;
  const shelter = t['doing'] === 'flee' ? shelterFor(ctx, t) : undefined;
  return shelter ? words.last.replace('{house}', shelter.house) : words.alone;
}

/** The fight: blows by turns until a hit, a miss of every blow, or the rounds are out. */
function fight(ctx: SystemContext, wolf: EntityRow, target: EntityRow): void {
  const { world, content } = ctx;
  const folk = content.wild.folk;
  const rng = streamFor(world, 'wild');
  // A spear strikes first, from further off, and a bow from further still (V-376 defaults).
  const reach = (q: EntityRow) =>
    content.fight.weapons.find((x) => x.id === armedWith(ctx, q))?.reach ?? 1;
  const defenders = people(world).filter(
    (q) =>
      q.id !== target.id &&
      grown(world, content, q) &&
      upAndAbout(ctx, q) &&
      (q['doing'] === 'stand' || q['doing'] === 'answer') &&
      !!armedWith(ctx, q) &&
      cheb(spotOf(q), spotOf(target)) <= Math.max(folk.beside, reach(q)),
  );
  defenders.sort((a, b) => reach(b) - reach(a) || a.id - b.id);
  const armour = armourOf(ctx, target.id);
  const bites: Blow[] = [];
  let hit: { by: EntityRow; weapon: string } | undefined;
  for (let round = 0; round < folk.rounds && !hit; round += 1) {
    for (const d of defenders) {
      const weapon = loose(ctx, d);
      if (weapon && rng.int(100) < strikeChance(ctx, d, weapon)) {
        hit = { by: d, weapon };
        break;
      }
    }
    if (hit || rng.int(100) >= folk.bite.chance) continue;
    // Armour worn makes a bite to a part it covers lighter; a shield may turn it (blows.ts).
    const bite = blowOn(ctx, rng, 'bite', armour);
    if (bite) bites.push(bite);
  }
  const line = ctx.emit('wild.attacked', {
    causes: [attackCause(ctx)].filter((c) => c > 0),
    actors: [...new Set([target.id, ...(hit ? [hit.by.id] : []), ...defenders.map((d) => d.id)])],
    data: describe(ctx, wolf, target, bites, hit),
  });
  markAttack(ctx, line);
  recordFight(
    ctx,
    {
      ...{ kind: 'wolf', at: spotOf(target), target: target.id, foe: wolf.id },
      sides: defenders.map((d) => d.id),
    },
    {
      from: (ctx.state['fFrom'] as number | undefined) || world.tick,
      ended: endedAs(ctx, wolf, !!hit, bites.length),
    },
    line,
  );
  for (const b of bites)
    wound(
      ctx,
      target,
      {
        part: b.part,
        kind: b.kind,
        severity: b.severity,
        what: 'was bitten by a wolf',
        where: 'town',
        place: 'near',
      },
      [line],
      b.mortal,
    );
  if (hit) woundPredator(ctx, wolf, hit.by.id, line);
  // 6B balance: the one who struck the wolf stood against the attackers (the guard role, V-175).
  if (hit) addMemory(ctx, hit.by.id, folk.memories.fought, line);
  for (const q of people(world))
    if (q.id !== target.id && upAndAbout(ctx, q) && cheb(spotOf(q), spotOf(target)) <= folk.witness)
      addMemory(ctx, q.id, folk.memories.attack, line, target.id);
  if (bites.length) ranFrom(ctx, target, line);
  drawOff(ctx, line);
}

/** The weapon `d` strikes with now; an arrow is used up as it is loosed (each one once). */
function loose(ctx: SystemContext, d: EntityRow): string | undefined {
  const weapon = armedWith(ctx, d);
  if (weapon && ctx.content.fight.bows.some((b) => b.arrows.includes(weapon)))
    useArrow(ctx.world, d.id, weapon);
  return weapon;
}

/** Those standing with a bow shoot once a minute at a wolf closing on someone, from up to their
 * arrows' reach (V-376 defaults); a hit sends it off limping, or kills it. True when hit. */
function volley(ctx: SystemContext, wolf: EntityRow): boolean {
  const { world, content } = ctx;
  const rng = streamFor(world, 'wild');
  for (const q of people(world)) {
    if (q['doing'] !== 'stand' && q['doing'] !== 'answer') continue;
    if (!upAndAbout(ctx, q) || !grown(world, content, q)) continue;
    const arrow = arrowFor(world, content, q.id);
    const reach = content.fight.weapons.find((w) => w.id === arrow)?.reach ?? 0;
    if (!arrow || cheb(spotOf(q), spotOf(wolf)) > reach) continue;
    useArrow(world, q.id, arrow);
    if (rng.int(100) >= strikeChance(ctx, q, arrow)) continue;
    const line = woundPredator(ctx, wolf, q.id, attackCause(ctx));
    addMemory(ctx, q.id, content.wild.folk.memories.fought, line);
    return true;
  }
  return false;
}

/** How a wolf fight ended, for its row: the wolf killed or fled, else the one fallen on bitten or
 * unhurt. */
function endedAs(ctx: SystemContext, wolf: EntityRow, hit: boolean, bites: number): string {
  if (hit) return (wolf['hurt'] as number) + 1 >= ctx.content.wild.folk.hits ? 'killed' : 'fled';
  return bites ? 'bitten' : 'unhurt';
}

/** 6E (V-253 q2): a grown-up bitten, the nearest grown-up who ran for shelter ahead of them
 * remembers running (the coward's opening). */
function ranFrom(ctx: SystemContext, target: EntityRow, line: number): void {
  const { world, content } = ctx;
  if (!grown(world, content, target)) return;
  const ran = people(world)
    .filter((q) => q.id !== target.id && grown(world, content, q))
    .filter((q) => upAndAbout(ctx, q) && (q['doing'] === 'flee' || sheltered(ctx, q)))
    .filter((q) => cheb(spotOf(q), spotOf(target)) <= content.wild.folk.witness * 2)
    .sort(
      (a, b) => cheb(spotOf(a), spotOf(target)) - cheb(spotOf(b), spotOf(target)) || a.id - b.id,
    )[0];
  if (ran) addMemory(ctx, ran.id, content.wild.folk.memories.ran, line, target.id);
}

/** The line's words: the species, who it went for and why, the blow struck and the bites. */
function describe(
  ctx: SystemContext,
  wolf: EntityRow,
  target: EntityRow,
  bites: readonly Blow[],
  hit: { by: EntityRow; weapon: string } | undefined,
) {
  const { content } = ctx;
  const words = content.wild.folk.words;
  const species = content.wild.predators.find((p) => p.kind === wolf['kind'])!.name;
  const why = whyWords(ctx, target);
  const tool = (k: string) => weaponName(content, k);
  const killed = hit && (wolf['hurt'] as number) + 1 >= content.wild.folk.hits;
  const fight = hit
    ? ` ${(killed ? words.slew : words.struck)
        .replace('{name}', hit.by['name'] as string)
        .replace('{their}', pronouns(hit.by).their)
        .replace('{weapon}', tool(hit.weapon))}`
    : '';
  const part = (b: Blow) =>
    words.bitePart
      .replace('{part}', content.health.parts.find((x) => x.id === b.part)?.name ?? b.part)
      .replace('{severity}', content.health.severities.find((s) => s.id === b.severity)!.name);
  const name = target['name'] as string;
  const bitten = bites.length
    ? ` ${words.bitten.replace('{name}', name).replace('{bites}', list(bites.map(part)))}`
    : ` ${words.unhurt.replace('{name}', name)}`;
  return { species, name, why, fight, bitten };
}
