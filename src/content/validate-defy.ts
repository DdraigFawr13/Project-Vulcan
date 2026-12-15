// The defiance file's cross-references (src/engine/defy): every Punishment setting's `punish`
// (laws.json) names a sentence in defy.json `punish`, and each sentence does something; and each
// faith that leans on a law setting has words for it.
type Files = Readonly<Record<string, unknown>>;

interface Sentence {
  day?: string;
  memory?: string;
  leave?: boolean;
  fine?: boolean;
  flog?: unknown;
  brand?: boolean;
  hang?: boolean;
}

export function checkPunish(files: Files): string[] {
  const sentences = (files['defy'] as { punish: Record<string, Sentence> }).punish;
  const laws = (files['laws'] as { laws: { id: string; settings: { punish?: string }[] }[] }).laws;
  const errors: string[] = [];
  for (const law of laws)
    for (const s of law.settings)
      if (s.punish !== undefined && !(s.punish in sentences))
        errors.push(`laws.${law.id}: punish "${s.punish}" is no defy.json sentence`);
  for (const [id, s] of Object.entries(sentences))
    if (!s.day && !s.memory && !s.leave && !s.fine && !s.flog && !s.brand && !s.hang)
      errors.push(`defy.punish.${id}: does nothing`);
  return errors;
}

/** Each trouble's asks (colony.json `troubles`, 6U Slice 6) name a law and one of its settings. */
export function checkTroubles(files: Files): string[] {
  const kinds = (files['colony'] as { troubles: { kinds: { id: string; asks: Ask[] }[] } }).troubles
    .kinds;
  const laws = (files['laws'] as { laws: { id: string; settings: { id: string }[] }[] }).laws;
  return kinds.flatMap((t) =>
    t.asks
      .filter((a) => !laws.find((l) => l.id === a.law)?.settings.some((s) => s.id === a.to))
      .map((a) => `colony.troubles.${t.id}: no setting "${a.to}" in law "${a.law}"`),
  );
}

interface Ask {
  law: string;
  to: string;
}

/** Each faith that leans on a law setting has its own words for it (`faithSay`, 6E Slice 7). */
export function checkFaithSay(files: Files): string[] {
  type S = { id: string; faiths?: Record<string, number>; faithSay?: Record<string, string> };
  const laws = (files['laws'] as { laws: { id: string; settings: S[] }[] }).laws;
  return laws.flatMap((l) =>
    l.settings.flatMap((s) =>
      Object.keys(s.faiths ?? {})
        .filter((f) => !s.faithSay?.[f])
        .map((f) => `laws.${l.id}.${s.id}: faith "${f}" leans with no faithSay words`),
    ),
  );
}

/** The laws file's cross-references: sentences, troubles' asks and faiths' words. */
export const checkLaws = (files: Files): string[] => [
  ...checkPunish(files),
  ...checkTroubles(files),
  ...checkFaithSay(files),
];
