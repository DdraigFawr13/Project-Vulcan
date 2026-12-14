// The sameness check's sums (6U Slice 1, V-266, V-267 q9): pure functions over the per-valley JSON
// that `tools/same-run.mjs` writes, so the table can be tested without running a valley.

/** Phase 6U done-whens (spec form q9), printed under the table. */
export const TARGETS = {
  orderMax: 0.6,
  leansMin: 3,
  failShare: [23, 43],
  nothingMax: 15,
  turningPerYear: 1,
};

/** Ranks of `values` (0 for the smallest; ties keep their order). */
export function ranks(values) {
  const order = values.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const out = new Array(values.length);
  order.forEach(([, i], k) => {
    out[i] = k;
  });
  return out;
}

/** Spearman rank match of two valleys' first-seen days (kind -> day) over the kinds both saw before
 * `before`: 1 is the same order, 0 none, -1 reversed. `n` is how many kinds were compared. */
export function orderMatch(a, b, before) {
  const kinds = Object.keys(a)
    .filter((k) => k in b && a[k] < before && b[k] < before)
    .sort();
  const n = kinds.length;
  if (n < 2) return { r: null, n };
  const ra = ranks(kinds.map((k) => a[k]));
  const rb = ranks(kinds.map((k) => b[k]));
  const d2 = ra.reduce((s, r, i) => s + (r - rb[i]) ** 2, 0);
  return { r: 1 - (6 * d2) / (n * (n * n - 1)), n };
}

/** Only the kinds in `story` (all when none is given). */
const storyOf = (first, story) =>
  story ? Object.fromEntries(Object.entries(first).filter(([k]) => story.has(k))) : first;

/** Every pair of valleys with its order match over the story kinds (`story`, the lines a recap
 * would tell; 6U balance round q2), and over every kind (`all`). */
export function pairs(runs, before, story) {
  const out = [];
  for (let i = 0; i < runs.length; i += 1)
    for (let j = i + 1; j < runs.length; j += 1) {
      const [a, b] = [runs[i].first, runs[j].first];
      const all = orderMatch(a, b, before);
      out.push({
        a: runs[i].valley,
        b: runs[j].valley,
        ...orderMatch(storyOf(a, story), storyOf(b, story), before),
        all: all.r,
      });
    }
  return out;
}

/** Whole per cent of `part` in `whole` (null when nothing to divide). */
export const pct = (part, whole) => (whole > 0 ? Math.round((100 * part) / whole) : null);

/** One valley's row: story moments a year, ambitions, factions, leans and time use. */
export function rowOf(run) {
  const years = Math.max(1, run.years);
  const perYear = {};
  for (const [kind, n] of Object.entries(run.moments))
    perYear[kind] = n === null ? null : Math.round((10 * n) / years) / 10;
  const a = run.ambitions;
  // An ambition cut short by its holder's death is told apart (6U balance round q1): the share
  // failed is of those that ended in life.
  const died = a.how?.died ?? 0;
  const inLife = a.failed - died;
  const t = run.time;
  const all = t.work + t.pastime + t.nothing + t.other;
  return {
    valley: run.valley,
    alive: run.alive.at(-1) ?? 0,
    perYear,
    ambitions: { ...a, died, inLife, failShare: pct(inLife, a.met + inLife) },
    factions: run.factions,
    leans: run.leans,
    time: {
      work: pct(t.work, all),
      pastime: pct(t.pastime, all),
      nothing: pct(t.nothing, all),
      other: pct(t.other, all),
    },
  };
}

const fix = (r) => (r === null ? '-' : r.toFixed(2));
const show = (v, unit = '') => (v === null || v === undefined ? '-' : `${v}${unit}`);

