// Ledger lines as the page shows them: text, clock, why, and where a notable line's person
// stands as it is sent, and the choice a line is the first result of. A pure read of the world.
import { content } from '../content/index.ts';
import {
  bynameOf,
  giftOf,
  entityOf,
  firstsOf,
  renderEvent,
  rowsVersion,
  tableOf,
  type Choice,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import { endedBy } from './dangerview.ts';
import { orderWords } from './orderwords.ts';
import type { LedgerLine } from './protocol.ts';
import { isDire, type LineSim } from './stops.ts';
import { clockView, placeWords } from './views.ts';

/** Where the person a notable line is about stands as it is sent, in words from the camp; for a
 * shaft or adit plan, where it is to be. */
function whereOf(world: WorldState | undefined, e: SimEvent): Pick<LedgerLine, 'where'> {
  const p = world && e.actors[0] !== undefined ? entityOf(world, 'person', e.actors[0]) : undefined;
  const shaft = e.type === 'mine.shaftPlanned' || e.type === 'mine.aditPlanned';
  if (!world || !(p || shaft)) return {};
  const [x, y, z] = p
    ? [p['x'] as number, p['y'] as number, p['z'] as number]
    : [e.data['x'] as number, e.data['y'] as number, 0];
  return { where: { x, y, z, words: placeWords(world.map, x, y, z) } };
}

/** A line's text with each actor's byname after their name, from the line that named them on
 * (6B Bundle 5): "Bran “Wolfbait” went to the tavern". */
function withBynames(world: WorldState | undefined, e: SimEvent, text: string): string {
  if (!world) return text;
  let out = text;
  for (const id of e.actors) {
    const b = bynameOf(world, id);
    const name = b && (entityOf(world, 'person', id)?.['name'] as string | undefined);
    if (!b || !name || (b['line'] as number) >= e.id) continue;
    out = out.replace(name, `${name} “${b['word'] as string}”`);
  }
  return out;
}

/** Line `e` for the page; a sealed day's stub says only when it was. */
export function lineOf(
  world: WorldState | undefined,
  sim: LineSim,
  e: SimEvent | Stub,
): LedgerLine {
  const clock = clockView(e.tick);
  if (!('causes' in e))
    return {
      id: e.id,
      tick: e.tick,
      type: e.type,
      text: `An older record, from Day ${clock.day} of ${clock.monthName}, year ${clock.year}.`,
      causes: [],
      why: false,
      clock,
      older: true,
    };
  return {
    id: e.id,
    tick: e.tick,
    type: e.type,
    text: orderWords(world, e) ?? withBynames(world, e, renderEvent(e, sim.templates)),
    causes: [...e.causes],
    why: e.causes.some((c) => c !== world?.begunEvent),
    clock,
    ...(e.actors.length > 0 && { actors: [...e.actors] }),
    ...(sim.notable(e) && { notable: true as const, ...whereOf(world, e) }),
    ...(sim.notable(e) && isDire(e.type) && { dire: true as const }),
    ...(sim.notable(e) && endsOf(world, e)),
    ...markOf(world, e),
    ...choseOf(world, e),
  };
}

/** What the end of a danger takes the lead from in the news. */
function endsOf(world: WorldState | undefined, e: SimEvent): Pick<LedgerLine, 'ends'> {
  const ends = world && endedBy(world, e.id, e.type);
  return ends?.length ? { ends } : {};
}

const firsts = new WeakMap<WorldState, { rows: unknown; v: number; by: Map<number, Choice> }>();

/** The first result of its kind from a card's choice names it (8P Slice 3, V-395). */
function choseOf(world: WorldState | undefined, e: SimEvent): Pick<LedgerLine, 'chose'> {
  if (!world) return {};
  const rows = tableOf(world, 'cameFirst');
  let had = firsts.get(world);
  if (!had || had.rows !== rows || had.v !== rowsVersion(rows))
    firsts.set(world, (had = { rows, v: rowsVersion(rows), by: firstsOf(world, content) }));
  const c = had.by.get(e.id);
  if (!c) return {};
  const at = clockView(c.at);
  const date = `${at.day} ${at.monthName}`;
  return { chose: content.cards.came.because.replace('{plate}', c.plate).replace('{date}', date) };
}

/** A spell line's school mark (P7 Slice 5, V-338): the caster's school, read from their gift. */
function markOf(world: WorldState | undefined, e: SimEvent): Pick<LedgerLine, 'mark'> {
  if (!world || !content.gift.sheet.marked.includes(e.type) || e.actors[0] === undefined) return {};
  const school = giftOf(world, e.actors[0])?.['school'] as string | undefined;
  return school ? { mark: school } : {};
}
