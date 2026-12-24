// Carpentry (P3.4, V-041): nobody is told to make furniture. A free person able for the carpentry
// job (the Work sheet's Carpentry row, after Building) takes up the bench the colony planned,
// else a piece already started, else the next thing a room lacks (build/wants.ts). They fetch the
// wood, bring it to the bench (the bench's own plan, for the bench), work there for the piece's
// minutes (shorter with crafting skill, which they practise), and the piece is set at the spot
// chosen when it was taken up. Its quality is their crafting level plus a seeded roll.
import { knackScore } from '../gift/index.ts';
import { isShrine, shrineBuilt } from '../faith/index.ts';
import { streamFor, type EntityRow, type FurnitureKind } from '../core/index.ts';
import {
  anyBench,
  benchOf,
  buildWell,
  buildWork,
  strainWorks,
  wellsOf,
  furnitureKind,
  furnitureLacks,
  furnitureOf,
  HEARTH,
  houseAt,
  nextWant,
  qualityOf,
  roomName,
  wantSignature,
  WELL,
  type Want,
} from '../build/index.ts';
import { addEntity, moveItem, entityOf, entityIf } from '../entity/index.ts';
import { layHearth } from '../fire/index.ts';
import { layItem, loadOf, raiseStock, takeFrom } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { stackOf } from './build.ts';
import { firstFine } from './fine.ts';
import { able, declineIfUnable, goBeside, outranked, people, practise } from '../band/index.ts';
import { priorityLine, same, scaled, skillOf, spotOf, walkTo, worked } from '../band/index.ts';

/** The skill a kind is made with: carpentry's, or its own job's (a hearth, by builders). */
const trade = (ctx: SystemContext, kind: FurnitureKind): string =>
  ctx.content.jobs.find((j) => j.id === (kind.job ?? ctx.content.buildings.furniture.job))?.skill ??
  '';

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Stops: the piece is done, gone or out of reach (anything carried goes to the store). */
function stop(p: EntityRow): false {
  p['job'] = '';
  p['plan'] = 0;
  p['target'] = -1;
  return false;
}

/** The pieces started that nobody is on, the bench first (it is the only one before a bench
 * stands). */
function openPieces(ctx: SystemContext, p: EntityRow): EntityRow[] {
  const { world } = ctx;
  const on = new Set(
    people(world)
      .filter((q) => q.id !== p.id && q['job'] === 'carpentry')
      .map((q) => q['plan']),
  );
  const built = !!benchOf(world);
  // A hearth is the builders' (hearth.ts).
  return furnitureOf(world).filter(
    (f) =>
      f['state'] === 'plan' &&
      !on.has(f.id) &&
      !furnitureKind(ctx.content, f).job &&
      (f['kind'] === 'bench' || built),
  );
}

/** What `p` would make now: a piece started, else (once a bench stands) the next thing a room
 * lacks. Wood they can reach is needed for a new piece. */
function choose(ctx: SystemContext, p: EntityRow): { piece?: EntityRow; want?: Want } | undefined {
  const { world, content } = ctx;
  if (!anyBench(world)) return undefined;
  const material = content.buildings.furniture.material;
  // A piece started whose next material can be reached first; one that cannot (the still's pot)
  // is chosen only to say it waits, once, and then leaves the bench to the rest.
  const open = openPieces(ctx, p);
  const ready = open.find((f) => {
    const lack = furnitureLacks(content, furnitureKind(content, f), f['have'] as number);
    return lack.need <= 0 || stackOf(ctx, p, lack.material);
  });
  if (ready) return { piece: ready };
  const stuck = open.find((f) => !f['waited']);
  if (stuck) return { piece: stuck };
  if (!benchOf(world)) return undefined;
  // A search that found nothing is not repeated until what rooms lack could have changed.
  const sig = wantSignature(world, content);
  if (ctx.state['idle'] === sig) return undefined;
  const want = nextWant(world, content);
  ctx.state['idle'] = want ? 0 : sig;
  return want && stackOf(ctx, p, material) ? { want } : undefined;
}

/** Why a want is made, in the words of its taking-up line. */
function whyOf(w: Want, name: string): string {
  if (w.why) return w.why;
  const { room } = w.rr;
  if (w.kind === 'bed')
    return `it has ${plural(room.sleepers, 'sleeper')} and ${plural(room.bedPieces, 'bed')}`;
  return w.need > 1
    ? `it has ${plural(w.have, name)} for ${plural(w.need, 'sleeper')}`
    : `it has no ${name}`;
}