/** The done-whens, each with this run's number and whether it is met (null: not measurable yet). */
export function verdicts(rows, matches) {
  const top = matches.reduce((m, p) => (p.r === null ? m : Math.max(m, p.r)), -1);
  const leanKinds = new Set(rows.flatMap((r) => r.leans ?? []));
  const met = rows.reduce((s, r) => s + r.ambitions.met, 0);
  const failed = rows.reduce((s, r) => s + r.ambitions.inLife, 0);
  const share = pct(failed, met + failed);
  const nothing = Math.max(...rows.map((r) => r.time.nothing ?? 0));
  const turning = rows.map((r) => r.perYear.turning);
  const [lo, hi] = TARGETS.failShare;
  return [
    [
      'story order match, highest pair',
      top.toFixed(2),
      `<= ${TARGETS.orderMax}`,
      top <= TARGETS.orderMax,
    ],
    [
      'leans across the valleys',
      String(leanKinds.size),
      `>= ${TARGETS.leansMin}`,
      rows.every((r) => r.leans === null) ? null : leanKinds.size >= TARGETS.leansMin,
    ],
    [
      'ambitions failed in life',
      show(share, '%'),
      `${lo}-${hi}%`,
      share === null ? null : share >= lo && share <= hi,
    ],
    [
      'nothing to do, worst valley',
      `${nothing}%`,
      `< ${TARGETS.nothingMax}%`,
      nothing < TARGETS.nothingMax,
    ],
    [
      'turning points a year, fewest',
      show(turning.includes(null) ? null : Math.min(...turning)),
      `>= ${TARGETS.turningPerYear}`,
      turning.includes(null) ? null : Math.min(...turning) >= TARGETS.turningPerYear,
    ],
  ];
}

/** The big work's lines by day (6U balance; runs from before the balance slice have none). */
function worksOf(runs) {
  const out = ['', '## Big works (day: what)', ''];
  for (const r of runs) {
    const w = (r.works ?? []).map(
      ([day, what, name]) => `${day}: ${what}${name ? ` ${name}` : ''}`,
    );
    out.push(`- ${r.valley}: ${r.works ? w.join('; ') || 'none' : '-'}`);
  }
  return out;
}

const MOMENTS = ['wed', 'calling', 'ambition', 'met', 'faction', 'dark', 'turning'];

/** The whole report as Markdown: pairs, one row per valley, factions with their cause, the done-whens.
 * `story`: the kinds whose first-time order is held to the target (all when not given). */
export function tableOf(runs, before, story) {
  const rows = runs.map(rowOf);
  const matches = pairs(runs, before, story);
  const out = [
    `# Sameness check: ${runs.map((r) => r.valley).join(', ')}, ${runs[0]?.years ?? 0} years`,
    '',
  ];
  out.push(`## First-time order match (kinds first seen before day ${before})`, '');
  out.push('| Pair | Story match | Story kinds | All kinds |', '| --- | --- | --- | --- |');
  for (const p of matches) out.push(`| ${p.a} ~ ${p.b} | ${fix(p.r)} | ${p.n} | ${fix(p.all)} |`);
  out.push('', '## Story moments a year', '');
  out.push(
    `| Valley | Alive | ${MOMENTS.join(' | ')} |`,
    `| --- | --- | ${MOMENTS.map(() => '---').join(' | ')} |`,
  );
  for (const r of rows)
    out.push(
      `| ${r.valley} | ${r.alive} | ${MOMENTS.map((m) => show(r.perYear[m])).join(' | ')} |`,
    );
  out.push('', '## Ambitions, leans and time in work hours (grown-ups)', '');
  out.push(
    '| Valley | Set | Met | Failed | Died wanting | Open | Failed in life | Leans | Work | Pastime | Nothing | Other |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  );
  for (const r of rows) {
    const a = r.ambitions;
    const t = r.time;
    const leans = r.leans === null ? '-' : r.leans.join(', ') || 'none';
    out.push(
      `| ${r.valley} | ${a.set} | ${a.met} | ${a.failed} | ${a.died} | ${a.open} | ${show(a.failShare, '%')} | ${leans} | ${show(t.work, '%')} | ${show(t.pastime, '%')} | ${show(t.nothing, '%')} | ${show(t.other, '%')} |`,
    );
  }
  out.push('', '## Factions and their cause', '');
  for (const r of rows) {
    const f = r.factions.map((x) => `${x.name} (${x.members}, ${x.cause}, ${x.state})`);
    out.push(`- ${r.valley}: ${f.join('; ') || 'none'}`);
  }
  out.push(...worksOf(runs));
  out.push(
    '',
    '## Done-whens (spec form q9)',
    '',
    '| Check | Now | Target | Met |',
    '| --- | --- | --- | --- |',
  );
  for (const [name, now, target, ok] of verdicts(rows, matches))
    out.push(`| ${name} | ${now} | ${target} | ${ok === null ? 'not yet' : ok ? 'yes' : 'no'} |`);
  return out.join('\n');
}
