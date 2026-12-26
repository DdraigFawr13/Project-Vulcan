// Raids and sieges (P8 Slice 5, V-381, docs/RAIDS.md). `party`: raiders are `per` of the valley's
// grown-ups, at least `least`, at most `most`, never more than a `fifth` part of their own place's
// people. `warlike`: record kinds that make a neighbour camp and ask tribute (else hungry folk
// come by night). `night`: they come at `hour`, stay `stay` minutes, are found at `found` if
// unseen, carry `carry` food a head and drive off a beast for each `beasts` of them. `siege`: the
// camp `reach` tiles out on the road home, the ask `askAfter` hours on, the answer
// `answerAfter` hours after that (time for the decision card), at `graze.hour` a beast within `reach`
// of the camp driven off on a `chance` share of days, `days` to the deadline,
// `stay` minutes in, gone `leave` hours after paid. `ask`: a `share`th part of each wanted good,
// at most `most` kinds, by temper; a `beasts`th of the kept beasts. `fight`: a raider's strike
// per cent and weapon by temper, `rounds` at most, `reach` the longest
// they take to walk in, in minutes; they break with one in `half` down, or
// outnumbered two to one. `bar`: years a neighbour stays away after breaking or the lord forbids.
// `plea`: the lord's favour at which he forbids his own people. `home`: days a raider left down is
// tended before going home. `words`: the lines' parts, flat (`answer.pay`).
import { map, num, obj } from './schema';
import { count, share, text, texts } from './schema-fields';

const hour = num({ min: 0, max: 23 });
const one = num({ min: 1 });

export const RAID_SCHEMAS = {
  raids: obj({
    party: obj({ per: share, least: count, most: count, fifth: one }),
    warlike: texts,
    night: obj({ hour, stay: count, found: hour, carry: count, beasts: one }),
    siege: obj({
      reach: count,
      askAfter: count,
      days: one,
      stay: count,
      leave: count,
      answerAfter: count,
      graze: obj({ hour, chance: share, reach: count }),
    }),
    ask: obj({ share: one, most: count, hungry: texts, warlike: texts, beasts: one }),
    fight: obj({
      strike: count,
      weapon: obj({ hungry: text, warlike: text }),
      rounds: one,
      reach: count,
      half: one,
    }),
    bar: obj({ years: count }),
    plea: obj({ favour: count }),
    home: obj({ days: count }),
    words: map(text),
  }),
};
