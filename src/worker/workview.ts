// The great work on screen (6U Slice 8, V-290 q6, q7): its Build sheet row (the Big work stepper,
// its name and state, the three stages with parts laid, what it waits for, the moot's choice and
// why here, Send back once, an Untouched note from the first day nothing is laid) and its place on
// the map (its name over the site and, once finished, its centrepiece). The work under way, else
// the last one ended within a year. A pure read of the bigwork table and its plans (GAME-02).
import { content } from '../content/index.ts';
import {
  dirFrom,
  greenOf,
  itemName,
  recordOf,
  TICKS_PER_DAY,
  workRows,
  type EntityRow,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import type { LedgerLine } from './protocol.ts';
import type { GreatWorkRow, WorkMark } from './protocol-work.ts';
import { wantOf } from './townrows.ts';

type Line = (e: SimEvent | Stub) => LedgerLine;

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The work to show: the one chosen or building, else the last ended within `after` days. */
function shownWork(world: WorldState): EntityRow | undefined {
  const all = world.entities['bigwork'] ?? [];
  const live = all.find((w) => w['state'] === 'chosen' || w['state'] === 'building');
  if (live) return live;
  const last = all.at(-1);
  const since = content.works.after * TICKS_PER_DAY;
  return last && world.tick - (last['at'] as number) < since ? last : undefined;
}

/** Each stage: done, being laid (with parts standing) or to come. */
function stagesOf(world: WorldState, w: EntityRow): GreatWorkRow['stages'] {
  const n = w['stage'] as number;
  const state = w['state'] as string;
  const rows = workRows(world, w.id);
  const all = rows.length;
  const laid = rows.filter((r) => r['state'] === 'built' && r['part'] === w['part']).length;
  return content.works.stages.map((s, i) => {
    if (state === 'done' || i < n) return { name: cap(s.name), state: 'done', laid: all, all };
    if (i === n && (state === 'building' || state === 'ruin'))
      return { name: cap(s.name), state: 'now', laid, all };
    return { name: cap(s.name), state: 'later', laid: 0, all };
  });
}

/** What the stage being laid waits for: its material still to be carried. */
function waitsFor(world: WorldState, w: EntityRow): string {
  const part = content.buildings.parts.find((p) => p.id === w['part']);
  const left = workRows(world, w.id).filter((r) => r['state'] !== 'built');
  if (!part || !left.length) return '';
  const short = left.filter((r) => (r['have'] as number) < part.cost).length;
  const good = itemName(content, part.material);
  return short
    ? `Waits for ${good}: ${short} of the ${left.length} parts still to lay want theirs carried.`
    : `Every part still to lay has its ${good}: it waits for hands to lay them.`;
}

/** Days with nothing laid, while building: the note and its marks. */
function untouched(world: WorldState, w: EntityRow): GreatWorkRow['untouched'] {
  if (w['state'] !== 'building') return undefined;
  const days =
    Math.floor(world.tick / TICKS_PER_DAY) - Math.floor((w['laid'] as number) / TICKS_PER_DAY);
  if (days < 1) return undefined;
  const { warn, abandon } = content.works;
  return {
    days,
    warn,
    abandon,
    text: `Untouched ${days} ${days === 1 ? 'day' : 'days'}: a warning at ${warn}, given up at ${abandon} with what stands left a ruin.`,
  };
}

const STATE = {
  chosen: 'chosen, looking for ground',
  building: '',
  done: 'finished',
  ruin: 'given up, a ruin',
  dropped: 'let go, nothing laid',
} as const;

/** The great work's Build sheet row, none before the first is chosen. */
export function greatWorkRow(world: WorldState, line?: Line): GreatWorkRow | undefined {
  const w = shownWork(world);
  if (!w) return undefined;
  const state = w['state'] as keyof typeof STATE;
  const stages = stagesOf(world, w);
  const now = stages.find((s) => s.state === 'now');
  const sited = (w['w'] as number) > 0;
  const where = sited ? `, ${dirFrom(greenOf(world), rectOf(w))} of the green` : '';
  const doing =
    state === 'building' ? `the ${now?.name.toLowerCase() ?? 'work'} is rising` : STATE[state];
  const said = (id: number) => {
    const e = id && line ? recordOf(world, id) : undefined;
    return e && line ? { text: line(e).text, line: id } : undefined;
  };
  const chose = said(w['line'] as number);
  const here = said(w['sited'] as number);
  const ended = said(w['ended'] as number);
  const nothing = !workRows(world, w.id).some((r) => r['state'] === 'built');
  return {
    id: w.id,
    want: wantOf(world, 'work'),
    name: cap(w['name'] as string),
    state,
    words: `${cap(w['name'] as string)}${where}: ${doing}.`,
    stages,
    ...(state === 'building' && { waits: waitsFor(world, w) }),
    ...(chose && { chose }),
    ...(here && state !== 'dropped' && { here }),
    ...(ended && { ended }),
    ...(sited && { at: centreOf(w) }),
    back: state === 'building' && !(w['stage'] as number) && nothing && !w['sent'],
    sent: !!w['sent'],
    ...(untouched(world, w) && { untouched: untouched(world, w)! }),
  };
}

const rectOf = (w: EntityRow) => ({
  x: w['x'] as number,
  y: w['y'] as number,
  w: w['w'] as number,
  h: w['h'] as number,
});

const centreOf = (w: EntityRow) => ({
  x: (w['x'] as number) + Math.floor((w['w'] as number) / 2),
  y: (w['y'] as number) + Math.floor((w['h'] as number) / 2),
});

/** Every sited work for the map: its name over the site (with the stage while building) and, once
 * finished, its centrepiece (`work.<kind>`). Dropped works never stood. */
/** How much of a stone circle stands, for its drawing (P7 S9, V-364 q1): the stage being laid
 * shows from its first stone, all three once finished, the ring alone in a ruin. */
const circleLaid = (w: EntityRow, n: number): number =>
  w['state'] === 'done' ? n : w['state'] === 'ruin' ? 1 : (w['stage'] as number) + 1;

export function workMarks(world: WorldState): WorkMark[] {
  return (world.entities['bigwork'] ?? []).flatMap((w) => {
    if (!(w['w'] as number) || w['state'] === 'dropped' || w['state'] === 'chosen') return [];
    const name = w['name'] as string;
    // A kind with its own stages (the circle's ring, standing stones, lintels) names them.
    const stages =
      content.works.kinds.find((k) => k.id === w['kind'])?.stages ?? content.works.stages;
    const n = stages.length;
    const stage = stages[w['stage'] as number]?.name ?? '';
    const label =
      w['state'] === 'building'
        ? `${name} · ${stage}, ${(w['stage'] as number) + 1} of ${n}`
        : w['state'] === 'ruin'
          ? `${name}, a ruin`
          : name;
    return [
      {
        ...rectOf(w),
        label,
        ...(w['state'] === 'done' && { art: `work.${w['kind'] as string}` }),
        ...(w['kind'] === 'circle' && { circle: circleLaid(w, n) }),
      },
    ];
  });
}
