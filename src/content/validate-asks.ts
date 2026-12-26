// The asks file's cross-references (6C Slice 3, V-225): each ask names either a tool kind or goods
// (items or goods, `|` between several), a count, a share or both, and a furniture quality word; the
// lord's asks cover every temper, the village asks name troubles strangers carry, the shrine's
// cover every faith's first sacred tag, and gifts and memories exist.
type Files = Readonly<Record<string, unknown>>;

interface Want {
  what?: string;
  tool?: string;
  good?: string;
  count?: number;
  share?: number;
  quality?: string;
}

interface Village extends Want {
  id: string;
  record?: string;
  kinds?: string[];
  months?: number[];
  leans?: Record<string, Want>;
  words?: string;
  at?: string;
}

interface Asks {
  lord: { asks: (Want & { temper: string })[] };
  village: Village[];
  visit: { days: number[]; food: { kind: string }; sick: { kind: string } };
  gifts: Record<string, { kind: string }>;
  shrine: { done: string; half: string; passed: string; asks: Record<string, Want> };
  guests: { against: string };
  dreams: {
    backed: string;
    unbacked: string;
    late: string;
    house: Want;
    skills: Record<string, Want>;
  };
  masters: {
    level: number[];
    trades: { noun: string; skill?: string; ways?: string[]; book?: boolean }[];
  };
}

/** Each master's ways are methods of their skill; a scholar (`book`) names neither. */
function masterErrors(files: Files, asks: Asks): string[] {
  const methods = (files['methods'] as { methods: { id: string; skill?: string }[] }).methods;
  const errors: string[] = [];
  const [lo, hi] = asks.masters.level;
  if (asks.masters.level.length !== 2 || lo! > hi!)
    errors.push('asks.masters.level: give [low, high]');
  for (const t of asks.masters.trades) {
    const at = `asks.masters.trades.${t.noun}`;
    if (t.book && (t.skill || t.ways)) errors.push(`${at}: a scholar takes another's skill`);
    if (!t.book && (!t.skill || !t.ways?.length)) errors.push(`${at}: give a skill and ways`);
    for (const w of t.ways ?? [])
      if (methods.find((m) => m.id === w)?.skill !== t.skill)
        errors.push(`${at}.ways: "${w}" is no way of ${t.skill ?? 'its skill'}`);
  }
  return errors;
}

/** The checks every ask shares. */
function wantErrors(files: Files, at: string, a: Want): string[] {
  const tools = (files['tools'] as { kinds: { id: string }[] }).kinds.map((k) => k.id);
  const items = files['items'] as { id: string; good: string }[];
  const goods = new Set(items.flatMap((i) => [i.id, i.good]));
  const words = (
    files['buildings'] as { furniture: { quality: { id: string }[] } }
  ).furniture.quality.map((q) => q.id);
  const errors: string[] = [];
  if (!a.tool === !a.good) errors.push(`${at}: give a tool or a good, not both`);
  if (a.tool && !tools.includes(a.tool)) errors.push(`${at}.tool: "${a.tool}" is no tool kind`);
  for (const g of a.good ? a.good.split('|') : [])
    if (!goods.has(g)) errors.push(`${at}.good: "${g}" is no item or good`);
  if (!a.count && !a.share) errors.push(`${at}: give a count or a share`);
  // A count that grows with the store is said in its words, and only such a one.
  if ((!!a.count && !!a.share) !== !!a.what?.includes('{count}'))
    errors.push(`${at}.what: name {count} when both a count and a share are given, else not`);
  if (a.quality && !words.includes(a.quality))
    errors.push(`${at}.quality: "${a.quality}" is no quality word`);
  return errors;
}

/** A want for each lean with an ask; an ore lean names its metal ({what}), here any: iron. */
function leanErrors(files: Files, at: string, wants: Record<string, Want>): string[] {
  type Lean = { id: string; ask?: unknown };
  const leans = (files['leans'] as { kinds: Lean[] }).kinds.filter((l) => l.ask).map((l) => l.id);
  const errors = Object.entries(wants).flatMap(([lean, w]) =>
    wantErrors(files, `${at}.${lean}`, { ...w, good: (w.good ?? '').replace('{what}', 'iron') }),
  );
  const same = leans.join() === Object.keys(wants).join();
  return same ? errors : [...errors, `${at}: give one for each lean with an ask, in order`];
}

