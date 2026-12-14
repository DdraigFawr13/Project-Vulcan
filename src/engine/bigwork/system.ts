// The big work system (6U Slice 7, V-288): hourly. Each new held moot may choose a work
// (choose.ts); a chosen work looks for ground and a building one is tended once a day
// (progress.ts). Daily it counts fed winters (colony's `fedWinter` standing causes, read as data)
// and each trouble's days over V-159's bar (colony state `trouble:<id>`) by season. State: `moot`
// (the last moot row looked at), `fed` (fed winters since the last work ended) and `fedLine`,
// `endedAt` (the tick the last work ended), `felt:<trouble>:<season>`, `day`, the answers'
// keys (progress.ts `answers`) and `fade:<kind>`.
import { TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { stopWork, workRows } from '../build/index.ts';
import { mootsOf } from '../colony/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { chooseWork, offersOf, seasonNo } from './choose.ts';
import { answers, fadeMemories, layStage, siteChosen, tendWork } from './progress.ts';
import { BIGWORK_TABLES, liveWork, workDef, worksOf } from './tables.ts';
import { courseHolds, courseOf } from './turn.ts';

/** Daily: fed winters since the last work ended (colony's `fedWinter` causes). */
function fedTally(ctx: SystemContext): void {
  const { world, state } = ctx;
  for (const c of world.entities['cause'] ?? [])
    if (c['cause'] === 'fedWinter' && (c['line'] as number) > (state['fedLine'] ?? 0)) {
      state['fedLine'] = c['line'] as number;
      state['fed'] = (state['fed'] ?? 0) + 1;
    }
}

/** Daily: each trouble's days over the bar this season; seasons before the last go. */
function feltTally(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const s = seasonNo(world, content);
  const colony = world.systems['colony'] ?? {};
  for (const t of content.works.kinds.map((d) => d.trouble)) {
    if (t && (colony[`trouble:${t}`] ?? 0) > 0)
      state[`felt:${t}:${s}`] = (state[`felt:${t}:${s}`] ?? 0) + 1;
  }
  for (const k of Object.keys(state)) {
    const m = /^felt:.+:(\d+)$/.exec(k);
    if (m && Number(m[1]) < s - 1) delete state[k];
  }
}

/** A newly held moot: with no work under way, a year after the last ended and a fed winter
 * since, it may choose one; the open leans are offered from the first fed winter, so the land
 * picks the first work (V-318 q3), and at the second the elder chooses if nobody speaks. */
function atMoot(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const held = mootsOf(world).filter((m) => m['kind'] === 'moot' && m['state'] === 'held');
  const moot = held.at(-1);
  if (!moot || moot.id <= (state['moot'] ?? 0)) return;
  state['moot'] = moot.id;
  const fed = state['fed'] ?? 0;
  const ended = state['endedAt'] ?? 0;
  if (liveWork(world) || !fed) return;
  if (ended && world.tick - ended < content.works.after * TICKS_PER_DAY) return;
  const latest = fed >= 2;
  const offers = offersOf(ctx, true);
  if (!offers.length) return;
  const id = chooseWork(ctx, moot, offers, latest, state['fedLine'] ?? 0);
  const w = worksOf(world).find((r) => r.id === id);
  if (w?.['state'] === 'building') takeUp(ctx, w);
}

/** A ruin chosen again is raised where it stands; a turned river's whose course the river has
 * left is sited afresh, from its first stage. */
function takeUp(ctx: SystemContext, w: EntityRow): void {
  const { world, content } = ctx;
  if (workDef(content, w['kind'] as string)?.by === 'river' && !courseHolds(world.map, courseOf(w)))
    return void Object.assign(w, { state: 'chosen', stage: 0, tried: 0, laid: world.tick });
  layStage(ctx, w, w['line'] as number, true);
}

/** `sendBackWork {work}`: a sited work with nothing laid, once: its plans go and another site is
 * chosen, never the one sent back. The send-back cites the chosen line, which the row keeps. */
const isBuilt = (r: EntityRow): boolean => r['state'] === 'built';

function sendBack(ctx: SystemContext, data: Readonly<Record<string, unknown>>, cause: number) {
  const w = worksOf(ctx.world).find((r) => r.id === data['work']);
  const why = !w
    ? 'there is no such work'
    : w['state'] !== 'building' || w['stage'] || workRows(ctx.world, w.id).some(isBuilt)
      ? 'its building has begun'
      : w['sent']
        ? 'it was sent back once already'
        : workDef(ctx.content, w['kind'] as string)?.by === 'river'
          ? 'the river can be turned only one way'
          : '';
  if (why || !w) {
    ctx.emit('command.refused', { causes: [cause], data: { kind: 'sendBackWork', reason: why } });
    return;
  }
  const line = ctx.emit('bigwork.sentBack', {
    causes: [cause, w['line'] as number],
    data: { name: w['name'] as string },
  });
  stopWork(ctx, w.id, '', line);
  Object.assign(w, { sx: w['x'], sy: w['y'], sw: w['w'], sh: w['h'], sent: 1 });
  Object.assign(w, { x: 0, y: 0, w: 0, h: 0, state: 'chosen', tried: 0, laid: ctx.world.tick });
}

function run(ctx: SystemContext): void {
  const { world, state } = ctx;
  const day = Math.floor(world.tick / TICKS_PER_DAY) + 1;
  const newDay = state['day'] !== day;
  if (newDay) {
    state['day'] = day;
    fedTally(ctx);
    feltTally(ctx);
  }
  atMoot(ctx);
  const w: EntityRow | undefined = liveWork(world);
  if (w?.['state'] === 'chosen') siteChosen(ctx, w);
  if (!newDay) return;
  if (w?.['state'] === 'building') tendWork(ctx, w);
  answers(ctx);
  fadeMemories(ctx);
}

export const bigworkSystem: System = {
  id: 'bigwork',
  every: 'hour',
  emits: [
    'bigwork.chosen',
    'bigwork.sited',
    'bigwork.noGround',
    'bigwork.dropped',
    'bigwork.sentBack',
    'bigwork.stage',
    'bigwork.warned',
    'bigwork.ruined',
    'bigwork.riverGone',
    'bigwork.finished',
    'colony.standing',
    'command.refused',
  ],
  tables: BIGWORK_TABLES,
  refs: ['fedLine', 'turned'],
  run,
  commands: { sendBackWork: (ctx, command, cause) => sendBack(ctx, command.data, cause) },
};
