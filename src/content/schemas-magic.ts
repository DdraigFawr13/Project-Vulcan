// Shape of `magic` in fight.json (P8 Slice 8, V-443, docs/MAGIC_IN_THE_FIGHT.md): magic in a fight.
// `spells`: the small fighting spells (abilities.json ids) and what each does at the start of a
// round: `burn` strikes with `weapon`; `slip` keeps `foes` foes from striking; `hold` and `falter`
// take a foe out of the fight; `gust` lets only `chance` in 100 of the blows that would land do so;
// `staunch` keeps one beside the caster from breaking. `chance` is per cent; `meddles`: all who see
// it fear a mind turned. `lone`: the chance the one try at a wolf or a lone outlaw drives it off
// (a burn has its own). `foes`, by fight kind: what fire does to them, and what does nothing to
// them. `reach`: what each school's great force is called once someone reaches past their
// strength. `spark`: tiles from the fight within which a flame may light dry thatch. `beside`: the
// memory of those who fought beside the caster. `split`: how many days after such a fight the
// valley may split over it, and how many each side needs.
import { bool, list, map, num, obj, oneOf, opt, ref } from './schema';
import { count, text } from './schema-fields';

const chance = num({ min: 1, max: 100 });

export const FIGHT_MAGIC = obj({
  spells: map(
    obj({
      does: oneOf('burn', 'slip', 'hold', 'gust', 'staunch', 'falter'),
      chance: opt(chance),
      foes: opt(num({ min: 1 })),
      weapon: opt(text),
      meddles: opt(bool()),
    }),
    'abilities',
  ),
  lone: chance,
  foes: map(obj({ fire: opt(oneOf('runs', 'falls')), not: opt(list(text)) })),
  reach: map(text, 'schools'),
  spark: count,
  beside: ref('memories'),
  split: obj({ days: num({ min: 1 }), least: num({ min: 1 }) }),
  words: map(text),
});
