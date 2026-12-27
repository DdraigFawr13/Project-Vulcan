// Dragons (P8 Slice 9, V-439, docs/DRAGONS.md). `first`: the day the first visit is booked for (one
// that sleeps comes on that day of its waking year). It comes between `hours.from` and `hours.to`,
// flies `fly` tiles a minute and lands on open ground `land.near` to `land.far` tiles from the
// green, with `land.wide` tiles clear to each side. It waits `stay` minutes for an answer; a price
// is laid out in `carry` minutes; a hunter meets it `meet` minutes after it lands. `ways`, by
// temper: what it takes unpaid (`food`, the world's tribute share, or up to `beasts` beasts), the
// odds in 100 it burns an empty roof then, and the days it stays away when paid, unpaid or hurt,
// give or take `vary` in 100. A beast it is owed that nobody has is `perBeast` food. `fine`: the
// fine things a price counts. Who has a trait of `unwilling` will not carry a price. `bounty`: what
// is set apart for a hunter, who comes `wait` days after word reaches the nearest place, with
// `level` in `skill` and the `tool`. `fight`: its weapon and strike in 100, how many foes it counts
// for, the deep wounds that kill it (it leaves at half), how many blows in 100 its `hide` turns, how
// many mortal ones in 100 are its death, and how `near` those with arms must be. `hoard`: what
// comes to the valley when it dies there. `told`: the record in short. `words`: the lines' parts.
import { list, map, num, obj, oneOf, ref, str } from './schema';
import { count, id, text } from './schema-fields';

const hour = num({ min: 0, max: 23 });
const days = num({ min: 1 });

export const DRAGON_SCHEMAS = {
  dragon: obj({
    first: obj({ year: num({ min: 1 }), month: text, day: num({ min: 1, max: 28 }) }),
    hours: obj({ from: hour, to: hour }),
    land: obj({ near: count, far: count, wide: count }),
    ...{ fly: num({ min: 1 }), stay: count, carry: count, meet: count },
    ways: map(
      obj({
        ...{ takes: oneOf('food', 'beasts'), beasts: count, roof: count },
        ...{ paid: days, unpaid: days, hurt: days },
      }),
    ),
    ...{ perBeast: count, vary: count },
    fine: list(ref('items')),
    unwilling: list(ref('traits')),
    bounty: obj({
      ...{ item: ref('items'), count: num({ min: 1 }), wait: count, noun: text, skill: id },
      ...{ level: list(count), reach: count },
      tool: obj({ kind: text, material: text, quality: text }),
    }),
    fight: obj({
      ...{ weapon: text, strike: count, counts: num({ min: 1 }), tough: num({ min: 1 }) },
      ...{ hide: count, kills: count, near: count },
    }),
    hoard: list(obj({ item: ref('items'), count: num({ min: 1 }) })),
    memories: obj({ seen: ref('memories'), gave: ref('memories'), slain: ref('memories') }),
    told: obj({ paid: text, paidTwice: text, raided: text, nothing: text }),
    words: map(str()),
  }),
};
