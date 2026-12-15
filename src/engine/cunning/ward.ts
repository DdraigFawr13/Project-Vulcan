// Wards (P7 Slice 6 part 3, V-343 q3 and defaults). At `ward.hour` each day a household whose
// home stands asks for a ward after a misfortune of the day before: one of them fell sick
// (against sickness) or a wolf went for one of them (against beasts), if a carver lives in the
// valley and no such ward or ask stands. A household a hedge-witch belongs to never asks (she will
// not sleep under a warded roof). The carver named, a taught, grown Gifted of `ward.schools`,
// takes it up at the work of the gift (the gift row, V-041), one a season, works `minutes` beside
// the door and carves it; the household pays one of `pay` from the store. A ward stands until the
// house is no longer built. What it does is read through entity `charm.ts` (`wardOn`): beasts keep
// off its ground (herding fight), a catching sickness gets into the household less (health sick),
// and no spell crosses its door (the gift's healing and warming). Part 4: against witchcraft,
// asked after a curse's wasting fever, or under Watch or Drive out by a household that fears a
// Gifted of another house; no curse lands under it (bargain.ts).
import type { EntityRow, SimEvent, Stub } from '../core/index.ts';
import { itemName } from '../core/index.ts';
import { homeName, householdOf, housesOf, seasonKey } from '../build/index.ts';
import { addEntity, alive, darkActs, entityOf, personOf, tableOf } from '../entity/index.ts';
import type { Schemas } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { fearsOf, giftOf, isGifted, waysNow } from '../gift/index.ts';
import { illDef, illsOf } from '../health/index.ts';
import { takeFrom } from '../goods/index.ts';
import { allLines } from '../log/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { goBeside, people } from '../band/index.ts';
import { inStoreOf, storeStacks, tired } from './still.ts';
import { besideWork, stopWork } from './work.ts';

export const WARD = 'ward';

export const WARD_TABLES: Schemas = {
  /** A ward asked for or carved: over `house`'s door (its main row), `against` sickness, beasts
   * or witchcraft, asked by `asker` of `carver` after the `cause` line (`asked` the ask's line);
   * `state` `asked` or `carved` (`line`, `season`, `paid` what was given); `ended` the tick the
   * house fell (0 while it stands). */
  ward: {
    ...{ house: 'entity', against: 'text', asker: 'entity', carver: 'entity', cause: 'event' },
    ...{ asked: 'event', state: 'text', line: 'event', season: 'int', paid: 'text', ended: 'int' },
  },
};

const wards = (ctx: SystemContext): EntityRow[] => ctx.world.entities['ward'] ?? [];

/** Whether `p` can carve wards: a taught, grown Gifted of the ward schools. */
function carver(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const g = giftOf(world, p.id);
  if (!g?.['taught'] || !isGifted(content, g['tier'] as string)) return false;
  if (p['status'] !== 'alive' || !grown(world, content, p)) return false;
  return content.cunning.ward.schools.includes(g['school'] as string);
}

/** A bout shown in the last day in the household: a curse's fever (`curse`) or another. */
function sickIn(ctx: SystemContext, ids: readonly number[], curse: boolean) {
  const { world, content } = ctx;
  const bout = illsOf(world).find(
    (r) =>
      ids.includes(r['person'] as number) &&
      (r['line'] as number) > 0 &&
      (r['shows'] as number) > world.tick - 1440 &&
      (r['ill'] === content.cunning.curse.ill) === curse,
  );
  if (!bout) return undefined;
  const ill = (illDef(content, bout['ill'] as string)?.name ?? '').replace(/^(the|a) /, '');
  return { line: bout['line'] as number, who: bout['person'] as number, ill };
}

/** Under Watch or Drive out, one of the household who fears a Gifted of another house. */
function fearIn(ctx: SystemContext, ids: readonly number[]) {
  const { world, content } = ctx;
  const ways = waysNow(world, content);
  if (ways !== content.gift.seen.watch && ways !== content.gift.seen.drive) return undefined;
  for (const g of tableOf(world, 'gift')) {
    const q = personOf(world, g['person']);
    if (q?.['status'] !== 'alive' || ids.includes(q.id) || !isGifted(content, g['tier'] as string))
      continue;
    const who = fearsOf(world, content, q.id).find((id) => ids.includes(id));
    const line = Math.max(
      ...(['signLine', 'castLine', 'outsideLine'] as const).map((k) => (g[k] as number) || 0),
    );
    if (who !== undefined && line > 0) {
      const words = content.cunning.ward.feared
        .replace('{name}', (personOf(world, who)?.['name'] as string) ?? 'one of them')
        .replace('{witch}', q['name'] as string);
      return { line, who, ill: '', words };
    }
  }
  return undefined;
}

/** The misfortune of the last day that makes the household ask for a ward `against`, if any. */
function misfortune(
  ctx: SystemContext,
  ids: readonly number[],
  against: string,
): { line: number; who: number; ill: string; words?: string } | undefined {
  const { world } = ctx;
  if (against === 'sickness') return sickIn(ctx, ids, false);
  if (against === 'witchcraft') return sickIn(ctx, ids, true) ?? fearIn(ctx, ids);
  if (against !== 'beasts') return undefined;
  const since = world.tick - 1440;
  const bit = allLines(world).find(
    (e: SimEvent | Stub) =>
      e.type === 'wild.attacked' && e.tick > since && 'actors' in e && ids.includes(e.actors[0]!),
  ) as SimEvent | undefined;
  return bit && { line: bit.id, who: bit.actors[0]!, ill: '' };
}

