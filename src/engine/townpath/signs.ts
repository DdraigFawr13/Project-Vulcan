// The signs a town path is read from (6E Slice 6, V-321 q1): each day the town path system reads
// the new ledger lines once and keeps the ones its tests count in table `townSign`, for
// townpaths.json `keep` days (the lines themselves are sealed after a week): takings, blows,
// strangers come, staying and gone, troubles (with the law step each asked), factions (softer or
// not) and feud turning points; part 2 adds prophecies come true, accusations, camps found,
// killings and sentences.
import {
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type SimEvent,
  type WorldState,
} from '../core/index.ts';
import { askOf } from '../colony/index.ts';
import { addEntity, removeEntity, tableOf, type Schemas } from '../entity/index.ts';
import { linesAfter } from '../log/index.ts';

export const TOWNPATH_TABLES: Schemas = {
  /** A counted line: its kind, tick and line, how many it touched (`n`), the first two actors
   * (`a`, `b`) and what it was about (`what`: a trouble's `kind:law:step`, a faction's law, a
   * prophecy's; `name`: the faction's, the prophet's, the accused's). */
  townSign: {
    kind: 'text',
    at: 'int',
    line: 'event',
    n: 'int',
    a: 'int',
    b: 'int',
    what: 'text',
    name: 'text',
    /** Part 2: who saw a prophecy come true, who agreed to an accusation. */
    ids: 'ints',
  },
  /** Each town path: its id, the line that began it and its tick, the line that ended it, and
   * why it began and the share behind it in words (6E Slice 8, for the town page). */
  townPath: { path: 'text', line: 'event', at: 'int', ended: 'event', why: 'text', share: 'text' },
};

type Sign = {
  kind: string;
  n?: number;
  what?: string;
  name?: string;
  a?: number;
  ids?: readonly number[];
};

/** What the trouble on line `e` asked, as `kind:law:step` (`kind` alone when it asked nothing). */
function troubleWhat(world: WorldState, content: EngineContent, e: SimEvent): string {
  const kind = String(e.data['kind']);
  const t = content.colony.troubles.kinds.find((k) => k.id === kind);
  const ask = t && askOf(world, content, t);
  return ask ? `${kind}:${ask.def.id}:${ask.asks}` : kind;
}

/** A faction formed on line `e`: its law, and `n` 1 when it asks the law back towards its start. */
function factionSign(world: WorldState, content: EngineContent, e: SimEvent): Sign | undefined {
  const f = tableOf(world, 'faction').find((r) => r['line'] === e.id);
  const def = f && content.laws.laws.find((l) => l.id === f['law']);
  if (!f || !def) return undefined;
  const idx = (id: unknown) => def.settings.findIndex((s) => s.id === id);
  const start = idx(def.start);
  const softer = Math.abs(idx(f['asks']) - start) < Math.abs(idx(f['setting']) - start);
  return { kind: 'faction', n: softer ? 1 : 0, what: def.id, name: f['name'] as string };
}

/** Part 2's signs (6E Slice 6 part 2): a prophecy come true, an accusation at the moot (`n` 1 when
 * agreed), an outlaws' camp found, a killing (`a` the killer) and a sentence (`a` the one punished). */
function worldSign(content: EngineContent, e: SimEvent): Sign | undefined {
  const [first = 0, second = 0] = e.actors ?? [];
  const words = { name: String(e.data['name'] ?? ''), what: String(e.data['what'] ?? '') };
  if (e.type === 'dark.foretold') return { kind: 'foretold', ...words, ids: e.actors!.slice(1) };
  if (e.type === 'dark.accused') {
    const yes =
      Number(e.data['n']) * 100 >= content.callings.dark.accuse.share * Number(e.data['of']);
    return { kind: 'accused', n: yes ? 1 : 0, ...words, ids: e.actors!.slice(2) };
  }
  if (e.type === 'outlaw.found') return { kind: 'camp' };
  if (e.type === 'dark.killed') return { kind: 'killed', a: first };
  if (e.type === 'dark.blood') return { kind: 'killed', a: second };
  if (e.type === 'defy.punished') return { kind: 'punished', a: first };
  return undefined;
}

function signOf(world: WorldState, content: EngineContent, e: SimEvent): Sign | undefined {
  const tp = content.townpaths;
  const many = e.actors?.length ?? 0;
  if (tp.takes.includes(e.type)) return { kind: 'take' };
  if (content.colony.turning.blows.includes(e.type)) return { kind: 'brawl' };
  if (tp.gone.includes(e.type)) return { kind: 'gone', n: many };
  if (tp.dead.includes(e.type)) return { kind: 'dead', n: many };
  if (e.type === 'people.strangerCame') return { kind: 'came', n: many };
  if (e.type === 'people.strangerStays') return { kind: 'stayed', n: many };
  if (e.type === 'colony.trouble') return { kind: 'trouble', what: troubleWhat(world, content, e) };
  if (e.type === 'colony.faction') return factionSign(world, content, e);
  // The feud is whichever turning point kind marks houses at feud (content, not an id here).
  const t = content.colony.turning.kinds.find((k) => k.id === e.data['kind']);
  if (e.type === 'turning.point' && t?.mark === 'feud') return { kind: 'feud' };
  return worldSign(content, e);
}

/** Reads the lines since the last look (state `seen`) and drops signs older than `keep` days.
 * State `goneAll`, `stayedAll`, `deadAll`: everyone ever gone, stayed and dead; `goneLine`, `stayedLine`: the last. */
export function readSigns(
  world: WorldState,
  content: EngineContent,
  state: Record<string, number>,
): void {
  const fresh = linesAfter(world.log, state['seen'] ?? 0);
  for (const e of fresh) {
    const s = signOf(world, content, e);
    if (!s) continue;
    const [a = 0, b = 0] = e.actors ?? [];
    const row = { n: 1, what: '', name: '', a, b, ids: [] as readonly number[], ...s };
    addEntity(world, 'townSign', { ...row, at: e.tick, line: e.id });
    if (s.kind === 'gone' || s.kind === 'stayed' || s.kind === 'dead') {
      state[`${s.kind}All`] = (state[`${s.kind}All`] ?? 0) + (s.n ?? 0);
      state[`${s.kind}Line`] = e.id;
    }
  }
  if (fresh.length) state['seen'] = fresh.at(-1)!.id;
  const old = world.tick - content.townpaths.keep * TICKS_PER_DAY;
  for (const r of tableOf(world, 'townSign').filter((x) => (x['at'] as number) < old))
    removeEntity(world, 'townSign', r.id);
}

/** The signs of `kind` since tick `from`, oldest first. */
export const signsSince = (world: WorldState, kind: string, from: number): EntityRow[] =>
  tableOf(world, 'townSign').filter((r) => r['kind'] === kind && (r['at'] as number) >= from);

/** How many the signs of `kind` since `from` touched. */
export const countSince = (world: WorldState, kind: string, from: number): number =>
  signsSince(world, kind, from).reduce((n, r) => n + (r['n'] as number), 0);
