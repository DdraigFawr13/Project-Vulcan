// Choosing a big work (6U Slice 7, V-288 q1, q2, q6). After a winter nobody went hungry, the first
// moot once a lean is known or a trouble has been felt at V-159's bar `felt` days in this season
// or the last chooses one; at the second fed winter at the latest the open leans are offered too.
// Each grown-up at the moot speaks for the known lean whose trade is theirs, else the trouble
// they feel, else an open lean whose trade is theirs; most voices win, the elder breaks a tie, and
// with nobody speaking at the latest moot the elder chooses. A finished kind is not offered again;
// a ruin chosen again is raised where it stands. The stone lean offers the stone bridge where a
// wooden bridge stands, else the standing stone.
import {
  clockAt,
  list,
  type EngineContent,
  type EntityRow,
  type WorkKindDef,
  type WorldState,
} from '../core/index.ts';
import { fordsOf } from '../build/index.ts';
import { cameTo, elderOf } from '../colony/index.ts';
import { addEntity, alive } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { settingOf } from '../law/index.ts';
import { leanWord } from '../lean/index.ts';
import { memoriesOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { townName } from '../town/index.ts';
import { circleOffer, speaksForCircle, taughtGifted } from './circle.ts';
import { worksOf } from './tables.ts';

/** A work the valley could choose: its kind, what it answers (`why`) and that line; `open` for a
 * lean not yet known. */
export interface Offer {
  def: WorkKindDef;
  why: string;
  line: number;
  open: boolean;
}

/** The season's number since the start, for the trouble tallies. */
export function seasonNo(world: WorldState, content: EngineContent): number {
  const c = clockAt(world.tick, content.calendar);
  return c.year * content.calendar.seasons.length + c.season;
}

const leanRow = (world: WorldState, kind: string): EntityRow | undefined =>
  (world.entities['lean'] ?? []).find((r) => r['kind'] === kind);

/** Whether a wooden bridge stands (build's `ford` rows, read as data). */
const woodBridge = (world: WorldState): boolean =>
  fordsOf(world).some((f) => f['kind'] === 'bridge-wood' && f['state'] === 'built');

/** The offer of a lean's work: known, or (with `open`) open. */
function leanOffer(
  world: WorldState,
  content: EngineContent,
  def: WorkKindDef,
  open: boolean,
): Offer | undefined {
  if (def.by === 'bridge' && !woodBridge(world)) return undefined;
  const r = leanRow(world, def.lean!);
  const ldef = content.leans.kinds.find((k) => k.id === def.lean);
  if (!r || !ldef || r['state'] === 'gone') return undefined;
  const word = leanWord(ldef, r);
  if (r['known'] && r['state'] !== 'open')
    return { def, why: `${word}, which it is known for`, line: r['known'] as number, open: false };
  if (!open || r['state'] !== 'open') return undefined;
  return { def, why: `${word}, which its land offers`, line: r['line'] as number, open: true };
}

/** The offer of a trouble's work: felt `felt` days in this season or the last (state tallies). */
function troubleOffer(ctx: SystemContext, def: WorkKindDef): Offer | undefined {
  const { world, content, state } = ctx;
  const t = content.colony.troubles.kinds.find((k) => k.id === def.trouble);
  const s = seasonNo(world, content);
  const felt = Math.max(
    state[`felt:${def.trouble}:${s}`] ?? 0,
    state[`felt:${def.trouble}:${s - 1}`] ?? 0,
  );
  if (!t || felt < content.works.felt) return undefined;
  const said = world.log.findLast(
    (e) => e.type === 'colony.trouble' && e.data?.['kind'] === def.trouble,
  );
  return { def, why: t.name, line: said?.id ?? 0, open: false };
}

/** Every work the valley could choose now: one a lean, the first in works.json's order (a
 * stone bridge before a standing stone while a wooden bridge stands). */
export function offersOf(ctx: SystemContext, open: boolean): Offer[] {
  const { world, content } = ctx;
  const done = new Set(
    worksOf(world)
      .filter((w) => w['state'] === 'done')
      .map((w) => w['kind']),
  );
  const leans = new Set<string>();
  return content.works.kinds.flatMap((def) => {
    if (done.has(def.id) || leans.has(def.lean ?? '')) return [];
    // The turned river is offered only under its law's setting (The land, Bend it: V-304 q3).
    if (def.law && settingOf(world, content, def.law.law).id !== def.law.to) return [];
    const o =
      def.by === 'aura'
        ? circleOffer(ctx, def)
        : def.lean
          ? leanOffer(world, content, def, open)
          : troubleOffer(ctx, def);
    if (o && def.lean) leans.add(def.lean);
    return o ? [o] : [];
  });
}

/** Whether `p` feels trouble `id` (holds one of its memories). */
function feels(world: WorldState, content: EngineContent, p: EntityRow, id: string): boolean {
  const mems = new Set(content.colony.troubles.kinds.find((t) => t.id === id)?.memories ?? []);
  return memoriesOf(world, p.id).some((m) => mems.has(m['memory'] as string));
}

/** The offer `p` speaks for: the known lean of their trade, the trouble they feel, the open lean
 * of their trade. */
function voiceOf(ctx: SystemContext, p: EntityRow, offers: readonly Offer[]): Offer | undefined {
  const { world, content } = ctx;
  const trade = (o: Offer) =>
    !!o.def.lean && content.leans.kinds.find((k) => k.id === o.def.lean)?.town.by === p['trade'];
  // The stone circle (P7 Slice 7): the taught Gifted speak for it first; those whose people
  // honour magic after the known lean of their trade.
  const circle = offers.find((o) => o.def.by === 'aura');
  const forCircle = !!circle && speaksForCircle(ctx, p);
  if (forCircle && taughtGifted(ctx).some((g) => g.id === p.id)) return circle;
  return (
    offers.find((o) => !o.open && trade(o)) ??
    (forCircle ? circle : undefined) ??
    offers.find((o) => !!o.def.trouble && feels(world, content, p, o.def.trouble)) ??
    offers.find((o) => o.open && trade(o))
  );
}

/** "Ann and Bo spoke for the fish; Cy for grief", or the elder's choosing. */
function voiceWords(
  ctx: SystemContext,
  heard: Map<Offer, EntityRow[]>,
  elderChose: boolean,
): string {
  if (elderChose)
    return ctx.content.works.elder.charAt(0).toUpperCase() + ctx.content.works.elder.slice(1);
  const parts = [...heard].map(
    ([o, ps]) => `${list(ps.map((p) => p['name'] as string))} for ${o.why.split(',')[0]}`,
  );
  return `${parts.join('; ').replace(/ for /, ' spoke for ')}`;
}

/** At a held moot `moot`: the work most voices speak for, the elder breaking a tie; at the latest
 * moot (`latest`) with nobody speaking, the elder's choice. Adds or takes up the row; returns its
 * id, or 0 when nothing was chosen. */
export function chooseWork(
  ctx: SystemContext,
  moot: EntityRow,
  offers: readonly Offer[],
  latest: boolean,
  fed: number,
): number {
  const { world, content } = ctx;
  if (!offers.length) return 0;
  const came = new Set(cameTo(moot));
  const heard = new Map<Offer, EntityRow[]>();
  for (const p of alive(world).filter((q) => came.has(q.id) && grown(world, content, q))) {
    const o = voiceOf(ctx, p, offers);
    if (o) heard.set(o, [...(heard.get(o) ?? []), p]);
  }
  if (!heard.size && !latest) return 0;
  const most = Math.max(0, ...[...heard.values()].map((v) => v.length));
  // The stone circle is raised only if someone speaks for it: the elder never chooses it alone.
  const top = offers.filter(
    (o) => (heard.get(o)?.length ?? 0) === most && (most > 0 || o.def.by !== 'aura'),
  );
  if (!top.length) return 0;
  const elder = elderOf(world);
  const pick = top.find((o) => heard.get(o)?.some((p) => p.id === elder)) ?? top[0]!;
  const voices = (heard.get(pick) ?? []).map((p) => p.id);
  return takeUp(
    ctx,
    pick,
    voices,
    [moot['line'] as number, pick.line, fed],
    voiceWords(ctx, heard, !heard.size),
  );
}

/** Writes the chosen line and the row: a ruin of the kind is taken up again where it stands. */
function takeUp(
  ctx: SystemContext,
  o: Offer,
  voices: number[],
  causes: number[],
  said: string,
): number {
  const { world, content } = ctx;
  const ruin = worksOf(world).find((w) => w['kind'] === o.def.id && w['state'] === 'ruin');
  const name = (ruin?.['name'] as string) ?? `the ${townName(world, content)} ${o.def.title}`;
  const line = ctx.emit('bigwork.chosen', {
    causes: [...new Set(causes.filter((c) => c > 0))],
    actors: voices,
    data: {
      name,
      cause: o.why,
      again: ruin ? ' It will be raised again where its ruin stands, keeping what was laid.' : '',
      voices: said,
    },
  });
  const now = { voices, line, laid: world.tick, built: 0, warned: 0, ended: 0 };
  if (ruin) {
    Object.assign(ruin, now, { state: 'building', why: o.why });
    return ruin.id;
  }
  return addEntity(world, 'bigwork', {
    ...{
      kind: o.def.id,
      name,
      cause: o.def.lean ?? o.def.trouble ?? o.def.id,
      why: o.why,
      state: 'chosen',
    },
    ...{ stage: 0, x: 0, y: 0, w: 0, h: 0, sx: 0, sy: 0, sw: 0, sh: 0, sent: 0, tried: 0 },
    ...{ part: '', last: '', at: 0 },
    ...{ sited: 0, staged: 0, ...now },
    ...{ bed: [], dam: [], gate: [], pond: [] },
  });
}