/** Each village ask has an id of its own, a cause and words for it, and one want (or one a lean). */
function villageErrors(files: Files, asks: Asks, kinds: string[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  const { furniture } = files['buildings'] as { furniture: { kinds: { id: string }[] } };
  // The kiln is a station, not furniture (crafts station.ts).
  const places = ['kiln', ...furniture.kinds.map((k) => k.id)];
  for (const a of asks.village) {
    const at = `asks.village.${a.id}`;
    if (seen.has(a.id)) errors.push(`${at}: given twice`);
    seen.add(a.id);
    if (a.record && !kinds.includes(a.record)) errors.push(`${at}.record: no such stranger kind`);
    if (!a.record && !a.kinds && !a.months && !a.leans) errors.push(`${at}: give a cause`);
    if (!a.record && !a.words) errors.push(`${at}: give words for its cause`);
    if (a.at && !places.includes(a.at)) errors.push(`${at}.at: "${a.at}" is no workplace`);
    if (!a.leans) errors.push(...wantErrors(files, at, a));
    if (a.leans) errors.push(...leanErrors(files, `${at}.leans`, a.leans));
  }
  return errors;
}

export function checkAsks(files: Files): string[] {
  const asks = files['asks'] as Asks;
  const tempers = Object.keys((files['lord'] as { tempers: Record<string, number> }).tempers);
  const kinds = (files['strangers'] as { kinds: { id: string }[] }).kinds.map((k) => k.id);
  const faiths = (files['faiths'] as { defs: { id: string; sacred: string[] }[] }).defs;
  const items = (files['items'] as { id: string }[]).map((i) => i.id);
  const memories = (files['memories'] as { id: string }[]).map((m) => m.id);
  const errors: string[] = [];
  asks.lord.asks.forEach((a, k) => {
    const at = `asks.lord.asks[${k}]`;
    if (!tempers.includes(a.temper)) errors.push(`${at}.temper: "${a.temper}" is no temper`);
    errors.push(...wantErrors(files, at, a));
  });
  for (const t of tempers)
    if (!asks.lord.asks.some((a) => a.temper === t))
      errors.push(`asks.lord.asks: no ask for temper "${t}"`);
  errors.push(...villageErrors(files, asks, kinds));
  for (const [at, h] of Object.entries({ food: asks.visit.food, sick: asks.visit.sick }))
    if (!items.includes(h.kind)) errors.push(`asks.visit.${at}.kind: "${h.kind}" is no item`);
  for (const [kind, g] of Object.entries(asks.gifts))
    if (!items.includes(g.kind)) errors.push(`asks.gifts.${kind}.kind: "${g.kind}" is no item`);
  if (!asks.gifts['else']) errors.push('asks.gifts: give an "else" gift');
  for (const [tag, a] of Object.entries(asks.shrine.asks))
    errors.push(...wantErrors(files, `asks.shrine.asks.${tag}`, a));
  for (const f of faiths)
    if (f.sacred[0] && !asks.shrine.asks[f.sacred[0]])
      errors.push(`asks.shrine.asks: no ask for "${f.sacred[0]}" (faith ${f.id})`);
  errors.push(...wantErrors(files, 'asks.dreams.house', asks.dreams.house));
  for (const [skill, a] of Object.entries(asks.dreams.skills))
    errors.push(...wantErrors(files, `asks.dreams.skills.${skill}`, a));
  const mems = [asks.shrine.done, asks.shrine.half, asks.shrine.passed, asks.guests.against];
  for (const m of [...mems, asks.dreams.backed, asks.dreams.unbacked, asks.dreams.late])
    if (!memories.includes(m)) errors.push(`asks: "${m}" is no memory`);
  errors.push(...masterErrors(files, asks));
  return errors;
}
