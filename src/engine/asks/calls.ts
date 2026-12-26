// When a village asks, and for what (Phase 8P Slice 4, V-399). Each day at the strangers' hour two
// dice fall, always, on a stream of their own: whether anyone asks today and which. Every village
// may ask for what its record, its kind, the season or the valley's name gives it cause to
// (asks.json `village`), if the valley holds some, has the workplace for it or can always gather
// it. Asks are `calls.gap` days apart, no kind comes twice in `calls.again` days, no village asks
// more than `calls.most` times in them, and one refused something small not at all for a while. The
// ask comes by someone on the home road, citing its cause; its card and its day are as before.
import {
  clockAt,
  TICKS_PER_DAY,
  streamFor,
  type EntityRow,
  type GoodAskDef,
  type VillageAskDef,
} from '../core/index.ts';
import { nameFrom, roadHeld } from '../band/index.ts';
import { hallOf, piecesOf, stationOf } from '../build/index.ts';
import { personOf } from '../entity/index.ts';
import { asksOf, fitsAsk, haveOf, itemsOf, liveAsks } from '../goods/index.ts';
import { knownLeans, leanDef, leanWord } from '../lean/index.ts';
import { neighboursOf, type Neighbour } from '../region/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { passShut } from '../weather/index.ts';
import { addAsk, wantsOf } from './asks.ts';
import { BED } from './villages.ts';

const MILLION = 1_000_000;

/** An ask a village may make today: its want, the words of its cause and the lines behind it. */
export interface Call {
  n: Neighbour;
  id: string;
  want: GoodAskDef;
  words: string;
  /** Its record's line, for a cause on record. */
  record: string;
  /** The line that made the valley known, for a lean. */
  known: number;
  w: number;
}

/** A village's asks of the last `calls.again` days (a feud's guest among them). */
const lately = (ctx: SystemContext): EntityRow[] => {
  const since = ctx.world.tick - ctx.content.asks.calls.again * TICKS_PER_DAY;
  return asksOf(ctx.world).filter(
    (a) => a['source'] === 'neighbour' && a['kind'] && (a['at'] as number) > since,
  );
};

/** The village that asked `a`: a feud's guest names it only by their home. */
const villageOf = (ctx: SystemContext, a: EntityRow): string => {
  if (a['kind'] !== BED) return a['of'] as string;
  return (personOf(ctx.world, Number(a['of']))?.['home'] as string | undefined) ?? '';
};

/** Whether the last village ask is long enough settled and `calls.gap` days past. */
function quiet(ctx: SystemContext, past: readonly EntityRow[]): boolean {
  const { world, content } = ctx;
  if (liveAsks(world).some((a) => a['source'] === 'neighbour')) return false;
  const last = Math.max(0, ...past.map((a) => a['at'] as number));
  return !last || world.tick - last >= content.asks.calls.gap * TICKS_PER_DAY;
}

/** Whether village `place` may ask at all: not twice this year, nor while it is cold. */
function mayAsk(ctx: SystemContext, past: readonly EntityRow[], place: string): boolean {
  const rows = ctx.world.entities['regard'] ?? [];
  return (
    past.filter((a) => villageOf(ctx, a) === place).length < ctx.content.asks.calls.most &&
    !rows.some((r) => r['place'] === place && (r['cold'] as number) > ctx.world.tick)
  );
}

/** Whether a feud's guest asks for their village `place` today, by the limits every ask keeps. */
export function bedCall(ctx: SystemContext, place: string): boolean {
  const past = lately(ctx);
  return quiet(ctx, past) && mayAsk(ctx, past, place) && !past.some((a) => a['kind'] === BED);
}

/** Whether the valley could give `want`: some lies free, its workplace stands, or it is `raw`. */
function canGive(ctx: SystemContext, def: VillageAskDef, want: GoodAskDef): boolean {
  const { world, content } = ctx;
  if (def.share && !def.count) return haveOf(world, content, want.good!) > 0;
  if (def.raw) return true;
  if (def.at && (piecesOf(world, def.at).length || stationOf(world, def.at)?.['state'] === 'built'))
    return true;
  const row = { id: 0, tool: want.tool ?? '', good: want.good ?? '', quality: '' };
  return itemsOf(world).some(
    (i) => !i['holder'] && !i['state'] && (i['x'] as number) >= 0 && fitsAsk(content, row, i),
  );
}

