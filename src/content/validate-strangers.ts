// The strangers file's cross-references (split from validate.ts).
type Files = Readonly<Record<string, unknown>>;

// Strangers (src/engine/band/strangers.ts): every month named is a calendar month, every reason
// a kind, the animals flock species and the law a law.
export function checkStrangers(files: Files): string[] {
  const f = files['strangers'] as {
    weigh: { harvest: string };
    reasons: Record<string, string>;
    kinds: { id: string }[];
    animals: string[];
    law: string;
    notice: { laws: NoticeLaw[] };
  };
  const months = (files['calendar'] as { monthNames: string[] }).monthNames;
  const species = (files['flock'] as { kinds: { species: string }[] }).kinds.map((k) => k.species);
  const laws = (files['laws'] as { laws: { id: string }[] }).laws.map((l) => l.id);
  const errors: string[] = [];
  if (!months.includes(f.weigh.harvest))
    errors.push(`strangers.weigh.harvest: "${f.weigh.harvest}" is no month`);
  for (const [k, kind] of Object.entries(f.reasons))
    if (!f.kinds.some((d) => d.id === kind))
      errors.push(`strangers.reasons.${k}: no kind "${kind}"`);
  if (!f.kinds.some((d) => d.id === 'wander')) errors.push('strangers.kinds: no "wander"');
  for (const a of f.animals)
    if (!species.includes(a)) errors.push(`strangers.animals: "${a}" is no flock species`);
  if (!laws.includes(f.law)) errors.push(`strangers.law: "${f.law}" is no law`);
  errors.push(...noticeErrors(files, f.notice.laws, new Set(f.kinds.map((k) => k.id))));
  return errors;
}

interface NoticeLaw {
  law: string;
  settings: string[];
  all?: number;
  who?: Record<string, number>;
  opens?: string;
  draws?: string;
  keeps?: string;
}

/** Words for whom a row draws and whom it puts off. */
function wordErrors(at: string, r: NoticeLaw): string[] {
  const by = [r.all ?? 100, ...Object.values(r.who ?? {})];
  const draws = r.opens || by.some((n) => n > 100);
  return [
    ...(draws && !r.draws ? [`${at}: give "draws"`] : []),
    ...(by.some((n) => n < 100) && !r.keeps ? [`${at}: give "keeps"`] : []),
  ];
}

/** Each law row names real settings and reasons, each setting once, and has words for whom it
 * draws and whom it puts off; an opened reason is let in at one setting of the Strangers law. */
function noticeErrors(files: Files, rows: NoticeLaw[], kinds: Set<string>): string[] {
  type Law = { id: string; settings: { id: string; lets?: string[] }[] };
  const laws = (files['laws'] as { laws: Law[] }).laws;
  const lets = new Set(laws.flatMap((l) => l.settings.flatMap((s) => s.lets ?? [])));
  const seen = new Set<string>();
  const errors: string[] = [];
  rows.forEach((r, k) => {
    const at = `strangers.notice.laws[${k}]`;
    const settings = laws.find((l) => l.id === r.law)?.settings.map((s) => s.id) ?? [];
    for (const s of r.settings) {
      if (!settings.includes(s)) errors.push(`${at}: "${r.law}" has no setting "${s}"`);
      if (seen.has(`${r.law}:${s}`)) errors.push(`${at}: ${r.law} "${s}" is given twice`);
      seen.add(`${r.law}:${s}`);
    }
    for (const kind of [...Object.keys(r.who ?? {}), ...(r.opens ? [r.opens] : [])])
      if (!kinds.has(kind)) errors.push(`${at}: no kind "${kind}"`);
    if (r.opens && !lets.has(r.opens)) errors.push(`${at}.opens: no setting lets "${r.opens}" in`);
    errors.push(...wordErrors(at, r));
  });
  return errors;
}
