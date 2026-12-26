// Shape of Vulcan's laws file (src/content/data/laws.json, P4.8, V-091): each law's settings and
// what weighs on a person's answer to each. One setting is the custom (no `hours`): the colony's
// own day, short in winter.
import { bool, list, map, num, obj, oneOf, opt, ref, str } from './schema';
import { count, id, text } from './schema-fields';

const hours = obj({ from: num({ min: 1, max: 23 }), to: num({ min: 2, max: 24 }) });

export const LAWS_SCHEMAS = {
  laws: obj({
    // Willingness starts at `start` less the setting's `ask`, adds (mood − half the scale) ÷
    // `moodPer` and `low` for each of `needs` under its warning line, then the setting's leans;
    // `obey` or more obeys, `grumble` or more grumbles, else refuses. Whoever sees it (needs
    // `sees`, life.json `sight`) sees a refuser keep the customary hours.
    answer: obj({
      start: num(),
      obey: num(),
      grumble: num(),
      moodPer: num({ min: 1 }),
      low: num(),
      needs: list(ref('needs')),
      // P6.5: once someone changes their answer, they hold the new one at least `settle` days.
      settle: count,
      // P6.5: a refuser openly flouting Rations is a line at most once in `every` days.
      every: count,
    }),
    // The verb each answer takes in its ledger line ("refuses the long days").
    words: obj({
      obeys: text,
      grumbles: text,
      refuses: text,
      store: text,
      magic: opt(map(text)),
      // 6E Slice 8 (V-329 q2): the dead law's row on the Laws sheet.
      dead: obj({
        faiths: text,
        noFaith: text,
        faith: text,
        for: text,
        against: text,
        none: text,
        year: text,
        tally: text,
        each: text,
      }),
      // P8 Slice 3 (V-378): the Militia law's "When the bell rings" block on the Laws sheet.
      bell: obj({
        ...{ head: text, goes: text, home: text, holds: text, next: text, near: text },
        ...{ none: text, child: text },
      }),
    }),
    laws: list(
      obj({
        id,
        name: text,
        /** The law named in a line: "the work-hours law". */
        law: text,
        start: id,
        // 6F Slice 4 (V-291): the land law's custom by the founders' people (setting id to the
        // cultures that start there; the rest start at `start`), answered at every setting, and
        // how far each person leans to their own people's custom (`own`).
        customs: opt(map(list(ref('cultures')))),
        own: opt(num()),
        // Answered only when a case splits the band (the Strangers law), not when set.
        split: opt(bool()),
        // P6.5: each answer as the Laws sheet words it ("{name} keeps {days}.").
        say: opt(obj({ obeys: text, grumbles: text, refuses: text })),
        // P6.5: a line the Laws sheet adds after what the setting does.
        note: opt(text),
        settings: list(
          obj({
            id,
            name: text,
            // 6D Slice 4: a shorter name for the setting's button where `name` does not fit 390 px.
            short: opt(text),
            days: text,
            // V-391: the setting as refusal and faction lines name it, where `days` reads wrong.
            against: opt(text),
            // P6.5: what the setting does, in words for the Laws sheet.
            about: opt(text),
            ask: num(),
            // 6C Lord law (V-222): the per cent of the lord's share carried to the tithe barn, and
            // `unset` for the setting before the lord comes (no lever picks it, no faction asks it).
            tithe: opt(num({ min: 0, max: 100 })),
            unset: opt(bool()),
            hours: opt(hours),
            winter: opt(hours),
            winterLean: opt(num()),
            // P6.5 Rations: a keeper eats at most `share` per cent of a full day's food a day and
            // holds `kept` each day it bites; `store` leans when the store lasts to the harvest
            // or falls short of it.
            share: opt(num({ min: 1, max: 99 })),
            kept: opt(ref('memories')),
            // Needs the setting is known to leave low (hunger under rations): not held against it.
            expects: opt(list(ref('needs'))),
            store: opt(obj({ lasts: num(), short: num() })),
            // P6.5 Sickness: the catching-sick lie in the sick-house, or leave the valley.
            sick: opt(oneOf('house', 'away')),
            // 6B Hearths (P6.10): a tender who keeps it tops a used fire under `topBelow` minutes of
            // fuel up to `top`, lights one only under the hearth line plus `below` degrees, and
            // banks it at night only when `bank`. Steady (no `hearth`) is work.json `fire.tend`.
            hearth: opt(obj({ top: count, topBelow: count, below: num(), bank: bool() })),
            // The Strangers law (P5.9): the reason kinds (strangers.json) a split band lets in.
            lets: opt(list(str())),
            saw: opt(ref('memories')),
            grumbled: opt(ref('memories')),
            traits: map(num(), 'traits'),
            memories: map(num(), 'memories'),
            // P6.4: how each role (self.json) and life ambition leans on it.
            roles: opt(map(num())),
            ambitions: opt(map(num())),
            // P6.6: standing lost each `standing.harsh.every` days it stands in hard times, and
            // the names a faction against it takes (colony.json).
            harsh: opt(num({ min: 1 })),
            faction: opt(list(text)),
            // P6.7: the beliefs that carry a grievance with it into acts (tales.json), and what a
            // Punishment setting does to a thief or brawler caught (defy.json `punish`).
            beliefs: opt(list(str())),
            punish: opt(str()),
            // P8 Slice 3 (V-378): the Militia law; `willing`: those who obey keep arms, `able`:
            // those who obey or grumble (engine defence `inMilitia`).
            militia: opt(oneOf('willing', 'able')),
            // P8 Slice 5 (V-381 q2): the Tribute law; what the elder answers raiders' ask with.
            tribute: opt(oneOf('pay', 'haggle', 'refuse')),
            // 6B faith (P6.8): the values (kin, honour, war, freedom, order, wealth, learning) it
            // serves (+1) or harms (−1); a faith's follower leans by what it holds sacred or abhors
            // (worship.json `lean`). Feasts: the feast days a year it keeps beyond the harvest home.
            values: opt(map(num())),
            // 6E Slice 4: how a person leans by their people's attitude to magic (cultures.json
            // `magic`), worded by `words.magic`.
            magic: opt(map(num())),
            // 6F Slice 4: the works on the land a setting allows (build `landlaw.ts`), and how a
            // faith's followers lean on it by faith id, by worship.json `lean` (the holy river).
            works: opt(list(str())),
            faiths: opt(map(num(), 'faiths')),
            // 6E Slice 7 (V-327 q1): each faith's own words for its lean ("takes its dead in
            // fire"), after the creed's name in the answer's line.
            faithSay: opt(map(text, 'faiths')),
            // 6E Slice 7 (V-327): what the dead law's setting does with the dead.
            rite: opt(oneOf('bury', 'burn', 'cairn')),
            feasts: opt(count),
            // 6B Apprentices (P6.13): every master takes one, by choice, or none (engine teach).
            apprentices: opt(oneOf('all', 'choice', 'none')),
            // 6C New Ways (V-218): whether a keeper begins puzzles and has luck, hours a work hint,
            // 1 in `mishap` work hints going wrong, and 1 working minute in `trying` spent trying
            // (0 none) while puzzling (engine discover).
            ways: opt(
              obj({
                start: bool(),
                luck: bool(),
                work: num({ min: 1 }),
                mishap: num({ min: 1 }),
                trying: count,
              }),
            ),
          }),
        ),
      }),
    ),
  }),
};
