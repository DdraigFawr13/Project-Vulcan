// A big work from its site to its end (6U Slice 7, V-288 q3 to q6). Colonists site it by what it
// serves (the lean's work place, the store, the burial ground, the bridge, else the green), with a
// reason line; with no ground they look again `retry` days later. Its stages go up in turn, each
// laid over the last (build `planStage`), each a line. A part laid starts the count again; `warn`
// days with nothing laid, a warning; `abandon` days, it is given up: a ruin, standing falls and
// those who spoke for it take it hard. Finished, it answers its cause by `answer` per cent (state
// keys read by other systems, below), and the valley's standing rises; its tale is the tales
// system's (`bigwork.finished`).
import { list, TICKS_PER_DAY, type EntityRow, type WorkKindDef } from '../core/index.ts';
import {
  burialGround,
  fordsOf,
  greenOf,
  planStage,
  plentiful,
  rectOf,
  siteWork,
  stopWork,
  workRows,
} from '../build/index.ts';
import { addCause } from '../colony/index.ts';
import { personOf } from '../entity/index.ts';
import { storeOf } from '../goods/index.ts';
import { addMemory } from '../needs/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { rectOfWork, stagesOf, workDef, worksOf } from './tables.ts';
import { siteCircle } from './circle.ts';
import { courseHolds, courseOf, siteRiver, stageTiles, turnRiver } from './turn.ts';

/** Where a work is sited from, and the words for it. */
function anchorOf(ctx: SystemContext, def: WorkKindDef): { at: Spot; by: string } {
  const { world, content } = ctx;
  const green = { at: greenOf(world), by: 'the green' };
  if (def.by === 'lean') {
    const r = (world.entities['lean'] ?? []).find((l) => l['kind'] === def.lean);
    const piece = (world.entities['furniture'] ?? []).find((f) => f.id === r?.['piece']);
    const kind = content.leans.kinds.find((k) => k.id === def.lean)?.work.kind ?? '';
    if (!piece) return green;
    return {
      at: { x: piece['x'] as number, y: piece['y'] as number, z: 0 },
      by: `the ${kind.replace(/-/g, ' ')}`,
    };
  }
  if (def.by === 'store') {
    const s = storeOf(world).find((t) => t['z'] === 0);
    return s ? { at: { x: s['x'] as number, y: s['y'] as number, z: 0 }, by: 'the store' } : green;
  }
  if (def.by === 'burial') {
    const b = burialGround(world);
    if (!b) return green;
    const r = rectOf(b);
    return { at: { x: r.x + (r.w >> 1), y: r.y + (r.h >> 1), z: 0 }, by: 'the burial ground' };
  }
  if (def.by === 'bridge') {
    const f = fordsOf(world).find((b) => b['kind'] === 'bridge-wood' && b['state'] === 'built');
    const i = (f?.['tiles'] as number[] | undefined)?.[0];
    const w = world.map.width;
    return i === undefined
      ? green
      : { at: { x: i % w, y: Math.floor(i / w), z: 0 }, by: 'the bridge' };
  }
  return green;
}

/** Lays the work's stage over its footprint: a new stage in its most plentiful material, a ruin
 * taken up again (`again`) in the part it was building. */
export function layStage(ctx: SystemContext, w: EntityRow, line: number, again = false): void {
  const { world, content } = ctx;
  const n = w['stage'] as number;
  const stage = stagesOf(content, w['kind'] as string)[n]!;
  if (!again || !w['part']) w['part'] = plentiful(world, content, stage.parts);
  const where = isRiver(content, w) ? stageTiles(w, n) : rectOfWork(w);
  planStage(ctx, w.id, where, w['part'] as string, line, w['name'] as string);
}

/** Whether `w` is a turned river (sited by its course, turn.ts). */
const isRiver = (content: SystemContext['content'], w: EntityRow): boolean =>
  workDef(content, w['kind'] as string)?.by === 'river';

/** Parts in its first `n` stages (all of them by default): a footprint's `all` a stage, a
 * turned river's bed, dam and sluices. */
function partsInAll(ctx: SystemContext, w: EntityRow, all: number, n?: number): number {
  const k = n ?? stagesOf(ctx.content, w['kind'] as string).length;
  if (!isRiver(ctx.content, w)) return all * k;
  return [0, 1, 2].slice(0, k).reduce((s, j) => s + stageTiles(w, j).length, 0);
}

/** Whole days from tick `from` to the world's now. */
const daysFrom = (ctx: SystemContext, from: number): number =>
  Math.floor(ctx.world.tick / TICKS_PER_DAY) - Math.floor(from / TICKS_PER_DAY);

/** A chosen work looks for ground: sited, its first stage is laid; with none, a line the first
 * time and a look again `retry` days later. */
