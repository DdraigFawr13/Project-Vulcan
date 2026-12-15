// Soothe and healing touch (P7 Slice 3 part 3, V-332 defaults): a life Gifted beside someone hurt
// or sick, at the work of the gift (job.ts) or at a healer's dressing or draught, lays a spell on
// one wound or bout once. Soothe mends it a day sooner (a sickness ends a day sooner); healing
// touch does half the mending left at once and halves a fever's days (a sickness's days left are
// halved, and a grave case's death chance cut by half). A wound that could kill (mortal, or of
// the gravest severity) or a sickness turned grave pushes an overcast once (overcast.ts), at half
// strength. Each wound and bout keeps the spells laid on it (`magic`).
import { TICKS_PER_DAY, TICKS_PER_HOUR, type EntityRow } from '../core/index.ts';
import { houseAt, mainOf } from '../build/index.ts';
import { boutOf, homeHouse, illDef, openWounds, severityOf, woundName } from '../health/index.ts';
import { personOf, wardOn } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import type { Target } from './cast.ts';

/** Hundredths of an hour in a day of mending (health `progress`). */
const DAY = 24 * 100;
/** The jobs a healer's Healing row leads to (care `nurse.ts`). */
const NURSING: ReadonlySet<string> = new Set(['dress', 'draught']);

const laid = (r: EntityRow, spell: string): boolean =>
  String(r['magic'] ?? '')
    .split('|')
    .includes(spell);

const lay = (r: EntityRow, spell: string): void => {
  r['magic'] = [...String(r['magic'] ?? '').split('|'), spell].filter((x) => x).join('|');
};

/** Whether a ward keeps `caster`'s spell off `q` (P7 Slice 6): `q` lies under a warded roof
 * that is not the caster's own home, so the spell would cross its door. */
export function warded(ctx: SystemContext, caster: EntityRow, q: EntityRow): boolean {
  const { world, content } = ctx;
  if (q['z'] !== 0) return false;
  const h = houseAt(world, q['x'] as number, q['y'] as number);
  if (!h) return false;
  const main = mainOf(world, h).id;
  return !!wardOn(world, main) && homeHouse(world, content, caster) !== main;
}

/** The wound (worst first) or showing sickness of `q` that `spell` has not yet touched. */
export function hurtOf(ctx: SystemContext, q: EntityRow, spell: string) {
  const { world, content } = ctx;
  const wounds = openWounds(world, q.id)
    .filter((w) => severityOf(content, w).bleed > 0 && !laid(w, spell))
    .sort(
      (a, b) =>
        (b['mortal'] as number) - (a['mortal'] as number) ||
        severityOf(content, b).days - severityOf(content, a).days ||
        a.id - b.id,
    );
  if (wounds[0]) return { wound: wounds[0] };
  const bout = boutOf(world, q.id);
  return bout && bout['state'] === 'sick' && !laid(bout, spell) ? { bout } : undefined;
}

/** Whether a wound could kill: mortal, or of the slowest-mending severity there is. */
export function deadly(ctx: SystemContext, w: EntityRow): boolean {
  const worst = Math.max(...ctx.content.health.severities.map((s) => s.days));
  return !!w['mortal'] || severityOf(ctx.content, w).days >= worst;
}

/** The spell on a wound: soothe mends a day (half: half a day), touch half what is left (half: a
 * quarter) and cools a fever by as much. True when a fever was cooled. */
function onWound(ctx: SystemContext, w: EntityRow, touch: boolean, half: boolean): boolean {
  const total = severityOf(ctx.content, w).days * DAY;
  const done = w['progress'] as number;
  const add = touch ? (total - done) >> (half ? 2 : 1) : half ? DAY >> 1 : DAY;
  w['progress'] = Math.min(total - 1, done + Math.max(0, add));
  if (!touch || w['fester'] !== 1) return false;
  const tick = ctx.world.tick;
  const left = (w['feverEnd'] as number) - tick;
  if (left <= 0) return false;
  w['feverEnd'] = tick + left - (left >> (half ? 2 : 1));
  return true;
}

/** The spell on a sickness: soothe ends it a day sooner (half: half a day), touch takes half its
 * days left (half: a quarter) and half (a quarter) off a grave case's death chance. */
function onBout(ctx: SystemContext, r: EntityRow, touch: boolean, half: boolean): void {
  const tick = ctx.world.tick;
  const left = (r['ends'] as number) - tick;
  const less = touch ? left >> (half ? 2 : 1) : half ? TICKS_PER_DAY >> 1 : TICKS_PER_DAY;
  const ends = r['ends'] as number;
  r['ends'] = Math.min(ends, Math.max(tick + TICKS_PER_HOUR, ends - less));
  if (touch && r['grave']) {
    const cut = r['cut'] as number;
    r['cut'] = Math.min(100, cut + ((100 - cut) >> (half ? 2 : 1)));
  }
}

/** Who `p` is beside at their healing work, if they stand by them. */
function beside(ctx: SystemContext, p: EntityRow): EntityRow | undefined {
  const job = p['job'] as string;
  const at = job === ctx.content.gift.cast.job.id ? p['what'] === 'heal' : NURSING.has(job);
  if (!at || p['doing'] !== 'work' || (p['path'] as number[]).length) return undefined;
  const q = personOf(ctx.world, p['target'] as number);
  if (q?.['status'] !== 'alive' || q['z'] !== p['z']) return undefined;
  const d = Math.max(
    Math.abs((q['x'] as number) - (p['x'] as number)),
    Math.abs((q['y'] as number) - (p['y'] as number)),
  );
  return d <= 1 ? q : undefined;
}

/** What soothe or healing touch would do now for whoever `p` sits beside. */
export function healTarget(ctx: SystemContext, p: EntityRow, spell: string): Target | undefined {
  const q = beside(ctx, p);
  const hurt = q && !warded(ctx, p, q) && hurtOf(ctx, q, spell);
  if (!q || !hurt) return undefined;
  const { content } = ctx;
  const w = content.gift.cast.words;
  const touch = spell !== 'soothe';
  const r = hurt.wound ?? hurt.bout!;
  const what = hurt.wound
    ? woundName(content, hurt.wound)
    : (illDef(content, r['ill'] as string)?.name ?? '');
  const say = (k: string) =>
    (w[k] ?? '').replace('{who}', q['name'] as string).replace('{hurt}', what);
  const grave = hurt.wound ? deadly(ctx, hurt.wound) : !!r['grave'];
  const key = `${hurt.wound ? 'wound' : 'ill'}#${r.id}`;
  return {
    run: (half) => {
      lay(r, spell);
      const cooled = hurt.wound
        ? onWound(ctx, r, touch, half)
        : (onBout(ctx, r, touch, half), false);
      return say(touch ? 'touch' : 'soothe') + (cooled ? (w['fever'] ?? '') : '');
    },
    cite: (r['line'] as number) || (p['took'] as number),
    tell: true,
    helps: q.id,
    ...(grave ? { hard: { key, need: say('deadly'), life: true } } : {}),
  };
}
