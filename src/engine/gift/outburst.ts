// The outburst (P7 Slice 2, V-330 q5). Hourly it reads the ledger's new lines for great strain:
// grief (a spouse, child, parent or sibling dead, `outburst.grief`), fear (a wound, a beast,
// `fear`) or rage (a fight, a shaming at the moot, `rage`, every actor). A grown untaught Gifted
// so strained, who never broke out, breaks out `chance` in 100: a real event of their school
// (burst.ts) that harms things, never people, with a line citing the strain. Once a life; never a
// child, and it never falls on one.
import { pronouns, type EntityRow, type SimEvent } from '../core/index.ts';
import { personOf, people } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { linesAfter } from '../log/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { harmOf } from './burst.ts';
import { isGifted } from './tables.ts';

const parents = (p: EntityRow): unknown[] => [p['mother'], p['father']].filter((id) => id);

/** Whether `q` is the spouse, child, parent or sibling of `dead`. */
function kinOf(q: EntityRow, dead: EntityRow): boolean {
  if (q.id === dead.id) return false;
  if (q['partner'] === dead.id || dead['partner'] === q.id) return true;
  if (parents(q).includes(dead.id) || parents(dead).includes(q.id)) return true;
  return parents(q).some((id) => parents(dead).includes(id));
}

/** Whom line `e` strains, and the kind of strain. */
function strained(ctx: SystemContext, e: SimEvent): { kind: string; who: EntityRow[] } | undefined {
  const o = ctx.content.gift.outburst;
  if (o.grief.includes(e.type)) {
    const dead = personOf(ctx.world, e.actors[0] ?? 0);
    return dead && { kind: 'grief', who: people(ctx.world).filter((q) => kinOf(q, dead)) };
  }
  const kind = o.fear.includes(e.type) ? 'fear' : o.rage.includes(e.type) ? 'rage' : '';
  if (!kind) return undefined;
  const who = e.actors.map((id) => personOf(ctx.world, id)).filter((q): q is EntityRow => !!q);
  return { kind, who };
}

/** `p` breaks out, under the strain of line `e`. */
function breakOut(ctx: SystemContext, g: EntityRow, p: EntityRow, e: SimEvent, kind: string) {
  const o = ctx.content.gift.outburst;
  const school = g['school'] as string;
  const harm = harmOf(ctx, p, school);
  const line = ctx.emit('gift.outburst', {
    causes: [e.id, g['line'] as number].filter((l) => l > 0).sort((a, b) => b - a),
    actors: [p.id],
    data: {
      ...{ name: p['name'] as string, why: o.why[kind] ?? kind },
      what: harm.idle
        ? (ctx.content.gift.words['wild'] ?? '').replace('{them}', pronouns(p).them)
        : (o.schools[school]?.words ?? ''),
      did: harm.did,
    },
  });
  g['burst'] = line;
  harm.apply(line);
}

/** Each hour: the new lines' strains, and who breaks out under them. */
export function outburstHour(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const fresh = linesAfter(world.log, state['burstSeen'] ?? 0);
  if (fresh.length) state['burstSeen'] = fresh.at(-1)!.id;
  for (const e of fresh) {
    const s = strained(ctx, e);
    for (const p of s?.who ?? []) {
      const g = (world.entities['gift'] ?? []).find((x) => x['person'] === p.id);
      if (!g || g['taught'] || g['burst'] || !isGifted(content, g['tier'] as string)) continue;
      if (p['status'] !== 'alive' || !grown(world, content, p)) continue;
      if (ctx.rng().int(100) < content.gift.outburst.chance) breakOut(ctx, g, p, e, s!.kind);
    }
  }
}