export function siteChosen(ctx: SystemContext, w: EntityRow): void {
  const { world, content } = ctx;
  const tried = w['tried'] as number;
  if (tried && daysFrom(ctx, tried) < content.works.retry) return;
  const def = workDef(content, w['kind'] as string)!;
  const { at, by } = anchorOf(ctx, def);
  const avoid = w['sw']
    ? { x: w['sx'] as number, y: w['sy'] as number, w: w['sw'] as number, h: w['sh'] as number }
    : undefined;
  const ring = def.by === 'aura' ? siteCircle(ctx, avoid) : undefined;
  const site =
    def.by === 'river'
      ? siteRiver(ctx, w)
      : def.by === 'aura'
        ? wordsFor(world, ring?.site)
        : wordsFor(world, siteWork(world, content, at, content.works.size, avoid));
  if (!site) {
    if (daysFrom(ctx, w['laid'] as number) >= content.works.abandon) return dropWork(ctx, w);
    if (!tried)
      ctx.emit('bigwork.noGround', {
        causes: [w['line'] as number],
        data: { by, name: w['name'] as string, days: content.works.retry },
      });
    w['tried'] = world.tick;
    return;
  }
  const line = ctx.emit('bigwork.sited', {
    causes: [w['line'] as number],
    data: { name: w['name'] as string, dir: site.dir, by: ring?.by ?? by, where: site.where },
  });
  Object.assign(w, { x: site.x, y: site.y, w: site.w, h: site.h, state: 'building', sited: line });
  Object.assign(w, { laid: world.tick, built: 0, warned: 0, tried: world.tick });
  layStage(ctx, w, line);
}

/** A footprint site with the words for its sited line: which way from the green, how far. */
function wordsFor(world: SystemContext['world'], site: ReturnType<typeof siteWork>) {
  if (!site) return undefined;
  const g = greenOf(world);
  const dir = `${site.y + site.h / 2 < g.y ? 'north' : 'south'}${site.x + site.w / 2 < g.x ? 'west' : 'east'}`;
  const trees = site.trees.length ? `, ${site.trees.length} trees to fell first` : '';
  return {
    x: site.x,
    y: site.y,
    w: site.w,
    h: site.h,
    dir,
    where: `${site.far} tiles from it${trees}`,
  };
}

/** A chosen work no ground would take for `abandon` days is let go: nothing was laid, so no
 * ruin and no fall in standing; the next may be chosen `after` days on. */
function dropWork(ctx: SystemContext, w: EntityRow): void {
  const line = ctx.emit('bigwork.dropped', {
    causes: [w['line'] as number],
    data: { name: cap(w['name'] as string), days: ctx.content.works.abandon },
  });
  Object.assign(w, { state: 'dropped', ended: line, at: ctx.world.tick });
  Object.assign(ctx.state, { endedAt: ctx.world.tick, fed: 0 });
}

/** The work's parts of its stage standing, of all its tiles. */
function counted(ctx: SystemContext, w: EntityRow): { built: number; all: number } {
  const part = w['part'] as string;
  const rows = workRows(ctx.world, w.id);
  const now = rows.filter((r) => r['part'] === part);
  return { built: now.filter((r) => r['state'] === 'built').length, all: now.length };
}

/** Daily: a building work counts what stands; a stage done, the next is laid or it is finished;
 * nothing laid `warn` days, a warning; `abandon` days, a ruin. */
export function tendWork(ctx: SystemContext, w: EntityRow): void {
  const { content } = ctx;
  const { built, all } = counted(ctx, w);
  if (built > (w['built'] as number)) Object.assign(w, { built, laid: ctx.world.tick, warned: 0 });
  if (all && built === all) return stageDone(ctx, w, all);
  const idle = daysFrom(ctx, w['laid'] as number);
  if (idle >= content.works.abandon) return ruinWork(ctx, w);
  if (idle >= content.works.warn && !w['warned'])
    w['warned'] = ctx.emit('bigwork.warned', {
      causes: [(w['staged'] as number) || (w['sited'] as number)].filter((l) => l > 0),
      data: { name: w['name'] as string, days: idle, left: content.works.abandon - idle },
    });
}

function stageDone(ctx: SystemContext, w: EntityRow, all: number): void {
  const { content } = ctx;
  const stages = stagesOf(content, w['kind'] as string);
  const n = w['stage'] as number;
  const next = stages[n + 1];
  const line = ctx.emit('bigwork.stage', {
    causes: [(w['staged'] as number) || (w['sited'] as number)].filter((l) => l > 0),
    data: {
      name: cap(w['name'] as string),
      stage: stages[n]!.name,
      parts: all,
      next: next ? ` The ${next.name} goes up next.` : '',
    },
  });
  Object.assign(w, { staged: line, built: 0, laid: ctx.world.tick, warned: 0 });
  // A great flood may have moved the river since the course was sited: the work cannot finish.
  if (!next && isRiver(content, w) && !courseHolds(ctx.world.map, courseOf(w)))
    return ruinWork(ctx, w, 'bigwork.riverGone');
  if (!next) return finishWork(ctx, w, partsInAll(ctx, w, all));
  Object.assign(w, { stage: n + 1, last: w['part'] });
  layStage(ctx, w, line);
}

