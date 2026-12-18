// Kept old things (P7 Slice 9, V-364 q3): an artifact under its keeper's Tools, or on the store's
// page while the store holds it. What it is and where it was found, its gift, its cost and how
// often it struck, whether long keeping may wake a gift, and who covets it; each from a line with
// why?. Pure reads of engine cunning's `relic` table, items.json and the coveting memories;
// nothing here decides a rule.
import { content } from '../content/index.ts';
import { list, personName, recordOf, type EntityRow, type WorldState } from '../engine/index.ts';
import type { KeptView } from './protocol-people.ts';
import { times } from './darkview.ts';
import { onDay } from './views.ts';

/** A field of line `id`'s data, while the line is still held whole (a sealed day keeps a stub). */
function dataOf(world: WorldState, id: number, key: string): unknown {
  const rec = recordOf(world, id);
  return rec && 'data' in rec ? rec.data[key] : undefined;
}

/** "Charisma 2 greater", "a blow 2 steps surer in a fight", from items.json effects; an
 * attribute's gift is not yet read by any rule (left for the balance slice), and says so. */
function giftText(
  effects: readonly { kind: string; value?: number; attribute?: string; bonus?: number }[],
): string {
  const words = effects.map((e) =>
    e.kind === 'combat'
      ? `a blow ${e.value ?? 1} step${(e.value ?? 1) === 1 ? '' : 's'} surer in a fight`
      : e.kind === 'power'
        ? `a Gifted keeper's power ${e.bonus ?? 0} greater`
        : `${e.attribute ?? ''} ${e.bonus ?? 0} greater${unread}`,
  );
  const text = words.length ? list(words) : 'nothing anyone can see';
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

/** An attribute's gift is not read by any rule yet (entity relic.ts; the balance slice). */
const unread = ' (nothing in the valley reads it yet)';

/** Its costs in words, from items.json `downsides`. */
function costText(downsides: readonly string[], struck: number, held: boolean): string {
  const r = content.cunning.relic;
  const words: Record<string, string> = {
    envy: 'envy (someone may come to covet it)',
    theftDraw: 'a pull on thieves',
    curse: `ill luck on its keeper, 1 in ${r.curse} a day`,
  };
  const all = list(downsides.map((d) => words[d] ?? d));
  const told = struck ? `: struck ${times(struck)} so far` : ': not struck yet';
  const kept =
    !held && downsides.some((d) => d !== 'theftDraw')
      ? `; ${downsides.includes('theftDraw') ? 'only a thief stirs' : 'nothing stirs'} while the store holds it`
      : '';
  return `${all.charAt(0).toUpperCase()}${all.slice(1)}${told}${kept}`;
}

/** Who covets the thing `relic`: the coveting memories still held about its keeper whose line
 * names this thing, with the day each began. */
function coveters(world: WorldState, relic: EntityRow): { text: string; why: number } | undefined {
  const holder = relic['holder'] as number;
  if (!holder) return undefined;
  // A sealed line no longer names its thing: it counts only when the keeper keeps one thing.
  const one = (world.entities['relic'] ?? []).filter((r) => r['holder'] === holder).length === 1;
  const mems = (world.entities['memory'] ?? []).filter(
    (m) =>
      m['memory'] === content.cunning.relic.envy &&
      m['about'] === holder &&
      (m['until'] as number) > world.tick &&
      (dataOf(world, m['line'] as number, 'thing') ?? (one ? relic['form'] : '')) === relic['form'],
  );
  if (!mems.length) return undefined;
  const text = list(
    mems.map(
      (m) =>
        `${personName(world, m['person'] as number, 'someone')} since ${onDay(m['since'] as number)}`,
    ),
  );
  return { text, why: mems[mems.length - 1]!['line'] as number };
}

/** Whether long keeping may yet wake a gift: woke one (with its line), or may once. */
function wakeRow(world: WorldState, relic: EntityRow): KeptView['rows'][number] {
  const woke = relic['woke'] as number;
  if (woke) {
    const school = dataOf(world, woke, 'school');
    return {
      name: 'Kept long',
      text: `It woke a gift${school ? ` of ${school as string}` : ''} in its keeper`,
      why: woke,
    };
  }
  const a = content.awakenings.find((x) => x.id === content.cunning.relic.awaken);
  const after = a ? ` after ${a.afterDays} days of keeping` : '';
  return {
    name: 'Kept long',
    text: `It may once wake a gift in a keeper who holds it${after}, unless their gift is already strong`,
  };
}

/** The rows of one old thing. */
function keptOne(world: WorldState, relic: EntityRow): KeptView {
  const def = content.items.find((i) => i.id === relic['kind']);
  const line = relic['line'] as number;
  const found = recordOf(world, line);
  const where =
    content.cunning.relic.words[relic['source'] as keyof typeof content.cunning.relic.words];
  const struck = relic['costs'] as number;
  const cost = (relic['costLine'] as number) || 0;
  const covet = coveters(world, relic);
  return {
    name: `old ${relic['form'] as string}`,
    rows: [
      {
        name: `Old ${relic['form'] as string}`,
        text: `Found ${where ?? 'long ago'}${found ? `, ${onDay(found.tick)}` : ''}`,
        why: line,
      },
      { name: 'Its gift', text: giftText(def?.effects ?? []) },
      {
        name: 'Its cost',
        text: costText(def?.downsides ?? [], struck, !!relic['holder']),
        ...(cost && { why: cost }),
      },
      wakeRow(world, relic),
      ...(covet ? [{ name: 'Coveted by', text: covet.text, why: covet.why }] : []),
    ],
  };
}

/** The old things person `holder` keeps (0: the store's). */
export function keptOf(world: WorldState, holder: number): KeptView[] {
  return (world.entities['relic'] ?? [])
    .filter((r) => r['holder'] === holder)
    .map((r) => keptOne(world, r));
}

/** A person's kept old things for their Needs tab; none for one who keeps none. */
export const keptView = (world: WorldState, p: EntityRow): { kept?: KeptView[] } => {
  const kept = keptOf(world, p.id);
  return kept.length ? { kept } : {};
};
