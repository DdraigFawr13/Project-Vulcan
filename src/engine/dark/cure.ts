// The quack's cures (6E Slice 2, V-252, V-256). A stage with `cure` sells a sick grown-up (not
// kin) a cure that does nothing, once in `every` days, for `count` food: from the sick one's own
// stash, else from the store in their name, into the quack's. When that sickness passes within
// `dark.cure.days`, the quack takes the credit (`dark.credit`), unless a real healer gave a draught
// meanwhile: then the quack is shown up by them (a turning point). When the sick one dies of it,
// the quack is unmasked: the path ends, and they are charged for the moot (defy `charge`).
import { TICKS_PER_DAY, type EntityRow, type SimEvent } from '../core/index.ts';
import { countOf } from '../calling/index.ts';
import { charge } from '../defy/index.ts';
import { alive, darkActs, kinOf, personOf, moveItem, entityOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { itemsOf, inStore, layItem, takeFrom } from '../goods/index.ts';
import { boutOf } from '../health/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { endPath } from './end.ts';
import { defOf, openPaths, secretOf } from './tables.ts';

/** Food a fee may come from: the sick one's own stash, else a stack lying in the store. */
export function feeFrom(ctx: SystemContext, patient: EntityRow): EntityRow | undefined {
  const { world, content } = ctx;
  const food = itemsOf(world)
    .filter((i) => (i['count'] as number) > 0 && (content.life.eat[i['kind'] as string] ?? 0) > 0)
    .filter((i) => !content.life.lastResort.includes(i['kind'] as string));
  const own = food.find((i) => i['holder'] === patient.id && i['state'] === 'hid');
  if (own) return own;
  return food
    .filter((i) => !i['holder'] && !i['state'])
    .find((i) => inStore(world, i['x'] as number, i['y'] as number, i['z'] as number));
}

/** The fee taken from `from` into `q`'s stash: the count taken and the stash it went to. */
export function takeFee(ctx: SystemContext, q: EntityRow, from: EntityRow, count: number) {
  const kind = from['kind'] as string;
  const n = takeFrom(ctx.world, from, count);
  if (!n) return { n, laid: undefined };
  const spot = { x: q['x'] as number, y: q['y'] as number, z: q['z'] as number };
  const id = layItem(
    ctx.world,
    { kind, count: n, ...spot, made: 0 },
    { owner: q.id, state: 'hid' },
  );
  const laid = entityOf(ctx.world, 'item', id);
  if (laid) moveItem(laid, { holder: q.id });
  return { n, laid };
}

/** A sick grown-up `q` would sell to: not themselves, not kin, not already sold this bout, and
 * given no healer's draught for it. */
function patientFor(ctx: SystemContext, q: EntityRow): EntityRow | undefined {
  const { world, content, state } = ctx;
  return alive(world)
    .filter((x) => x.id !== q.id && grown(world, content, x) && !kinOf(world, q, x.id))
    .filter((x) => {
      const b = boutOf(world, x.id);
      return b?.['state'] === 'sick' && !b['draught'] && !state[`curer#${x.id}`];
    })
    .sort((a, b) => a.id - b.id)[0];
}

/** At the last stage with `dark.cure.trusted` credits: trusted for life. */
function trusted(ctx: SystemContext, row: EntityRow, q: EntityRow): boolean {
  const def = defOf(ctx.content, row);
  const { n, last } = countOf(ctx.state, 'dark.credit', 0, q.id);
  if (!def.ends?.['trusted'] || (row['stage'] as number) < def.stages.length - 1) return false;
  if (n < ctx.content.callings.dark.cure.trusted) return false;
  endPath(ctx, row, 'trusted', last, `${n} mendings to their name`);
  return true;
}

const forget = (ctx: SystemContext, id: number): void => {
  for (const k of ['curer', 'cure', 'fee', 'cureAt', 'draught', 'bout'])
    delete ctx.state[`${k}#${id}`];
};

/** Sales whose `dark.cure.days` are past with no line to settle them (a bout closed quietly, the
 * one sold to gone): forgotten. */
function lapse(ctx: SystemContext): void {
  const days = ctx.content.callings.dark.cure.days * TICKS_PER_DAY;
  for (const k of Object.keys(ctx.state).filter((x) => x.startsWith('curer#'))) {
    const id = Number(k.slice('curer#'.length));
    if (ctx.world.tick - (ctx.state[`cureAt#${id}`] ?? 0) > days) forget(ctx, id);
  }
}

/** Daily: each quack due a sale sells one. */
export function cures(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const c = content.callings.dark.cure;
  lapse(ctx);
  for (const row of openPaths(world)) {
    const q = personOf(world, row['person'])!;
    if (trusted(ctx, row, q)) continue;
    const act = darkActs(world, content, q.id).cure;
    const last = state[`cure@${q.id}`] ?? -Infinity;
    if (!act || q['status'] !== 'alive' || world.tick - last < act.every * TICKS_PER_DAY) continue;
    const sick = patientFor(ctx, q);
    const from = sick && feeFrom(ctx, sick);
    if (!sick || !from) continue;
    const bout = boutOf(world, sick.id)!;
    const what = c.what[(q.id + sick.id + world.tick) % c.what.length]!;
    const food = (content.items.find((d) => d.id === from['kind'])?.name ?? '').toLowerCase();
    const { n, laid } = takeFee(ctx, q, from, act.count);
    if (!n) continue;
    const line = ctx.emit('dark.cure', {
      causes: [row['line'] as number, bout['line'] as number].filter((l) => l > 0),
      actors: [q.id, sick.id],
      data: {
        name: q['name'] as string,
        other: sick['name'] as string,
        what,
        fee: `${n} ${food}`,
        secret: secretOf(row),
      },
    });
    if (laid) laid['made'] = line;
    Object.assign(state, { [`cure@${q.id}`]: world.tick, [`curer#${sick.id}`]: q.id });
    Object.assign(state, {
      [`cure#${sick.id}`]: line,
      [`fee#${sick.id}`]: n,
      [`cureAt#${sick.id}`]: world.tick,
    });
    state[`bout#${sick.id}`] = bout['line'] as number;
  }
}

/** The quack's path, if `id` still walks one that sells cures. */
const quackRow = (ctx: SystemContext, id: number): EntityRow | undefined =>
  openPaths(ctx.world).find(
    (r) => r['person'] === id && defOf(ctx.content, r).stages.some((s) => s.acts?.cure),
  );

/** The one they sold to died of it: unmasked, and charged for the moot. */
function unmasked(ctx: SystemContext, e: SimEvent, dead: number, quack: number): void {
  const { world, content, state } = ctx;
  const row = quackRow(ctx, quack);
  const q = personOf(world, quack);
  const d = personOf(world, dead);
  if (!row || !q || !d || q['status'] !== 'alive') return;
  endPath(ctx, row, 'unmasked', e.id, `${d['name'] as string} died of it`);
  const kin = alive(world)
    .filter((x) => kinOf(world, x, dead) && grown(world, content, x) && x.id !== quack)
    .sort((a, b) => a.id - b.id);
  const cure = state[`cure#${dead}`] ?? e.id;
  charge(ctx, q, 'cheated', { caught: e.id, deed: cure }, kin, {
    count: state[`fee#${dead}`] ?? 0,
  });
}

/** The sickness passed: the credit, or shown up by a real healer. */
function passed(ctx: SystemContext, e: SimEvent, sick: number, quack: number): void {
  const { world, content, state } = ctx;
  const row = quackRow(ctx, quack);
  const q = personOf(world, quack);
  if (!row || !q) return;
  const healer = personOf(world, state[`draught#${sick}`] ?? 0);
  if (healer) {
    addMemory(ctx, quack, content.callings.dark.cure.shownUp, e.id, healer.id);
    return;
  }
  ctx.emit('dark.credit', {
    causes: [e.id, state[`cure#${sick}`] ?? 0].filter((l) => l > 0),
    actors: [quack, sick],
    data: {
      name: q['name'] as string,
      other: personOf(world, sick)?.['name'] as string,
      secret: secretOf(row),
    },
  });
}

/** The bout of someone `quack` sold to is over: passed or died, within `dark.cure.days`. */
function settle(ctx: SystemContext, e: SimEvent, sick: number, quack: number): void {
  const { state, world, content } = ctx;
  const days = content.callings.dark.cure.days * TICKS_PER_DAY;
  if (world.tick - (state[`cureAt#${sick}`] ?? 0) > days) return;
  if (!e.causes.includes(state[`bout#${sick}`] ?? -1)) return;
  if (e.type === 'health.passed') passed(ctx, e, sick, quack);
  else unmasked(ctx, e, sick, quack);
}

/** A new line: a draught given, a sickness passed or a death, for someone a quack sold to. */
export function watchCure(ctx: SystemContext, e: SimEvent): void {
  const { state } = ctx;
  const sick = e.type === 'health.draught' ? (e.actors[1] ?? 0) : (e.actors[0] ?? 0);
  const quack = state[`curer#${sick}`];
  if (!quack) return;
  if (e.type === 'health.draught') {
    if (e.actors[0] !== quack) state[`draught#${sick}`] = e.actors[0] ?? 0;
    return;
  }
  if (e.type !== 'health.passed' && e.type !== 'health.died') return;
  settle(ctx, e, sick, quack);
  forget(ctx, sick);
}