/** Takes up carpentry if there is something to make and nobody free who puts it higher could. */
export function takeUpCarpentry(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const def = content.buildings.furniture;
  if (!anyBench(world)) return false;
  if (!able(content, p, def.job)) {
    declineIfUnable(ctx, p, def.job);
    return false;
  }
  if (outranked(ctx, p, def.job, (q) => choose(ctx, q) !== undefined)) return false;
  const pick = choose(ctx, p);
  if (!pick) return false;
  const bench = anyBench(world)!;
  const benchLine = (bench['made'] as number) || (bench['line'] as number);
  let piece = pick.piece;
  const kindId = piece ? (piece['kind'] as string) : pick.want!.kind;
  const kind = content.buildings.furniture.kinds.find((k) => k.id === kindId)!;
  const h = piece ? houseAt(world, piece['x'] as number, piece['y'] as number) : pick.want!.rr.h;
  // What it lacks next (the wood, or a kind's `also`, the still's pot) cannot be reached: said
  // once, until some is brought.
  const lack = piece && furnitureLacks(content, kind, piece['have'] as number);
  if (piece && lack && lack.need > 0 && !stackOf(ctx, p, lack.material)) {
    piece['waited'] ||= ctx.emit('build.waiting', {
      causes: [piece['line'] as number],
      data: {
        part: kind.name,
        x: piece['x'] as number,
        y: piece['y'] as number,
        good: lack.material,
      },
    });
    return false;
  }
  const why = pick.want
    ? whyOf(pick.want, kind.name)
    : kindId === 'bench'
      ? 'nobody can make furniture without one'
      : 'it was started and left';
  p['took'] = ctx.emit('work.tookUpCarpentry', {
    causes: [
      ...[
        kindId === 'bench' ? (bench['line'] as number) : benchLine,
        h?.['built'] as number,
        priorityLine(world, p.id, def.job),
      ].filter((l): l is number => !!l),
    ],
    actors: [p.id],
    data: {
      name: p['name'] as string,
      kind: kind.name,
      room: h ? roomName(world, content, h) : '',
      why,
    },
  });
  if (!piece) {
    const at = pick.want!.at;
    const id = addEntity(world, 'furniture', {
      ...{ kind: kindId, x: at.x, y: at.y, z: 0, facing: at.facing, quality: 0, maker: 0 },
      ...{
        owner: 0,
        made: 0,
        line: p['took'] as number,
        state: 'plan',
        have: 0,
        work: -1,
        waited: 0,
      },
    });
    piece = entityOf(world, 'furniture', id)!;
    raiseStock(ctx, def.material, kind.name, p['took'] as number);
  }
  p['job'] = 'carpentry';
  p['plan'] = piece.id;
  p['target'] = -1;
  return furnishing(ctx, p);
}

/** Goes for the wood (or the hearth's stone), or picks it up when standing on it. */
export function fetchWood(
  ctx: SystemContext,
  p: EntityRow,
  need: number,
  material: string,
): boolean {
  const { world, content } = ctx;
  let item = entityIf(world, 'item', p['target'] as number, (i) => !i['holder']);
  if (!item) {
    item = stackOf(ctx, p, material);
    if (!item) return stop(p);
    p['target'] = item.id;
  }
  if (!same(spotOf(item), spotOf(p))) return walkTo(ctx, p, spotOf(item)) || stop(p);
  const count = Math.min(need, content.work.haul.load, item['count'] as number);
  if (count === (item['count'] as number)) moveItem(item, { holder: p.id });
  else {
    takeFrom(world, item, count);
    const kind = item['kind'] as string;
    const id = layItem(
      world,
      { kind, count, ...spotOf(p), made: item['made'] as number },
      { wet: item['wet'] as number },
    );
    moveItem(entityOf(world, 'item', id)!, { holder: p.id });
  }
  p['target'] = -1;
  return true;
}

/** One minute on the piece they took up; false when it is done, gone or out of reach (they look
 * for work again, and wood they carry goes to the store). */
