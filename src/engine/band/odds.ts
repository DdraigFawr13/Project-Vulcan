// What draws a stranger (P5.9, V-214, V-399): the month's chance from the store, the beds, the
// colony's name and its town path, the line that says so, and the words a newcomer gives for it.
import { bedSpot, houseAt, mainOf, piecesOf } from '../build/index.ts';
import { heldTownPath, type EngineContent, type WorldState } from '../core/index.ts';
import { alive } from '../entity/index.ts';
import { foodDays } from '../goods/index.ts';
import { isWinter } from '../law/index.ts';
import { neighboursOf } from '../region/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { lawDraw } from './abroad.ts';
import { famePercent, fameWords } from './road.ts';

/** Free beds where a newcomer would sleep (the band's houses, not anyone's home), and whether a
 * bedroll would find floor there. */
export function freeBeds(world: WorldState, content: EngineContent) {
  const beds = piecesOf(world, 'bed').filter((b) => {
    const h = houseAt(world, b['x'] as number, b['y'] as number);
    return (
      !b['owner'] &&
      h?.['state'] === 'built' &&
      !h['sick'] &&
      !h['inn'] &&
      !mainOf(world, h)['owner']
    );
  }).length;
  // As someone with no home (-1): floor anywhere but in another's home.
  return { beds, floor: !!bedSpot(world, content, undefined, [], -1) };
}

/** How many strangers have stayed: the colony's name on the road. */
const stayedOf = (world: WorldState): number => world.systems['strangers']?.['stayed'] ?? 0;

/** This month's chance of a stranger, in percent, with what goes into it. */
export function oddsOf(ctx: SystemContext) {
  const { world, content } = ctx;
  const d = content.strangers.draw;
  const mouths = alive(world).length;
  const { food, days } = foodDays(world, content, mouths);
  const step = d.food.find((f) => days >= f.days) ?? d.food.at(-1)!;
  const { beds, floor } = freeBeds(world, content);
  // Neighbours on record draw `base` by the food to spare; the valley's songs and bynames carry
  // further, whatever the store holds (road.ts).
  const fame = famePercent(world, content);
  const near = neighboursOf(world.seed, content).length ? d.base : 0;
  let pct = (near * step.rate) / 100 + fame;
  if (!beds && !floor) pct = (pct * d.noBed) / 100;
  pct += d.name * stayedOf(world);
  // A town path that draws pilgrims (6E Slice 6 part 2): its `draw` more a month.
  pct += heldTownPath(world, content)?.def.draw ?? 0;
  if (isWinter(world, content)) pct = (pct * d.winter) / 100;
  return { percent: Math.floor(pct), food, days, mouths, beds, floor, fame };
}

const COUNT = ['nobody', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

/** The line that a stranger was drawn by the store, the beds and the colony's name. */
export function drawnBy(ctx: SystemContext, from: number[]): number {
  const { world, content } = ctx;
  const s = content.strangers;
  const odds = oddsOf(ctx);
  const spare = odds.days >= (s.draw.food[1]?.days ?? 0);
  const where = world.entities['house']?.some((h) => h['hall']) ? 'The hall' : 'The first house';
  return ctx.emit('people.drawn', {
    causes: from,
    data: {
      spare: spare ? 'food to spare' : 'little food to spare',
      food: odds.food,
      days: odds.days,
      mouths: COUNT[odds.mouths] ?? String(odds.mouths),
      beds: odds.beds
        ? ` ${where} has ${COUNT[odds.beds] ?? odds.beds} free bed${odds.beds > 1 ? 's' : ''}.`
        : odds.floor
          ? ` ${where} has floor for a bedroll.`
          : '',
    },
  });
}

/** What a newcomer who came for `kind` heard: at most the two strongest draws, a law's first, as
 * ", and word reached it that wrongs are answered here, and of a bed"; and that law's line. */
export function heardOf(ctx: SystemContext, kind: string): { words: string; line: number } {
  const { world, content } = ctx;
  const d = content.strangers.draw;
  const odds = oddsOf(ctx);
  const near = neighboursOf(world.seed, content).length ? d.base : 0;
  const step = d.food.find((f) => odds.days >= f.days) ?? d.food.at(-1)!;
  const spare = odds.days >= (d.food[1]?.days ?? 0);
  const store = (near * step.rate) / 100;
  const law = lawDraw(world, content, kind);
  // A free bed is worth what the draw would lose without one.
  const bed = odds.beds || odds.floor ? ((store + odds.fame) * (100 - d.noBed)) / 100 : 0;
  const drew = [
    { words: 'food', by: spare ? store : 0 },
    { words: 'a bed', by: bed },
    { words: 'others who stayed', by: d.name * stayedOf(world) },
    { words: fameWords(world, content), by: odds.fame },
  ]
    .filter((x) => x.by > 0)
    .sort((a, b) => b.by - a.by)
    .slice(0, law ? 1 : 2)
    .map((x) => x.words);
  if (law)
    return {
      words: `, and word reached it that ${law.draws}${drew.length ? `, and of ${drew[0]!}` : ''}`,
      line: law.line,
    };
  const what = drew.length ? drew.join(' and ') : 'land to be had';
  return { words: `, and word reached it of ${what} here`, line: 0 };
}
