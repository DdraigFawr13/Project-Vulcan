// The lives file's cross-references (src/engine/lives, V-420): every moment names a ledger event and
// fills only slots that line has, every dark path is told from its opening to each of its ends, and
// every reason for who comes next has its words.
type Files = Readonly<Record<string, unknown>>;

interface Moment {
  event: string;
  who: string;
  say: string;
  again?: string;
  under?: string[];
  rel?: unknown;
  data?: string[];
  if?: Record<string, string[]>;
  named?: string;
}
interface Lives {
  moments: Moment[];
  dark: Record<string, { ends: Record<string, string>; quiet: string[] }>;
  next: Record<string, string>;
}
interface Calling {
  id: string;
  kind: string;
  ends?: Record<string, unknown>;
}

const PERSON = ['they', 'them', 'their'];
const TOLD: Readonly<Record<string, string>> = { 'dark.opened': 'opened', 'dark.ended': 'ended' };
const WHY = [
  ...['husband', 'wife', 'son', 'daughter', 'father', 'mother'],
  ...['killer', 'master', 'pupil', 'grief', 'memory'],
];

const slotsOf = (template: string): string[] =>
  [...template.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!);
const lowerFirst = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);

function momentProblems(m: Moment, templates: ReadonlyMap<string, string>): string[] {
  const at = `lives.moments[${m.event}, ${m.who}]`;
  const template = templates.get(m.event);
  if (template === undefined) return [`${at}: "${m.event}" is no event`];
  const has = new Set([...slotsOf(template), ...(m.data ?? [])]);
  const own = [...PERSON, ...(m.rel ? ['rel'] : []), TOLD[m.event] ?? ''];
  const out = [
    ...slotsOf(m.say + (m.again ?? '')).map(lowerFirst),
    ...Object.keys(m.if ?? {}),
    m.named ?? '',
  ]
    .filter((s) => s && !has.has(s) && !own.includes(s))
    .map((s) => `${at}: the line has no {${s}}`);
  for (const u of m.under ?? [])
    if (!templates.has(u.split('/')[0]!)) out.push(`${at}.under: "${u}" is no event`);
  if (['partner', 'parent', 'child'].includes(m.who) !== Boolean(m.rel))
    out.push(`${at}: rel goes with partner, parent or child`);
  return out;
}

export function checkLives(files: Files): string[] {
  const lives = files['lives'] as Lives;
  const events = files['events'] as { id: string; template: string }[];
  const templates = new Map(events.map((e) => [e.id, e.template]));
  const paths = (files['callings'] as { callings: Calling[] }).callings.filter(
    (c) => c.kind === 'dark',
  );
  const errors = lives.moments.flatMap((m) => momentProblems(m, templates));
  for (const p of paths) {
    const told = lives.dark[p.id];
    if (!told) errors.push(`lives.dark: no words for the path "${p.id}"`);
    for (const end of Object.keys(p.ends ?? {}))
      if (told && !told.ends[end]) errors.push(`lives.dark.${p.id}: no words for its end "${end}"`);
    for (const q of told?.quiet ?? [])
      if (!p.ends?.[q]) errors.push(`lives.dark.${p.id}.quiet: "${q}" is no end of it`);
  }
  for (const id of Object.keys(lives.dark))
    if (!paths.some((p) => p.id === id)) errors.push(`lives.dark: "${id}" is no dark path`);
  for (const why of WHY) if (!lives.next[why]) errors.push(`lives.next: no words for "${why}"`);
  return errors;
}
