// What a bought curse does (P7 Slice 6 part 4b, V-343 q4): one small real harm to the grown-up
// named, drawn from those that can land on them: a wasting `fever` (always), a `row` of the sown
// field nearest their home soured (its tiles yield cunning.json `curse.sour` per cent until the
// field is sown anew or reaped; build `tileYield` reads the field's `soured`), or a `beast` they
// or their kin tamed lamed (table `lame`). A lame beast not salved within `curse.lame.days` is
// marked to be put down (flock `cull`, a line); at `curse.lame.salve` o'clock, with a beast salve
// in the store, the awake grown-up with the most of the herding skill rubs it in (`still.salved`).
// The fever is health's `expose` with no crisis; nothing here touches a child.
import { pronouns, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { fieldsOf, fieldTiles } from '../build/index.ts';
import { addEntity, alive, entityOf, kinOf, personOf, removeEntity } from '../entity/index.ts';
import type { Schemas } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { animalWord } from '../flock/index.ts';
import { expose, guarded, homeHouse, illDef } from '../health/index.ts';
import { takeFrom } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { skillOf } from '../band/index.ts';
import { inStoreOf, storeStacks } from './still.ts';

export const LAME_TABLES: Schemas = {
  /** A beast lamed by a curse: the `animal`, the curse's `line`, the tick it is put down `until`. */
  lame: { animal: 'entity', line: 'event', until: 'int' },
};

export type HarmKind = 'fever' | 'row' | 'beast';
export interface Harm {
  kind: HarmKind;
  words: string;
  field?: EntityRow;
  tiles?: number[];
  animal?: EntityRow;
}

const lames = (ctx: SystemContext): EntityRow[] => ctx.world.entities['lame'] ?? [];
const SALVE = 'draught-salve';

/** Where `q` lives: their home's door, else where they stand. */
function homeAt(ctx: SystemContext, q: EntityRow): { x: number; y: number } {
  const h = entityOf(ctx.world, 'house', homeHouse(ctx.world, ctx.content, q));
  const at = h ?? q;
  return { x: at['x'] as number, y: at['y'] as number };
}

/** The unsoured row (one line of tiles) of the sown field nearest `q`'s home. */
function rowOf(ctx: SystemContext, q: EntityRow): Harm | undefined {
  const { world, content } = ctx;
  const w = world.map.width;
  const home = homeAt(ctx, q);
  const far = (t: number) => Math.abs((t % w) - home.x) + Math.abs(Math.floor(t / w) - home.y);
  for (const f of fieldsOf(world)
    .filter((x) => x['state'] === 'sown' && fieldTiles(x).length > 0)
    .sort((a, b) => far(fieldTiles(a)[0]!) - far(fieldTiles(b)[0]!) || a.id - b.id)) {
    const sour = (f['soured'] as number[] | undefined) ?? [];
    const free = fieldTiles(f).filter((t) => !sour.includes(t));
    if (!free.length) continue;
    const y = Math.floor(free.sort((a, b) => far(a) - far(b) || a - b)[0]! / w);
    const tiles = free.filter((t) => Math.floor(t / w) === y);
    const crop = content.buildings.field.crops.find((c) => c.id === f['crop'])?.name ?? 'crop';
    const words = content.cunning.curse.harms.row.replace('{crop}', crop);
    return { kind: 'row', words, field: f, tiles };
  }
  return undefined;
}

/** A grown kept beast `q` or their kin tamed, not lame already. */
function beastOf(ctx: SystemContext, q: EntityRow): Harm | undefined {
  const { world, content } = ctx;
  const lamed = new Set(lames(ctx).map((r) => r['animal'] as number));
  const a = (world.entities['animal'] ?? []).find((x) => {
    const by = x['tamedBy'] as number;
    if (!by || x['young'] || x['cull'] || lamed.has(x.id)) return false;
    // Never a child's beast: the one who tamed it is the grown-up named or grown kin.
    const tamer = personOf(world, by);
    if (!tamer || !grown(world, content, tamer)) return false;
    return by === q.id || kinOf(world, q, by);
  });
  if (!a) return undefined;
  const animal = animalWord(content, a);
  const words = content.cunning.curse.harms.beast
    .replace('{a}', 'aeiou'.includes(animal.charAt(0)) ? 'an' : 'a')
    .replace('{animal}', animal)
    .replace('{they}', pronouns(q).they);
  return { kind: 'beast', words, animal: a };
}

/** One harm, drawn from those that can land on `q` (the fever not on one immune to it). */
export function pickHarm(ctx: SystemContext, q: EntityRow): Harm | undefined {
  const c = ctx.content.cunning.curse;
  const ill = illDef(ctx.content, c.ill);
  const fever: Harm | undefined =
    ill && !guarded(ctx, q.id, ill) ? { kind: 'fever', words: c.harms.fever } : undefined;
  const can = [fever, rowOf(ctx, q), beastOf(ctx, q)].filter((h): h is Harm => !!h);
  return can.length > 1 ? ctx.rng().pick(can) : can[0];
}

/** The harm lands on `q`, cited by the curse's `line`. */
export function doHarm(ctx: SystemContext, q: EntityRow, h: Harm, line: number): void {
  const { world, content } = ctx;
  const c = content.cunning.curse;
  if (h.kind === 'row' && h.field && h.tiles) {
    h.field['soured'] = [...((h.field['soured'] as number[] | undefined) ?? []), ...h.tiles];
  } else if (h.kind === 'beast' && h.animal) {
    const until = world.tick + c.lame.days * TICKS_PER_DAY;
    addEntity(world, 'lame', { animal: h.animal.id, line, until });
  } else expose(ctx, q, c.ill, c.fell, [line], { sure: true, shows: 0 });
}

/** The awake grown-up best at herding, to rub the salve in. */
function salver(ctx: SystemContext): EntityRow | undefined {
  const { world, content } = ctx;
  const skill = content.jobs.find((j) => j.id === 'herd')?.skill ?? '';
  return alive(world)
    .filter((p) => grown(world, content, p) && p['doing'] !== 'sleep')
    .sort((a, b) => skillOf(world, b, skill) - skillOf(world, a, skill) || a.id - b.id)[0];
}

/** Hourly: a lame beast is salved, put down past its days, or forgotten once it is gone. */
export function lameHour(ctx: SystemContext): void {
  const { world, content } = ctx;
  const c = content.cunning.curse.lame;
  const hour = Math.floor((world.tick % TICKS_PER_DAY) / 60);
  for (const r of [...lames(ctx)]) {
    const a = entityOf(world, 'animal', r['animal'] as number);
    if (!a || a['cull']) {
      removeEntity(world, 'lame', r.id);
      continue;
    }
    const data = { animal: animalWord(content, a) };
    const giver = hour === c.salve && inStoreOf(world, SALVE) > 0 ? salver(ctx) : undefined;
    if (giver) {
      const s = storeStacks(world, SALVE)[0]!;
      takeFrom(world, s, 1);
      ctx.emit('still.salved', {
        causes: [r['line'] as number, s['made'] as number].filter((l) => l > 0),
        actors: [giver.id],
        data: { ...data, name: giver['name'] as string },
      });
      removeEntity(world, 'lame', r.id);
    } else if (world.tick >= (r['until'] as number)) {
      a['cull'] = world.tick;
      ctx.emit('cunning.lameCulled', { causes: [r['line'] as number], data });
      removeEntity(world, 'lame', r.id);
    }
  }
}