const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

/** All its stages stand: its answer, standing, and the next may be chosen a year on. */
function finishWork(ctx: SystemContext, w: EntityRow, all: number): void {
  const { content, state } = ctx;
  const def = workDef(content, w['kind'] as string)!;
  const line = ctx.emit('bigwork.finished', {
    causes: [w['staged'] as number, w['line'] as number],
    actors: w['voices'] as number[],
    data: { name: cap(w['name'] as string), all, words: def.words },
  });
  Object.assign(w, { state: 'done', ended: line, at: ctx.world.tick });
  Object.assign(state, { endedAt: ctx.world.tick, fed: 0 });
  if (def.answer.kind === 'river') turnRiver(ctx, w, line);
  addCause(ctx, 'bigWork', content.works.finished, content.works.finished.text, [line]);
  answers(ctx);
}

/** `abandon` days with nothing laid (or, `bigwork.riverGone`, a turned river whose course the
 * river has left): the plans left go, a ruin stands; standing falls and those who spoke for it
 * take it hard. */
function ruinWork(ctx: SystemContext, w: EntityRow, type = 'bigwork.ruined'): void {
  const { world, content, state } = ctx;
  const n = w['stage'] as number;
  const { built, all } = counted(ctx, w);
  const alive = (w['voices'] as number[]).filter((p) => personOf(world, p)?.['status'] === 'alive');
  const names = alive.map((p) => personOf(world, p)!['name'] as string);
  const line = ctx.emit(type, {
    causes: [
      w[type === 'bigwork.ruined' ? 'warned' : 'staged'] as number,
      w['line'] as number,
    ].filter((l) => l > 0),
    actors: alive,
    data: {
      name: cap(w['name'] as string),
      days: content.works.abandon,
      laid: partsInAll(ctx, w, all, n) + built,
      all: partsInAll(ctx, w, all),
      spoke: names.length ? ` ${list(names)}, who spoke for it, take it hard.` : '',
    },
  });
  stopWork(ctx, w.id, n ? (w['last'] as string) : '', line);
  Object.assign(w, { state: 'ruin', ended: line, at: world.tick });
  Object.assign(state, { endedAt: world.tick, fed: 0 });
  addCause(ctx, 'bigWorkRuined', content.works.ruined, content.works.ruined.text, [line]);
  for (const p of alive) addMemory(ctx, p, content.works.memory, line);
}

/** The answers of every finished work, as state keys other systems read: `quick:<job>` (band
 * tools), `more:fish` (lean's lakes), `more:meat` (wild kills), `more:pilgrim` (lean pilgrims),
 * `less:spoil` (keep). Fading fear and grief and the stone bridge are answered where they are. */
export function answers(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  for (const k of Object.keys(state)) if (/^(quick|more|less):/.test(k)) delete state[k];
  const by = content.works.answer;
  for (const w of worksOf(world).filter((x) => x['state'] === 'done')) {
    const a = workDef(content, w['kind'] as string)?.answer;
    if (!a) continue;
    const keys =
      a.kind === 'quick'
        ? a.jobs.map((j) => `quick:${j}`)
        : a.kind === 'spoil'
          ? ['less:spoil']
          : ['fish', 'meat', 'pilgrim'].includes(a.kind)
            ? [`more:${a.kind}`]
            : [];
    for (const k of keys) state[k] = (state[k] ?? 0) + by;
  }
}

/** Daily: inside a finished wall fear, by a finished barrow grief, fades `answer` per cent sooner:
 * each memory of the trouble it answers is cut once (state `fade:<kind>`, the last memory row
 * seen). */
export function fadeMemories(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const memories = world.entities['memory'] ?? [];
  for (const w of worksOf(world).filter((x) => x['state'] === 'done')) {
    const def = workDef(content, w['kind'] as string);
    if (def?.answer.kind !== 'fade') continue;
    const ids = new Set(content.colony.troubles.kinds.find((t) => t.id === def.trouble)?.memories);
    const key = `fade:${def.id}`;
    const seen = state[key] ?? 0;
    for (const m of memories) {
      if (m.id <= seen || !ids.has(m['memory'] as string)) continue;
      const left = (m['until'] as number) - world.tick;
      if (left > 0)
        m['until'] = world.tick + Math.floor((left * (100 - content.works.answer)) / 100);
    }
    state[key] = Math.max(seen, ...memories.map((m) => m.id));
  }
}
