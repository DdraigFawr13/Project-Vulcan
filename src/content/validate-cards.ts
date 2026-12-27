// The cards file's cross-references (V-430): each plate's lever names a law and settings, or a stock
// row and its levels, that exist; `cases` and `for` name what a card can be about (a dark path, a
// trouble, who asks, a village's `need`) or, for a law, a setting; `step` is for laws alone.
type Files = Readonly<Record<string, unknown>>;

interface Plate {
  id: string;
  lever?: string;
  law?: string;
  good?: string;
  to?: string;
  from?: string[];
  step?: boolean;
  under?: string;
  cases?: string[];
  for?: Record<string, string>;
}
interface Level {
  id: string;
}

const ASKERS = ['need', 'neighbour', 'faith', 'lord', 'wanderer', 'guest', 'dream'];
/** What a dragon's price is (P8 Slice 9): a share of all, beasts of the herd, or food without one. */
const DRAGONS = ['greedy', 'herd', 'herdless'];

export function checkCards(files: Files): string[] {
  const { kinds } = files['cards'] as { kinds: { id: string; plates: Plate[] }[] };
  const { laws } = files['laws'] as { laws: { id: string; settings: Level[] }[] };
  const { stock } = files['work'] as { stock: { good: string; levels: Level[] }[] };
  const { callings } = files['callings'] as { callings: { id: string; kind: string }[] };
  const { troubles } = files['colony'] as { troubles: { kinds: Level[] } };
  const paths = callings.filter((c) => c.kind === 'dark').map((c) => c.id);
  const about = [...paths, ...troubles.kinds.map((t) => t.id), ...ASKERS, ...DRAGONS];
  const errors: string[] = [];
  const need = (at: string, among: readonly string[], ids: readonly string[]) => {
    for (const id of ids) if (!among.includes(id)) errors.push(`${at}: no "${id}"`);
  };
  for (const kind of kinds)
    for (const p of kind.plates) {
      const at = `cards.${kind.id}.${p.id}`;
      const levels =
        p.lever === 'law'
          ? laws.find((l) => l.id === p.law)?.settings
          : stock.find((s) => p.lever === 'stock' && s.good === p.good)?.levels;
      const ids = (levels ?? []).map((l) => l.id);
      if (p.lever === 'law' || p.lever === 'stock')
        need(at, ids, [p.to ?? 'to', ...(p.from ?? []), ...(p.under ? [p.under] : [])]);
      if (p.step && p.lever !== 'law') errors.push(`${at}: only a law takes a step`);
      need(`${at}.cases`, about, p.cases ?? []);
      need(`${at}.for`, [...about, ...ids], Object.keys(p.for ?? {}));
    }
  return errors;
}
