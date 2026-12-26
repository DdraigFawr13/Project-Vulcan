// When a fire is out (V-383 defaults): one line says what burned, who fought it and who has no
// roof; each remembers it, and by nature some blame whoever's fire it was, others forgive them.
import { list, type EntityRow } from '../core/index.ts';
import { alive, personOf, removeEntity, tableOf } from '../entity/index.ts';
import { bedOwnedBy, builtHome, houseAt, houseCalled, housesOf, plansFor } from '../build/index.ts';
import { grown } from '../family/index.ts';
import { traitsIn } from '../herding/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { placeOf } from './things.ts';

/** Whether this fire took the roof or the walls of thing `t`. */
const taken = (ctx: SystemContext, t: EntityRow): boolean =>
  t['what'] === 'roof'
    ? !housesOf(ctx.world).find((h) => h.id === t['ref'])?.['roof']
    : t['what'] === 'walls' && t['ended'] === 'burned';

/** Whether `p` has their bed or their home in a house of `lost`, those this fire took. */
function homeless(ctx: SystemContext, p: EntityRow, lost: ReadonlySet<number>): boolean {
  const { world } = ctx;
  const bed = bedOwnedBy(world, p.id);
  const h = bed?.['z'] === 0 && houseAt(world, bed['x'] as number, bed['y'] as number);
  if (h) return lost.has(h.id);
  const home = builtHome(world, p.id);
  return !!home && lost.has(home.id);
}

/** How a lost or saved house is told: roofs burned, and those burned to the ground. */
function burnedWords(ctx: SystemContext, rows: readonly EntityRow[]): string {
  const { world, content } = ctx;
  const words = content.blaze.words;
  const lost = rows.filter((t) => t['ended'] === 'burned');
  const places = (what: string) => [
    ...new Set(lost.filter((t) => t['what'] === what).map((t) => placeOf(world, t))),
  ];
  const n = rows.filter((t) => t['what'] === 'roof' && taken(ctx, t));
  const roofs = new Set(n.map((t) => placeOf(world, t))).size;
  const head = !roofs
    ? words['burnedNone']!
    : roofs === 1
      ? words['burnedOne']!
      : words['burned']!.replace('{count}', String(roofs));
  const down = places('walls').map((id) =>
    houseCalled(
      ctx,
      housesOf(world).find((h) => h.id === id)!,
    ),
  );
  return head + (down.length ? words['walled']!.replace('{houses}', list(down)) : '');
}

/** What the closing line tells of the goods, the fighting and the homeless. */
function outWords(
  ctx: SystemContext,
  blaze: EntityRow,
  rows: readonly EntityRow[],
  fought: readonly EntityRow[],
  out: readonly EntityRow[],
): Record<'goods' | 'fought' | 'homeless', string> {
  const { words } = ctx.content.blaze;
  const names = (rows: readonly EntityRow[]) => list(rows.map((p) => p['name'] as string));
  const buckets = String(Math.round((blaze['buckets'] as number) / 100));
  const say = words[out.length > 1 ? 'homeless' : 'homelessOne']!;
  const told = (hay: boolean) => {
    const n = rows
      .filter((t) => (t['what'] === 'rick') === hay)
      .reduce((sum, t) => sum + (t['goods'] as number), 0);
    return n ? words[hay ? 'hay' : 'goods']!.replace('{count}', String(n)) : '';
  };
  return {
    goods: told(false) + told(true),
    fought: fought.length
      ? words['fought']!.replace('{names}', names(fought)).replace('{buckets}', buckets)
      : words['alone']!,
    homeless: out.length ? say.replace('{names}', names(out)) : '',
  };
}

/** The fire is out: its line, then what each remembers of it. */
export function putOut(ctx: SystemContext, blaze: EntityRow): void {
  const { world, content } = ctx;
  const rows = tableOf(world, 'burning').filter((t) => t['blaze'] === blaze.id);
  const folk = alive(world);
  const fought = folk.filter((p) => (blaze['fought'] as number[]).includes(p.id));
  const lost = new Set(rows.filter((t) => taken(ctx, t)).map((t) => t['ref'] as number));
  const out = folk.filter((p) => homeless(ctx, p, lost));
  const began = housesOf(world).find((h) => h.id === blaze['house']);
  const causes = [blaze['line'], ...rows.map((t) => t['line']), blaze['bell']] as number[];
  const line = ctx.emit('blaze.out', {
    causes: [...new Set(causes)].filter((l) => l > 0),
    actors: fought.map((p) => p.id),
    data: {
      at: began ? houseCalled(ctx, began) : '',
      burned: burnedWords(ctx, rows),
      ...outWords(ctx, blaze, rows, fought, out),
    },
  });
  Object.assign(blaze, { state: 'out', out: line });
  for (const p of fought) addMemory(ctx, p.id, content.blaze.memories.line, line);
  for (const p of out) addMemory(ctx, p.id, content.blaze.memories.home, line);
  if (out.length) blame(ctx, blaze['by'] as number, line, new Set([...out, ...fought]));
}

/** The one whose fire it was is ashamed; by nature some hold it against them, others forgive. */
function blame(ctx: SystemContext, by: number, line: number, folk: ReadonlySet<EntityRow>): void {
  const { memories, hard, soft } = ctx.content.blaze;
  if (!by || personOf(ctx.world, by)?.['status'] !== 'alive') return;
  addMemory(ctx, by, memories.shame, line);
  for (const p of folk) {
    if (p.id === by || !grown(ctx.world, ctx.content, p)) continue;
    const blames = traitsIn(ctx, p, hard).length > 0;
    if (blames === traitsIn(ctx, p, soft).length > 0) continue;
    addMemory(ctx, p.id, blames ? memories.blame : memories.forgive, line, by);
  }
}

/** Hourly: a burnt house whose walls and roof stand again is a home once more; old rows go. */
export function mend(ctx: SystemContext): void {
  const { world } = ctx;
  for (const r of [...tableOf(world, 'burnt')]) {
    const h = housesOf(world).find((x) => x.id === r['house']);
    if (h && !(h['roof'] && plansFor(world, h.id).every((p) => p['state'] === 'built'))) continue;
    removeEntity(world, 'burnt', r.id);
  }
}

/** A finished fire's things are told and dropped, once nobody shows them. */
export function forget(ctx: SystemContext): void {
  const { world } = ctx;
  for (const t of [...tableOf(world, 'burning')]) {
    const b = tableOf(world, 'blaze').find((x) => x.id === t['blaze']);
    if (b?.['state'] !== 'burning') removeEntity(world, 'burning', t.id);
  }
}