export function furnishing(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const def = content.buildings.furniture;
  const piece = entityOf(world, 'furniture', p['plan'] as number);
  if (!piece || piece['state'] === 'built') return stop(p);
  const kind = furnitureKind(content, piece);
  const lack = furnitureLacks(content, kind, piece['have'] as number);
  const material = lack.material;
  // The bench and a hearth are made where they stand; everything else is made at the bench.
  const at = piece['kind'] === 'bench' || kind.job ? piece : benchOf(world);
  if (!at) return stop(p);
  const [x, y] = [at['x'] as number, at['y'] as number];
  const here = spotOf(p);
  const beside = here.z === 0 && Math.abs(here.x - x) + Math.abs(here.y - y) === 1;
  const need = lack.need;
  const load = loadOf(world, p.id);
  if (load && (need <= 0 || load['kind'] !== material)) return stop(p);
  if (load) {
    if (!beside) return goBeside(ctx, p, x, y) || stop(p);
    const used = Math.min(need, load['count'] as number);
    Object.assign(piece, { have: (piece['have'] as number) + used, waited: 0 });
    takeFrom(world, load, used);
    return true;
  }
  if (need > 0) return fetchWood(ctx, p, need, material);
  if (!beside) return goBeside(ctx, p, x, y) || stop(p);
  const level = skillOf(world, p, trade(ctx, kind));
  const skilled = kind.job ? content.buildings.skilled : def.skilled;
  // A hearth or other builders' piece is worked with the builder's tool, furniture with the
  // carpenter's (tools.json `serves`).
  const use = kind.job ? 'build' : 'carpentry';
  if ((piece['work'] as number) < 0)
    piece['work'] = scaled(
      ctx,
      p,
      use,
      Math.max(1, Math.ceil((kind.minutes * skilled) / (skilled + level))),
    );
  piece['work'] = (piece['work'] as number) - 1;
  worked(ctx, p, use);
  practise(ctx, p, trade(ctx, kind), p['took'] as number);
  if ((piece['work'] as number) > 0) return true;
  lastStroke(ctx, p, piece, kind, level);
  stop(p);
  return true;
}

/** The piece is done: each kind's own line (a hearth, the first well, a strain's work, a
 * shrine, a smithy's station), else made furniture with its quality. */
function lastStroke(
  ctx: SystemContext,
  p: EntityRow,
  piece: EntityRow,
  kind: FurnitureKind,
  level: number,
): void {
  const { world, content } = ctx;
  if (kind.id === HEARTH) layHearth(ctx, p, piece);
  else if (kind.id === WELL && !wellsOf(world).length) buildWell(ctx, p, piece);
  else if (strainWorks(content).has(kind.id)) buildWork(ctx, p, piece);
  else if (isShrine(content, kind.id)) shrineBuilt(ctx, p, piece);
  else if (kind.job) setStation(ctx, p, piece);
  else finish(ctx, p, piece, level);
}

/** A smithy's forge, anvil block or tub is set: builders make it of stone or wood, with no
 * quality of its own. */
function setStation(ctx: SystemContext, p: EntityRow, piece: EntityRow): void {
  const kind = furnitureKind(ctx.content, piece);
  const made = ctx.emit('furniture.made', {
    causes: [p['took'] as number, piece['line'] as number].filter((l) => l > 0),
    actors: [p.id],
    data: {
      name: p['name'] as string,
      what: `${/^[aeiou]/.test(kind.name) ? 'an' : 'a'} ${kind.name}`,
      room: 'smithy',
    },
  });
  Object.assign(piece, { state: 'built', maker: p.id, made, work: 0, waited: 0 });
}

/** The piece is made: its quality is the maker's crafting level plus a roll of up to `roll` either
 * way. It stands at the spot chosen when it was taken up. */
function finish(ctx: SystemContext, p: EntityRow, piece: EntityRow, level: number): void {
  const { world, content } = ctx;
  const def = content.buildings.furniture;
  const rolled = level + streamFor(world, def.stream).between(-def.roll, def.roll);
  const score = knackScore(ctx, p, rolled);
  const word = qualityOf(content, score).word;
  const kind = furnitureKind(content, piece);
  const what = `${/^[aeiou]/.test(word) ? 'an' : 'a'} ${word} ${kind.name}`;
  const h = houseAt(world, piece['x'] as number, piece['y'] as number);
  const bench = benchOf(world);
  const made = ctx.emit('furniture.made', {
    causes: [
      p['took'] as number,
      ...(bench
        ? [(bench['made'] as number) || (bench['line'] as number)]
        : [piece['line'] as number]),
    ].filter((l) => l > 0),
    actors: [p.id],
    data: {
      name: p['name'] as string,
      what,
      room: h ? roomName(world, content, h) : '',
    },
  });
  Object.assign(piece, { state: 'built', quality: score, maker: p.id, made, work: 0, waited: 0 });
  firstFine(ctx, p, score, word, what, made);
}