/** The daily round: wards on fallen houses end; households asks after a misfortune. */
export function wardHour(ctx: SystemContext): void {
  const { world, content } = ctx;
  if (Math.floor((world.tick % 1440) / 60) !== content.cunning.ward.hour) return;
  const houses = housesOf(world);
  for (const w of wards(ctx)) {
    const h = houses.find((x) => x.id === w['house']);
    if (!w['ended'] && (!h || h['state'] !== 'built')) w['ended'] = world.tick;
  }
  const by = alive(world).filter((p) => carver(ctx, p));
  if (!by.length) return;
  for (const h of houses) {
    if (h['of'] || h['hall'] || !h['owner'] || h['state'] !== 'built') continue;
    const ids = householdOf(world, h['owner'] as number);
    if (ids.some((id) => personOf(world, id)?.['master'] === content.gift.witch.noun)) continue;
    for (const against of Object.keys(content.cunning.ward.after)) ask(ctx, h, ids, against, by);
  }
}

function ask(ctx: SystemContext, h: EntityRow, ids: number[], against: string, all: EntityRow[]) {
  // The first carver not of the household; against witchcraft, never one who sells curses.
  const by = all.find(
    (p) =>
      !ids.includes(p.id) &&
      !(against === 'witchcraft' && darkActs(ctx.world, ctx.content, p.id).curse),
  );
  if (!by) return;
  const { world, content } = ctx;
  if (wards(ctx).some((w) => w['house'] === h.id && w['against'] === against && !w['ended']))
    return;
  const m = misfortune(ctx, ids, against);
  if (!m) return;
  const asker = personOf(world, h['owner'] as number)!;
  const after = (m.words ?? content.cunning.ward.after[against] ?? '')
    .replace('{name}', (personOf(world, m.who)?.['name'] as string) ?? 'one of them')
    .replace('{ill}', m.ill);
  const line = ctx.emit('ward.asked', {
    causes: [m.line],
    actors: [asker.id, by.id],
    data: {
      ...{ name: asker['name'] as string, carver: by['name'] as string, against },
      ...{ home: homeName(world, content, h), after },
    },
  });
  addEntity(world, 'ward', {
    ...{ house: h.id, against, asker: asker.id, carver: by.id, cause: m.line, asked: line },
    ...{ state: 'asked', line: 0, season: 0, paid: '', ended: 0 },
  });
}

const doorOf = (ctx: SystemContext, h: EntityRow) => {
  const width = ctx.world.map.width;
  const door = h['door'] as number;
  return { x: door % width, y: Math.floor(door / width), z: 0 };
};

/** Takes up carving a ward asked of `p`, from the gift row; true when on the way. */
export function takeUpWard(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  if (!carver(ctx, p) || tired(ctx, p)) return false;
  const season = seasonKey(world, content);
  if (wards(ctx).some((w) => w['carver'] === p.id && w['season'] === season && w['line']))
    return false;
  const busy = new Set(
    people(world)
      .filter((q) => q['what'] === WARD)
      .map((q) => q['target']),
  );
  const w = wards(ctx).find(
    (r) => r['carver'] === p.id && r['state'] === 'asked' && !r['ended'] && !busy.has(r.id),
  );
  const h = w && entityOf(world, 'house', w['house'] as number);
  if (!w || !h || h['state'] !== 'built') return false;
  const at = doorOf(ctx, h);
  if (!goBeside(ctx, p, at.x, at.y, 0)) return false;
  Object.assign(p, { job: content.gift.cast.job.id, what: WARD, target: w.id, work: -1, make: '' });
  return true;
}

/** A minute of carving: false when it is over. */
export function wardMinute(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const w = entityOf(world, 'ward', p['target'] as number);
  const h = w && entityOf(world, 'house', w['house'] as number);
  if (!w || !h || h['state'] !== 'built' || w['state'] !== 'asked') return stopWork(p);
  const step = besideWork(ctx, p, doorOf(ctx, h), () => content.cunning.ward.minutes);
  if (step === 'lost') return stopWork(p);
  if (step === 'done') carve(ctx, p, w, h);
  return step === 'done' ? stopWork(p) || true : true;
}

/** Carves the ward: the household pays from the store, one line. */
function carve(ctx: SystemContext, p: EntityRow, w: EntityRow, h: EntityRow): void {
  const { world, content } = ctx;
  const kind = content.cunning.ward.pay
    .map((k) => ({ k, n: inStoreOf(world, k) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)[0]?.k;
  if (kind) takeFrom(world, storeStacks(world, kind)[0]!, 1);
  const paid = kind ? itemName(content, kind).replace(/s$/, '') : '';
  const asker = personOf(world, w['asker'] as number);
  const line = ctx.emit('ward.carved', {
    causes: [w['asked'] as number],
    actors: [p.id, ...(asker ? [asker.id] : [])],
    data: {
      ...{ carver: p['name'] as string, against: w['against'] as string },
      ...{ home: homeName(world, content, h), name: (asker?.['name'] as string) ?? 'them' },
      paid: paid ? `, who paid ${/^[aeiou]/.test(paid) ? 'an' : 'a'} ${paid}` : '',
    },
  });
  Object.assign(w, { state: 'carved', line, season: seasonKey(world, content), paid });
}
