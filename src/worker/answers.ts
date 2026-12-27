// The page's questions that only read the world, between ticks: save, export, inspect, item,
// animal, reeve, why, trips, life, legends and tale. Each is one row here; none steps the world, writes a line or draws from an RNG
// stream. With no world (stopped) the worker leaves them unanswered.
import { content, contentHash } from '../content/index.ts';
import {
  alive,
  recordOf,
  toNdjson,
  townName,
  whyOf,
  type Cause,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import { lifeView } from './followview.ts';
import { itemView } from './items.ts';
import type { FromWorker, LedgerLine, ToWorker } from './protocol.ts';
import { saveOf } from './save.ts';
import { clockView, tileView } from './views.ts';
import { tripsView } from './trips.ts';
import { reevePage } from './reeveview.ts';
import { raidPage } from './raidview.ts';
import { dangerPage } from './dangerpage.ts';
import { legendsView } from './legendsview.ts';
import { talePage } from './talepage.ts';
import { animalPage } from './wild.ts';

type Read = Extract<
  ToWorker,
  {
    type:
      | 'save'
      | 'export'
      | 'inspect'
      | 'item'
      | 'animal'
      | 'reeve'
      | 'raid'
      | 'danger'
      | 'why'
      | 'trips'
      | 'life'
      | 'legends'
      | 'tale';
  }
>;
type LineOf = (e: SimEvent | Stub) => LedgerLine;
type Answers = {
  [K in Read['type']]: (
    world: WorldState,
    m: Extract<Read, { type: K }>,
    line: LineOf,
  ) => FromWorker;
};

/** The causes behind line `id`. One archived without its causes, or with none, is shown itself, so
 * a tap on "why?" always answers (8U Slice 5: a tie or a memory may be years old). */
function causesOf(world: WorldState, id: number): Pick<Cause, 'event' | 'depth'>[] {
  const causes = whyOf(world, id);
  const event = causes.length ? undefined : recordOf(world, id);
  return event ? [{ event, depth: 1 }] : causes;
}

export const ANSWERS: Answers = {
  save: (world, m) => ({
    type: 'saved',
    auto: m.auto,
    ...(m.standby && { standby: true }),
    save: saveOf(world, contentHash),
    clock: clockView(world.tick),
    place: townName(world, content),
    people: alive(world).length,
  }),
  export: (world, m) => ({
    type: 'exported',
    kind: m.kind,
    name: `${world.seed.replace(/[^\w-]+/g, '-')}-tick-${world.tick}.ndjson`,
    segments: world.segments.map((s) => s.key),
    text: toNdjson(world.log),
  }),
  inspect: (world, m, line) => ({
    type: 'inspected',
    tile: tileView(world, m.x, m.y, m.z ?? 0, line),
    ...(m.again && { again: true }),
  }),
  item: (world, m, line) => ({ type: 'item', item: itemView(world, m.id, line) }),
  animal: (world, m, line) => ({ type: 'animalPage', page: animalPage(world, m.id, line) }),
  reeve: (world, _m, line) => ({ type: 'reevePage', page: reevePage(world, line) }),
  raid: (world, m, line) => ({ type: 'raidPage', page: raidPage(world, m.id, line) }),
  danger: (world, m, line) => ({
    type: 'dangerPage',
    page: dangerPage(world, m.id, line),
    ...(m.again && { again: m.id }),
  }),
  trips: (world, _m, line) => ({ type: 'trips', trips: tripsView(world, line) }),
  life: (world, m) => ({ type: 'lifePage', person: m.person, life: lifeView(world, m.person) }),
  legends: (world, _m, line) => ({ type: 'legends', legends: legendsView(world, line) }),
  tale: (world, m, line) => ({ type: 'talePage', page: talePage(world, m.id, line) }),
  why: (world, m, line) => ({
    type: 'causes',
    id: m.id,
    lines: causesOf(world, m.id).map(({ event, depth }) => ({ ...line(event), depth })),
  }),
};

/** Whether `m` is one of the read-only questions. */
export const isRead = (m: ToWorker): m is Read => Object.hasOwn(ANSWERS, m.type);
