// What a card about a dragon says (P8 Slice 9, V-439): how it came, its price today against what
// the valley holds, who would carry it out, what it takes unpaid, and how long it stays away by
// the valley's guess. The two acts are commands of the dragon's own, not the Tribute law.
import {
  countWord,
  itemName,
  list,
  type EngineContent,
  type EntityRow,
  type SimEvent,
  type WorldState,
} from '../core/index.ts';
import { bountyPlace, carriersOf, dragonOf, dragonWay, fineOf } from '../dragon/index.ts';
import { fillCard, type Fields } from './words.ts';

/** What the card's price is: a greedy one's share of all, beasts of the herd, or food where no
 * beasts are kept. */
export function dragonCases(world: WorldState, content: EngineContent): string[] {
  const d = dragonOf(world);
  if (!d) return [];
  if (dragonWay(content, d).takes === 'food') return ['greedy'];
  return [d['ofBeasts'] ? 'herd' : 'herdless'];
}

/** "two seasons", "a year": how long `days` is, said roughly. */
function spell(content: EngineContent, days: number): string {
  const { daysPerMonth, monthsPerYear, seasons } = content.calendar;
  const season = (daysPerMonth * monthsPerYear) / seasons.length;
  const n = Math.max(1, Math.round(days / season));
  const [count, unit] = n < 4 ? [n, 'season'] : [Math.round(n / 4), 'year'];
  return count === 1 ? `a ${unit}` : `${countWord(content, count)} ${unit}s`;
}

const comma = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

/** "Aedan, Ailbhe and five more", or nobody. */
function some(content: EngineContent, rows: readonly EntityRow[]): string {
  const names = rows.slice(0, 2).map((p) => p['name'] as string);
  const more = rows.length - names.length;
  return list(more > 0 ? [...names, `${countWord(content, more)} more`] : names);
}

/** Its price said against what is held: "2,624 of our 7,873 food and 117 of our 351 fine things". */
function priceWords(content: EngineContent, d: EntityRow): string {
  const fine = fineOf(d);
  const n = fine.reduce((sum, [, c]) => sum + c, 0);
  const what = fine.length === 1 ? itemName(content, fine[0]![0]) : 'fine things';
  const parts: [number, number, string][] = [
    [d['food'] as number, d['ofFood'] as number, 'food'],
    [d['beasts'] as number, d['ofBeasts'] as number, 'beasts'],
    [n, d['ofFine'] as number, what],
  ];
  return list(
    parts.filter(([c]) => c > 0).map(([c, of, w]) => `${comma(c)} of our ${comma(of)} ${w}`),
  );
}

export function dragonFields(
  world: WorldState,
  content: EngineContent,
  e: SimEvent,
  f: Fields,
): void {
  const d = dragonOf(world);
  if (!d) return;
  const w = content.dragon.words;
  const way = dragonWay(content, d);
  const { item, count } = content.dragon.bounty;
  const { willing, unwilling } = carriersOf(world, content);
  const temper = content.dragons.tempers.find((t) => t.id === d['temper'])!;
  Object.assign(f, {
    lay: w[d['ofBeasts'] ? 'card.herd' : 'card.food']!,
    now: fillCard(w[e.type === 'dragon.stays' ? 'card.stays' : 'card.came']!, f),
    told: d['told'] ? ` ${d['told'] as string}.` : '',
    due: priceWords(content, d),
    who: some(content, willing),
    not: unwilling.length
      ? fillCard(w['card.not']!, {
          names: some(
            content,
            unwilling.map((u) => u.p),
          ),
        })
      : '',
    takes: String(Math.round(temper.courtAccept * 10)),
    paid: spell(content, way.paid),
    unpaid: spell(content, way.unpaid),
    beasts: String(way.beasts),
    instead: String(way.beasts * content.dragon.perBeast),
    roof: w[way.roof >= 100 ? 'card.burns' : 'card.mayBurn']!,
    set: `${count} ${itemName(content, item)}`,
    place: bountyPlace({ world, content })?.name ?? '',
  });
}
