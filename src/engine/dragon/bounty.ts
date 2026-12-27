// A price on its head (V-439 q4): goods set apart from the store draw a named hunter from the
// nearest place. They walk in, live in the valley until it comes again and then go out to meet it.
// The goods are theirs only if it is hurt or killed; else they come back to the store.
import { TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { admit, sendBack, walkIn } from '../band/index.ts';
import { askSpot } from '../build/index.ts';
import { addEntity, entityOf } from '../entity/index.ts';
import { fromStore, giveArms, layItem, layTool, storeCounts } from '../goods/index.ts';
import { isDown, pronouns } from '../health/index.ts';
import { neighboursOf } from '../region/index.ts';
import { refuse, type SystemContext } from '../sim/index.ts';
import { goodsWords } from '../raid/index.ts';
import { bountyNow, dragonAsks, dragonOf, fill } from './tables.ts';

type Ctx = Pick<SystemContext, 'world' | 'content'>;

/** Whether a price can be set on its head today: none stands, the goods lie in store and there is a
 * place to send word to. */
export function canPrice({ world, content }: Ctx): boolean {
  const { item, count } = content.dragon.bounty;
  if (!dragonAsks(dragonOf(world)) || bountyNow(world)) return false;
  return (
    !!nearest({ world, content }) && (storeCounts(world, [item], true).get(item) ?? 0) >= count
  );
}

export const nearest = ({ world, content }: Ctx) => neighboursOf(world.seed, content)[0];

/** The order (the card's plate): the goods are set apart and word goes out. */
export function setPrice(ctx: SystemContext, cause: number): void {
  const { world, content } = ctx;
  if (!canPrice(ctx))
    return refuse(ctx, 'setPrice', 'it is too late, or there is nothing to set', cause);
  const d = dragonOf(world)!;
  const b = content.dragon.bounty;
  const place = nearest(ctx)!;
  const count = fromStore(world, b.item, b.count, true);
  const line = ctx.emit('dragon.priced', {
    causes: [d['ask'] as number, cause],
    data: {
      ...{ name: d['name'] as string, place: place.name },
      goods: goodsWords(content, [[b.item, count]]),
    },
  });
  addEntity(world, 'bounty', {
    ...{ dragon: d.id, item: b.item, count, line, place: place.name, hunter: 0, state: 'sent' },
    // Word goes out and the hunter walks back.
    due: world.tick + (place.days + b.wait) * TICKS_PER_DAY,
  });
}

export const hunterOf = (ctx: Ctx, b: EntityRow | undefined): EntityRow | undefined =>
  b && entityOf(ctx.world, 'person', b['hunter'] as number);

/** The hunter living here for the price, up and able to meet it. */
export function hunterReady(ctx: Ctx): EntityRow | undefined {
  const b = bountyNow(ctx.world);
  const p = b?.['state'] === 'here' ? hunterOf(ctx, b) : undefined;
  return p && p['status'] === 'alive' && !isDown(ctx.world, p.id) ? p : undefined;
}

/** Nothing left to hunt, or nobody to hunt it: why the goods go back. One on the road is let come. */
function goneWhy(b: EntityRow, d: EntityRow, p: EntityRow | undefined): string {
  const on = b['state'] === 'coming' ? 'stranger' : 'alive';
  if (b['state'] !== 'sent' && p?.['status'] !== on) return 'gone';
  const asleep = d['state'] === 'dead' || d['state'] === 'asleep';
  return asleep && b['state'] !== 'coming' ? (d['state'] as string) : '';
}

/** Hourly: the hunter sets off, or, the matter settled, goes home once fit to walk. */
export function bountyHour(ctx: SystemContext): void {
  const { world, content } = ctx;
  const b = bountyNow(world);
  if (!b) return;
  const d = dragonOf(world)!;
  const w = content.dragon.words;
  const p = hunterOf(ctx, b);
  const name = (p?.['name'] as string | undefined) ?? '';
  if (b['state'] === 'won' || b['state'] === 'lost') return settle(ctx, b, p);
  const back = goneWhy(b, d, p);
  if (back)
    return lose(ctx, b, fill(w[`back.${back}`]!, { hunter: name, name: d['name'] as string }));
  if (b['state'] === 'sent' && world.tick >= (b['due'] as number)) setOff(ctx, b, d);
}

/** A hunter from the nearest place takes the price and walks in. */
function setOff(ctx: SystemContext, b: EntityRow, d: EntityRow): void {
  const { content } = ctx;
  const def = content.dragon.bounty;
  const place = nearest(ctx)!;
  const rng = ctx.rng();
  const p = walkIn(ctx, rng, {
    home: { name: place.name, culture: place.culture, days: place.days, dir: place.dir },
    ...{ skill: def.skill, level: rng.between(def.level[0]!, def.level[1]!), reach: def.reach },
    say: (q) =>
      ctx.emit('dragon.hunter', {
        causes: [b['line'] as number],
        actors: [q.id],
        data: {
          ...{ hunter: q['name'] as string, noun: def.noun, place: place.name },
          ...{ goods: goodsWords(content, [[b['item'] as string, b['count'] as number]]) },
          ...{ name: d['name'] as string },
        },
      }),
    extra: { master: def.noun },
  });
  if (!p) return;
  p['stranger'] = p['arrived']!;
  Object.assign(b, { hunter: p.id, state: 'coming' });
}

/** Each minute: a hunter come to the green stays, with the spear they brought. */
export function takeInHunter(ctx: SystemContext): void {
  const { world, content } = ctx;
  const b = bountyNow(world);
  if (b?.['state'] !== 'coming') return;
  const p = hunterOf(ctx, b);
  if (p?.['status'] !== 'stranger') return;
  if ((p['path'] as number[]).length) return;
  const line = p['arrived'] as number;
  admit(ctx, p, line);
  // A guest: they came for one thing, and have no home of their own here.
  const years = content.calendar.daysPerMonth * content.calendar.monthsPerYear * 100;
  const until = world.tick + years * TICKS_PER_DAY;
  Object.assign(p, { guest: until, wantsFrom: until });
  const at = { x: p['x'] as number, y: p['y'] as number, z: 0 };
  giveArms(world, layTool(world, content, at, { ...content.dragon.bounty.tool, made: line }), p.id);
  b['state'] = 'here';
}

/** The price goes back to the store, by `why`. */
export function lose(ctx: SystemContext, b: EntityRow, why: string): void {
  const { world, content } = ctx;
  const d = dragonOf(world)!;
  const [item, count] = [b['item'] as string, b['count'] as number];
  const line = ctx.emit('dragon.priceBack', {
    causes: [b['line'] as number, d['last'] as number],
    data: { goods: goodsWords(content, [[item, count]]), why },
  });
  layItem(world, { kind: item, count, ...askSpot(world, content), made: line });
  Object.assign(b, { count: 0, state: 'lost' });
}

/** Won or lost, the hunter goes home as soon as they can walk; with the price if it is theirs. */
function settle(ctx: SystemContext, b: EntityRow, p: EntityRow | undefined): void {
  const { world, content } = ctx;
  if (!p || p['status'] !== 'alive') {
    // Dead of it, with the price won: it goes back to the store.
    if (b['count']) {
      const name = (p?.['name'] as string | undefined) ?? '';
      lose(ctx, b, fill(content.dragon.words['back.died']!, { hunter: name }));
    }
    b['state'] = 'over';
    return;
  }
  if (isDown(world, p.id)) return;
  const goods: [string, number][] = [[b['item'] as string, b['count'] as number]];
  const won = (b['count'] as number) > 0;
  ctx.emit('dragon.hunterHome', {
    causes: [won ? (dragonOf(world)!['last'] as number) : (b['line'] as number)],
    actors: [p.id],
    data: {
      ...{ hunter: p['name'] as string, place: b['place'] as string, their: pronouns(p).their },
      with: won ? goodsWords(content, goods) : content.dragon.words['nothing']!,
    },
  });
  Object.assign(p, { guest: -1, job: '' });
  sendBack(ctx, [p]);
  b['state'] = 'over';
}
