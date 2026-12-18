// One valley for the sameness check (6U Slice 1): `node tools/same-run.mjs <valley> <years> <out>`.
// Reads state and ledger lines only; `tools/same.mjs` runs four of these side by side and sums them
// with `tools/same-stats.mjs`. Writes its JSON after every year, so a long run can be read early.
import { writeFileSync } from 'node:fs';
import { engine } from './engine.mjs';

const { createSim, createWorld, step, content, grown, hoursOf, clockAt } = engine;
const [valley = 'anvil/1', yearsArg = '2', out = 'tmp/same/anvil-1.json'] = process.argv.slice(2);
const years = Number(yearsArg);
const EVERY = 10;
const DAY = 1440;

/** Story moments and the ledger kinds behind them. A kind the content does not have is counted
 * as null, shown "-". */
const MOMENT_KINDS = {
  wed: ['family.wed'],
  calling: ['calling.taken'],
  ambition: ['self.ambition'],
  met: ['self.fulfilled'],
  faction: ['colony.faction'],
  dark: ['dark.opened'],
  turning: ['turning.point'],
};
const known = new Set(content.events.map((e) => e.id));

const sim = createSim(content);
const w = createWorld(sim, valley);
const start = w.tick;
const moments = Object.fromEntries(
  Object.entries(MOMENT_KINDS).map(([k, ids]) => [k, ids.some((i) => known.has(i)) ? 0 : null]),
);
const momentOf = new Map(
  Object.entries(MOMENT_KINDS).flatMap(([k, ids]) => ids.map((i) => [i, k])),
);
const first = {};
const counts = {}; // every ledger kind and how often it was written (6E balance)
const factions = new Map(); // faction line id -> { name, members, cause, state }
const time = { work: 0, pastime: 0, nothing: 0, other: 0 };
const alive = [];
const works = []; // the big work's lines: [day, chosen | stage | finished | ruined | dropped, name]
const WORK_LINES = new Set([
  'bigwork.chosen',
  'bigwork.stage',
  'bigwork.finished',
  'bigwork.ruined',
  'bigwork.dropped',
]);

/** Where one grown-up's minute in their own work hours goes. */
function timeKind(p) {
  if (p.doing === 'work') return 'work';
  if (p.doing === 'pastime') return 'pastime';
  if (!p.doing || p.doing === 'idle') return 'nothing';
  return 'other';
}

function readLines(lines) {
  const day = Math.floor((w.tick - start) / DAY);
  for (const line of lines) {
    first[line.type] ??= day;
    counts[line.type] = (counts[line.type] ?? 0) + 1;
    const m = momentOf.get(line.type);
    if (m && moments[m] !== null) moments[m] += 1;
    if (WORK_LINES.has(line.type)) works.push([day, line.type.slice(8), line.data.name ?? '']);
    if (line.type === 'colony.faction')
      factions.set(line.id, { name: line.data.faction, members: line.actors.length, cause: '?' });
    if (line.type === 'colony.petition') {
      const f = [...factions.values()].find((x) => x.name === line.data.faction && x.cause === '?');
      if (f) f.cause = `${line.data.law}: ${line.data.setting}`;
    }
  }
}

function sample() {
  const hour = clockAt(w.tick, content.calendar).hour;
  for (const p of w.entities.person) {
    if (p.status !== 'alive' || !grown(w, content, p)) continue;
    const h = hoursOf(w, content, p.id);
    if (hour >= h.workFrom && hour < h.workTo) time[timeKind(p)] += 1;
  }
}

/** Ambitions set, met, failed (given up, lost, or the holder died or left first) and still open,
 * with the failures by how (6U Slice 5). */
