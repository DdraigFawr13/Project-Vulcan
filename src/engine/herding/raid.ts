// An outlaw caught raiding (P8 Slice 2 part 2, V-376 q3): whoever sees the raid weighs standing as
// in any fight (courage.ts); kin and close friends of the outlaw never strike them. Two or more
// standing and the outlaw drops what they took and runs at once (outnumbered); one standing
// strikes first, and a hit sends the outlaw off wounded, the goods dropped; a miss and the outlaw
// strikes back, and a stander deeply hurt breaks (q2); else the outlaw gets away. Nobody strikes
// one who is down, and one who is down does not fight. One `outlaw.fought` line cites the raid; the raid is still charged at the moot.
import { list, streamFor, type EntityRow, type RngStream } from '../core/index.ts';
import { kinOf } from '../entity/index.ts';
import { talkersOf } from '../colony/index.ts';
import { isDown, wound, pronouns } from '../health/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { readyToStand, weigh } from './courage.ts';
import { armourOf, blowOn, type Blow, recordFight, weaponName } from './blows.ts';
import { blowLands, loose } from './strike.ts';
import { loneTry, loneWords, toldLone, type LoneTry } from './magic.ts';

/** How the fight with a raider ended: `fled` (goods dropped) or `away` (they kept them). */
export interface RaidFight {
  ended: 'fled' | 'away';
  line: number;
}

/** Fills `{slot}`s from `w`, an unknown one left as it is. */
export const fill = (t: string, w: Readonly<Record<string, string>>): string =>
  t.replace(/\{(\w+)\}/g, (_, k: string) => w[k] ?? `{${k}}`);

/** Whether `q` is kin to the outlaw or one they talk with: they never strike them. */
const spares = (ctx: SystemContext, q: EntityRow, outlaw: EntityRow): boolean =>
  kinOf(ctx.world, q, outlaw.id) || talkersOf(ctx.world, ctx.content, q).includes(outlaw.id);

/** "a deep cut to the arm" for a blow's line. */
function woundText(ctx: SystemContext, b: Blow): string {
  const h = ctx.content.health;
  const part = h.parts.find((x) => x.id === b.part)?.name ?? b.part;
  return `${h.severities.find((s) => s.id === b.severity)?.name ?? b.severity}, on the ${part}`;
}

/** Whether a blow is deep enough to break the one it struck (fight.json `break.deep`). */
function breaks(ctx: SystemContext, b: Blow): boolean {
  const sevs = ctx.content.health.severities.map((s) => s.id);
  return sevs.indexOf(b.severity) >= sevs.indexOf(ctx.content.fight.break.deep);
}

/**
 * The seers of outlaw `outlaw`'s raid at `at` weigh standing; undefined when nobody stands (the
 * raid goes as before). `goods` names what was taken; `cause` is the raid's line.
 */
export function fightRaid(
  ctx: SystemContext,
  outlaw: EntityRow,
  at: { x: number; y: number },
  seers: readonly EntityRow[],
  goods: string,
  cause: number,
): RaidFight | undefined {
  const { world, content } = ctx;
  const f = content.fight;
  const w = f.raid.words;
  if (isDown(world, outlaw.id)) return undefined;
  const [told, spared]: [string[], string[]] = [[], []];
  const able = seers.filter((q) => {
    if (isDown(world, q.id)) return false;
    if (!spares(ctx, q, outlaw)) return true;
    spared.push(fill(w.spare, { name: q['name'] as string, outlaw: outlaw['name'] as string }));
    return false;
  });
  const ready = able.filter((q) => readyToStand(ctx, q));
  const standers: EntityRow[] = [];
  for (const q of able) {
    const choice = weigh(ctx, q, ready, [], 1);
    if (!choice.stand) continue;
    standers.push(q);
    const words = f.courage.words.stood.replace('{why}', choice.why.join(', '));
    told.push(words.replace('{name}', q['name'] as string));
  }
  if (!standers.length) return undefined;
  told.push(...spared);
  const o = outlaw['name'] as string;
  const blows: { who: EntityRow; b: Blow }[] = [];
  const out: Fought =
    standers.length >= f.break.outnumbered
      ? {
          ended: 'fled',
          said: [
            fill(w.many, {
              outlaw: o,
              count: String(standers.length),
              them: pronouns(outlaw).them,
              goods,
            }),
          ],
        }
      : duel(ctx, standers[0]!, outlaw, goods, blows);
  const { ended } = out;
  const fight = out.said.join('; ');
  const line = ctx.emit('outlaw.fought', {
    causes: [cause].filter((c) => c > 0),
    actors: [...new Set([outlaw.id, ...seers.map((q) => q.id)])],
    data: { told: list(told).replace(/^./, (c) => c.toUpperCase()), fight, outlaw: o },
  });
  for (const { who, b } of blows)
    wound(
      ctx,
      who,
      {
        ...b,
        what: who === outlaw ? 'was struck raiding' : 'was struck by an outlaw',
        where: 'town',
        place: 'near',
      },
      [line],
      who !== outlaw && b.mortal,
    );
  for (const q of standers)
    addMemory(ctx, q.id, content.wild.folk.memories.fought, line, outlaw.id);
  for (const q of seers)
    if (!standers.includes(q))
      addMemory(ctx, q.id, content.wild.folk.memories.attack, line, outlaw.id);
  recordFight(
    ctx,
    { kind: 'outlaw', at, target: outlaw.id, foe: outlaw.id, sides: standers.map((q) => q.id) },
    { from: world.tick, ended, blood: blows.length },
    line,
  );
  if (out.spell) toldLone(ctx, out.spell, standers, at, line);
  return { ended, line };
}

