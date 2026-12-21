// Everyday spells (P8 Slice 1, V-374 q4, V-375): one beginner's spell a quiet school, learnt
// right after its first, cast wherever a taught Gifted is awake (cast.ts) when its need is there,
// at most once a day. Keep it fresh (water): a store within `cast.daily.near` tiles where food lies
// spoiling keeps it at half the loss till dawn (keep `fresh.ts`). Drying wind (air), rain or
// shine: the cut hay not yet dry is ready for the rick, else the nearest pile the rain wet dries (keep
// `wet.ts`). Green hand (life): a weak young in a fold near them grows strong, else a sown field
// near them ripens a day sooner (build `growAhead`). Settle a quarrel (mind): the strongest fresh
// grudge someone who sees them holds against one still living, else their fresh hurt (none of
// `cast.daily.not`), fades in half its days left and weighs one less (needs `softenMemory`);
// all who see it fear meddling with minds (seen.ts, q3). Each line names the need it answered.
import { clockAt, itemName, lower, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { fieldPlace, fieldTiles, growAhead, liveFields } from '../build/index.ts';
import { personOf } from '../entity/index.ts';
import { animalWord, dampSwaths, dryHay, flocksOf, saveYoung, weakYoung } from '../flock/index.ts';
import { dryPile, freshStoreNear, keepFresh, wetLineOf, wetPiles } from '../keep/index.ts';
import { memoriesOf, seenBy, softenMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import type { Target } from './cast.ts';

const words = (ctx: SystemContext, key: string): string => ctx.content.gift.cast.words[key] ?? '';

/** Within `cast.daily.near` tiles of `p` on the surface. */
function near(ctx: SystemContext, p: EntityRow, x: number, y: number): boolean {
  const reach = ctx.content.gift.cast.daily.near;
  return Math.max(Math.abs(x - (p['x'] as number)), Math.abs(y - (p['y'] as number))) <= reach;
}

/** Keep it fresh: the store near them where food lies spoiling. */
export function freshTarget(ctx: SystemContext, p: EntityRow): Target | undefined {
  const at = freshStoreNear(ctx, p, ctx.content.gift.cast.daily.near);
  if (!at) return undefined;
  const lost = at.lost ? words(ctx, 'lost').replace('{count}', String(at.lost)) : '';
  return {
    run: () => {
      keepFresh(ctx, at.store);
      return words(ctx, 'fresh').replace('{where}', at.where).replace('{lost}', lost);
    },
    cite: at.cite || (p['took'] as number),
    tell: true,
  };
}

/** Drying wind: the cut hay not yet dry, else the nearest pile the rain wet. */
export function dryTarget(ctx: SystemContext, p: EntityRow): Target | undefined {
  const { world, content } = ctx;
  const weather = world.systems['weather'];
  const flock = [...flocksOf(world)]
    .sort((a, b) => a.id - b.id)
    .find((f) => dampSwaths(content, f));
  const rain = wetLineOf(ctx) || (weather?.['spell'] as number) || 0;
  if (flock) {
    const swaths = dampSwaths(content, flock);
    return {
      run: () => {
        dryHay(content, flock);
        return words(ctx, 'dryHay').replace('{swaths}', String(swaths));
      },
      cite: (flock['line'] as number) || rain,
      tell: true,
    };
  }
  // A pile drying by itself tonight needs no wind, unless it rains today.
  const pile = wetPiles(ctx, { x: p['x'] as number, y: p['y'] as number }).find(
    (i) => (i['wet'] as number) > 1 || !!weather?.['wet'],
  );
  if (!pile) return undefined;
  const where = `at ${pile['x'] as number}, ${pile['y'] as number}`;
  return {
    run: () => {
      dryPile(pile);
      return words(ctx, 'dryPile')
        .replace('{what}', itemName(content, pile['kind'] as string))
        .replace('{where}', where);
    },
    cite: rain || (pile['made'] as number),
    tell: true,
  };
}

/** Green hand: a weak young near them, else a sown field near them. */
export function greenTarget(ctx: SystemContext, p: EntityRow): Target | undefined {
  const { world, content } = ctx;
  if (p['z'] !== 0) return undefined;
  for (const flock of [...flocksOf(world)].sort((a, b) => a.id - b.id)) {
    const young = weakYoung(world, flock).find((a) =>
      near(ctx, p, a['x'] as number, a['y'] as number),
    );
    if (!young) continue;
    return {
      run: () => {
        saveYoung(young);
        return words(ctx, 'lamb').replace('{young}', animalWord(content, young));
      },
      cite: (flock['line'] as number) || (p['took'] as number),
      tell: true,
    };
  }
  // Nothing grows in winter (V-375 defaults).
  const season = content.calendar.seasons[clockAt(world.tick, content.calendar).season];
  if (season === 'winter') return undefined;
  const w = world.map.width;
  const field = liveFields(world).find(
    (f) => f['state'] === 'sown' && fieldTiles(f).some((i) => near(ctx, p, i % w, (i / w) | 0)),
  );
  if (!field) return undefined;
  const crop = content.buildings.field.crops.find((c) => c.id === field['crop'])?.name ?? '';
  const at = fieldPlace(world, field);
  return {
    run: () => {
      growAhead(field);
      return words(ctx, 'green')
        .replace('{crop}', crop.toLowerCase())
        .replace('{x}', String(at.x))
        .replace('{y}', String(at.y));
    },
    cite: (field['last'] as number) || (p['took'] as number),
    tell: true,
  };
}

/** A fresh bad memory worth easing: a day or more of it left, not one the spell leaves be. */
function sore(ctx: SystemContext, m: EntityRow): number {
  const def = ctx.content.memories.find((d) => d.id === m['memory']);
  const { not, meddle } = ctx.content.gift.cast.daily;
  // Never their own fear of meddling: a spell must not make its own need.
  if (!def || def.mood >= 0 || not.includes(def.id) || def.id === meddle) return 0;
  return (m['until'] as number) - ctx.world.tick >= TICKS_PER_DAY ? -def.mood : 0;
}

/** Settle a quarrel: the strongest grudge against one still living held by someone who sees
 * them, else the strongest fresh hurt; ties to the lower row id. */
export function settleTarget(ctx: SystemContext, p: EntityRow): Target | undefined {
  const { world, content } = ctx;
  let best: { m: EntityRow; q: EntityRow; grudge: boolean; score: number } | undefined;
  for (const q of seenBy(world, content, p)) {
    for (const m of memoriesOf(world, q.id)) {
      const ache = sore(ctx, m);
      if (!ache) continue;
      const about = m['about'] ? personOf(world, m['about'] as number) : undefined;
      const grudge = about?.['status'] === 'alive' && about.id !== q.id;
      const score = (grudge ? 1_000_000 : 0) + (m['weight'] as number) * 1000 + ache;
      if (!best || score > best.score || (score === best.score && m.id < best.m.id))
        best = { m, q, grudge, score };
    }
  }
  if (!best) return undefined;
  const { m, q, grudge } = best;
  const def = content.memories.find((d) => d.id === m['memory'])!;
  const about = m['about'] ? personOf(world, m['about'] as number) : undefined;
  const text = lower(def.text.replace('{about}', (about?.['name'] as string) ?? ''));
  return {
    run: () => {
      softenMemory(world, content, m);
      return words(ctx, grudge ? 'quarrel' : 'hurt')
        .replace('{who}', q['name'] as string)
        .replace('{text}', text);
    },
    cite: (m['line'] as number) || (p['took'] as number),
    tell: true,
    meddles: true,
  };
}