function ambitions() {
  const rows = w.entities.ambition ?? [];
  const living = new Set(w.entities.person.filter((p) => p.status === 'alive').map((p) => p.id));
  const met = rows.filter((a) => a.done).length;
  const fails = rows.filter((a) => !a.done && (a.ended || !living.has(a.person)));
  const how = {};
  for (const a of fails) how[a.failed || 'died'] = (how[a.failed || 'died'] ?? 0) + 1;
  const kinds = {};
  for (const a of rows) {
    const k = (kinds[a.ambition] ??= { set: 0, met: 0, failed: 0 });
    k.set += 1;
    if (a.done) k.met += 1;
    else if (fails.includes(a)) k.failed += 1;
  }
  const failed = fails.length;
  return { set: rows.length, met, failed, open: rows.length - met - failed, how, kinds };
}

/** Leans the valley holds: none exist before Slice 3, which adds the `lean` table. */
const leans = () => (w.entities.lean ? w.entities.lean.map((l) => l.kind ?? l.lean) : null);

/** Dark paths (person and town) as their rows stand, for the 6E balance check. */
const darkRows = () => ({
  paths: (w.entities.path ?? []).map((r) => ({
    path: r.path,
    how: r.how,
    stage: r.stage,
    known: !!r.known,
    end: r.end || '',
  })),
  town: (w.entities.townPath ?? []).map((r) => ({
    path: r.path,
    day: Math.floor((r.at - start) / DAY),
    ended: !!r.ended,
  })),
});

const GIFTED = new Set(['gifted', 'strong', 'exceptional', 'legendary']);
const byId = (id) => w.entities.person.find((p) => p.id === id);

/** The valley's Gifted and their stations as they stand (P7 balance): tier, school, born here or
 * came, taught, spells, casts, the path they walk; works and magic tables by row count. */
const magicRows = () => ({
  gifted: (w.entities.gift ?? [])
    .filter((g) => GIFTED.has(g.tier))
    .map((g) => {
      const p = byId(g.person);
      return {
        tier: g.tier,
        school: g.school,
        why: g.why || '',
        came: !!p?.stranger || (p?.born ?? 0) < year0,
        alive: p?.status === 'alive',
        child: !!p && !grown(w, content, p),
        taught: !!g.taught,
        spells: g.spells ? String(g.spells).split('|').length : 0,
        casts: g.casts ?? 0,
        path: (w.entities.path ?? []).find((r) => r.person === g.person)?.path ?? '',
      };
    }),
  tables: Object.fromEntries(
    ['giftbond', 'relic', 'blessing', 'skycall', 'raised', 'taken', 'feynight', 'foundWell', 'ward']
      .filter((t) => w.entities[t])
      .map((t) => [t, w.entities[t].length]),
  ),
});

function save(yearsDone) {
  const standing = new Map((w.entities.faction ?? []).map((f) => [f.line, f.state ?? 'open']));
  const fs = [...factions.entries()].map(([id, f]) => ({
    ...f,
    state: standing.get(id) ?? 'broke up',
  }));
  const run = { valley, years: yearsDone, alive, first, moments, ambitions: ambitions() };
  run.callings = (w.entities.calling ?? []).map((c) => ({ calling: c.calling, ended: c.ended }));
  run.dark = darkRows();
  run.counts = counts;
  run.magic = magicRows();
  writeFileSync(
    out,
    JSON.stringify({ ...run, factions: fs, leans: leans(), time, works }, null, 1),
  );
}

const t0 = Date.now();
// Whole calendar years from the start, as `tools/timeuse.mjs` counts them.
const yearOf = (tick) => clockAt(tick, content.calendar).year;
const year0 = yearOf(w.tick);
for (let y = 0; y < years; y += 1) {
  while (yearOf(w.tick) <= year0 + y) {
    readLines(step(w, sim, EVERY));
    sample();
  }
  alive.push(w.entities.person.filter((p) => p.status === 'alive').length);
  save(y + 1);
  console.log(
    `${valley} y${y + 1} alive ${alive.at(-1)} (${Math.round((Date.now() - t0) / 1000)} s)`,
  );
}