/** What village ask `def` wants now, and why: one for each lean the valley is known for. */
function wantsNow(ctx: SystemContext, def: VillageAskDef) {
  const { world, content } = ctx;
  if (!def.leans) return [{ want: def as GoodAskDef, words: def.words ?? '', known: 0 }];
  return knownLeans(world).flatMap((r) => {
    const want = def.leans![r['kind'] as string];
    if (!want) return [];
    const metal = (r['what'] as string) || '';
    const fill = (text: string) => text.replace('{what}', metal);
    const word = leanWord(leanDef(content, r['kind'] as string)!, r);
    return [
      {
        want: { ...want, what: fill(want.what), good: fill(want.good ?? '') },
        words: (def.words ?? '').replace('{word}', word),
        known: r['known'] as number,
      },
    ];
  });
}

/** Whether `month` is in `months` (first and last), or there are none. */
const inSeason = (months: readonly number[] | undefined, month: number): boolean =>
  !months || (month >= months[0]! && month <= months[1]!);

/** Every ask some village has cause to make today and the valley could meet. */
export function callsNow(ctx: SystemContext): Call[] {
  const { world, content } = ctx;
  const { village, calls } = content.asks;
  const past = lately(ctx);
  const month = clockAt(world.tick, content.calendar).month;
  const open = village.filter(
    (d) => inSeason(d.months, month) && !past.some((a) => a['kind'] === d.id),
  );
  const wants = open.flatMap((def) =>
    wantsNow(ctx, def)
      .filter((x) => canGive(ctx, def, x.want))
      .map((x) => ({ def, ...x })),
  );
  return neighboursOf(world.seed, content)
    .filter((n) => mayAsk(ctx, past, n.name))
    .flatMap((n) =>
      wants.flatMap(({ def, want, words, known }) => {
        const reason = n.reasons.find((r) => r.kind === def.record);
        if ((def.record && !reason) || (def.kinds && !def.kinds.includes(n.kind))) return [];
        const trouble = content.strangers.kinds.find((k) => k.id === def.record);
        return [
          {
            ...{ n, id: def.id, want, words: words || (trouble?.words ?? ''), known },
            record: reason?.line ?? '',
            w: ((def.record ? calls.record : 1) * content.strangers.notice.near) / n.days,
          },
        ];
      }),
    );
}

/** The call `die` (in a million) falls on, by weight. */
function fallsOn(calls: readonly Call[], die: number): Call {
  let left = (die / MILLION) * calls.reduce((n, c) => n + c.w, 0);
  return calls.find((c) => (left -= c.w) < 0) ?? calls.at(-1)!;
}

/** Each day at the strangers' hour: a village may ask, once a hall stands and the pass is open. */
export function villagesCall(ctx: SystemContext): void {
  const { world, content } = ctx;
  const c = clockAt(world.tick, content.calendar);
  if (c.hour !== content.strangers.draw.hour || c.minute !== 0) return;
  if (!neighboursOf(world.seed, content).length) return;
  const { calls } = content.asks;
  const dice = streamFor(world, 'calls');
  const [whether, which] = [dice.int(MILLION), dice.int(MILLION)];
  if (whether >= (calls.yearly * MILLION) / calls.again) return;
  if (!hallOf(world) || passShut(world)) return;
  if (!quiet(ctx, lately(ctx))) return;
  // Nobody comes by a road raiders camp on (P8 Slice 5).
  const open = callsNow(ctx).filter((call) => !roadHeld(world, call.n.dir));
  if (open.length) ask(ctx, fallsOn(open, which));
}

/** Someone from the village comes by the home road and asks. */
function ask(ctx: SystemContext, call: Call): void {
  const { world, content } = ctx;
  const { n } = call;
  const days = content.asks.regard.days;
  const settled = (world.entities['colony'] ?? [])[0]?.['settled'] as number | undefined;
  const from = settled || world.begunEvent;
  const cite = call.record
    ? ctx.emit('region.record', { causes: [from], data: { text: `“${call.record}”` } })
    : call.known || from;
  const rng = ctx.rng();
  const culture = content.cultures.find((c) => c.id === n.culture)!;
  const wants = wantsOf(ctx, call.want);
  const line = ctx.emit('neighbour.asked', {
    causes: [cite],
    data: {
      ...{ name: nameFrom(rng, culture.names, rng.pick(['f', 'm'])), place: n.name },
      ...{ words: call.words, what: wants.what, days: String(days) },
    },
  });
  const due = world.tick + days * TICKS_PER_DAY;
  addAsk(ctx, {
    ...{ ...wants, source: 'neighbour', asker: n.name, of: n.name, kind: call.id },
    ...{ cite, line, due },
  });
}
