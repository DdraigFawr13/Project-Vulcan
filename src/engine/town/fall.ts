// The fall (6D Slice 7 part B, V-259 q2, q4) and the quiet hall. Daily, a stage whose needs are
// not all met any more (every household housed counts only on the way up) waits a season,
// `town.ruin.fall` days; still unmet, the town falls back a stage, its line opening with the need
// lost and naming every death and leaving since the need was first missed, latest first, and
// everyone living keeps `ruin.fell` once. No feast. Climbing back is a new stage line (stages.ts).
// A hall with no moot of `ruin.least` or more for `ruin.quiet` days goes quiet, and wakes at the
// next such moot.
import { list, TICKS_PER_DAY, type EntityRow, type WorldState } from '../core/index.ts';
import { hallOf } from '../build/index.ts';
import { cameTo, mootsOf } from '../colony/index.ts';
import { alive, entityOf, tableOf } from '../entity/index.ts';
import { addMemories } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { metBy, stageOf, townName } from './stages.ts';

const nameOf = (world: WorldState, id: number, someone: string): string =>
  (entityOf(world, 'person', id)?.['name'] as string | undefined) ?? someone;

/** The deaths and leavings on lines from `from` on, latest first, and their words. */
function lossesSince(
  world: WorldState,
  words: { died: string; left: string; someone: string },
  from: number,
): { lines: number[]; words: string } {
  const died = tableOf(world, 'body')
    .filter((b) => ((b['died'] as number) || 0) >= from)
    .map((b) => ({ line: b['died'] as number, id: b['person'] as number }));
  const left = tableOf(world, 'leaving')
    .filter((r) => (r['line'] as number) >= from)
    .map((r) => ({ line: r['line'] as number, id: r['person'] as number }));
  const said = (rows: { id: number }[], verb: string) =>
    rows.length ? `${list(rows.map((r) => nameOf(world, r.id, words.someone)))} ${verb}` : '';
  const parts = [said(died, words.died), said(left, words.left)].filter(Boolean);
  return {
    lines: [...died, ...left].map((r) => r.line).sort((a, b) => b - a),
    words: parts.length ? ` ${parts.join('; ')}.` : '',
  };
}

/** Daily before the climb: a stage a season short of a need falls back one. */
export function checkFall(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const now = stageOf(world, content);
  // The first line of yesterday's look: a loss that day is the season's first.
  const markFrom = state['dayEv'] ?? 0;
  state['dayEv'] = world.nextEventId;
  const lost = now.needs.filter((n) => n.lost && metBy(world, n) === undefined);
  if (!now.index || !lost.length) {
    state['low'] = 0;
    return;
  }
  if (!state['low']) Object.assign(state, { low: world.tick, lowEv: markFrom });
  if (world.tick - state['low']! < content.town.ruin.fall * TICKS_PER_DAY) return;
  const back = content.town.stages[now.index - 1]!;
  const losses = lossesSince(world, content.town.ruin, state['lowEv'] ?? 0);
  const n = String(alive(world).length);
  const line = ctx.emit('town.fell', {
    causes: [...losses.lines, now.line].filter((l) => l > 0),
    data: {
      lost: lost[0]!.lost!.replace('{n}', n),
      old: now.name,
      stage: back.name,
      valley: townName(world, content),
      who: losses.words,
    },
  });
  // The stage left is no longer reached: its `r<n>` line goes, so the town page shows it ahead.
  Object.assign(state, { stage: now.index - 1, line, low: 0, fell: line, [`r${now.index}`]: 0 });
  addMemories(
    ctx,
    alive(world).map((p) => p.id),
    content.town.ruin.fell,
    line,
  );
}

/** The latest moot held with `least` or more there. */
function lastFull(world: WorldState, least: number): EntityRow | undefined {
  return mootsOf(world)
    .filter((m) => m['kind'] === 'moot' && m['state'] === 'held' && cameTo(m).length >= least)
    .at(-1);
}

/** Daily: a hall with no full moot for `ruin.quiet` days goes quiet; the next one wakes it. */
export function checkHall(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const hall = hallOf(world);
  if (!hall) return;
  const def = content.town.ruin;
  state['hallFrom'] ??= world.tick;
  const m = lastFull(world, def.least);
  const from = Math.max(state['hallFrom']!, (m?.['at'] as number | undefined) ?? 0);
  if (state['quiet'] && m && (m['at'] as number) > (state['quietAt'] ?? 0)) {
    state['quiet'] = 0;
    ctx.emit('town.hallWoke', {
      causes: [m['line'] as number].filter((l) => l > 0),
      data: { came: String(cameTo(m).length) },
    });
    return;
  }
  if (state['quiet'] || world.tick - from < def.quiet * TICKS_PER_DAY) return;
  state['quietAt'] = world.tick;
  state['quiet'] = ctx.emit('town.hallQuiet', {
    causes: [(m?.['line'] as number | undefined) ?? (hall['hall'] as number)].filter((l) => l > 0),
    data: {
      least: String(def.least),
      weeks: String(Math.floor((world.tick - from) / (content.colony.moot.every * TICKS_PER_DAY))),
    },
  });
}