interface Fought {
  ended: RaidFight['ended'];
  said: string[];
  /** The one try of a small spell, if the stander had one to cast. */
  spell?: LoneTry | undefined;
}

/** The one try of a small spell before the blows (P8 Slice 8, V-443). Nobody is beside the
 * stander to be hurt, so only one whose gift is welcome casts. `off` when the outlaw runs. */
function magicFirst(
  ctx: SystemContext,
  rng: RngStream,
  d: EntityRow,
  outlaw: EntityRow,
  goods: string,
  blows: { who: EntityRow; b: Blow }[],
): { spell?: LoneTry | undefined; off: boolean; words: string } {
  const spell = loneTry(ctx, rng, [d], false);
  if (!spell) return { off: false, words: '' };
  const foe = outlaw['name'] as string;
  const say = (key: string, wound = '') => loneWords(ctx, spell, key, { foe, goods, wound });
  if (!spell.off) return { spell, off: false, words: say('lone.miss') };
  const { does, weapon } = spell.c.def;
  if (does !== 'burn') return { spell, off: true, words: say('lone.outlaw') };
  const b = blowOn(ctx, rng, weapon ?? '', armourOf(ctx, outlaw.id));
  if (!b) return { spell, off: false, words: say('lone.miss') };
  blows.push({ who: outlaw, b });
  return { spell, off: true, words: say('lone.burn', woundText(ctx, b)) };
}

/** One stander against the outlaw, by turns up to the folk's `rounds`: each blow that lands or is
 * turned is told, and the fight ends when the outlaw is struck (they run) or the stander breaks. */
function duel(
  ctx: SystemContext,
  d: EntityRow,
  outlaw: EntityRow,
  goods: string,
  blows: { who: EntityRow; b: Blow }[],
): Fought {
  const { world, content } = ctx;
  const w = content.fight.raid.words;
  const rng = streamFor(world, 'wild');
  const [name, o] = [d['name'] as string, outlaw['name'] as string];
  const said: string[] = [];
  const { spell, off, words } = magicFirst(ctx, rng, d, outlaw, goods, blows);
  if (words) said.push(words);
  if (off) return { ended: 'fled', said, spell };
  for (let round = 0; round < content.wild.folk.rounds; round += 1) {
    const mine = loose(ctx, d) ?? content.fight.unarmed;
    if (blowLands(ctx, rng, d, mine)) {
      const b = blowOn(ctx, rng, mine, armourOf(ctx, outlaw.id));
      if (b) {
        blows.push({ who: outlaw, b });
        const struck = fill(w.struck, {
          ...{ name, outlaw: o, their: pronouns(d).their, weapon: weaponName(content, mine) },
          ...{ wound: woundText(ctx, b), goods },
        });
        return { ended: 'fled', said: [...said, struck], spell };
      }
    }
    const theirs = loose(ctx, outlaw) ?? content.fight.unarmed;
    const b = blowOn(ctx, rng, theirs, armourOf(ctx, d.id, true));
    if (!b) {
      said.push(fill(w.turned, { name, outlaw: o }));
      continue;
    }
    blows.push({ who: d, b });
    said.push(
      fill(w.hit, {
        ...{ name, outlaw: o, their: pronouns(outlaw).their, weapon: weaponName(content, theirs) },
        wound: woundText(ctx, b),
      }),
    );
    if (!breaks(ctx, b)) continue;
    said.push(fill(w.broke, { name, why: content.fight.break.words.hurt }));
    break;
  }
  return { ended: 'away', said: [...said, fill(w.away, { outlaw: o, goods })], spell };
}
