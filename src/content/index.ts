// The content layer's public surface: the forked Story Generator data, checked once on load,
// and its fingerprint. Read the shapes in schemas.ts, not the data files (MODULE.md).
import abilities from './data/abilities.json';
import ailments from './data/ailments.json';
import annals from './data/annals.json';
import awakenings from './data/awakenings.json';
import band from './data/band.json';
import biomes from './data/biomes.json';
import buildings from './data/buildings.json';
import calendar from './data/calendar.json';
import clothes from './data/clothes.json';
import conditions from './data/conditions.json';
import creatures from './data/creatures.json';
import cultures from './data/cultures.json';
import diseases from './data/diseases.json';
import dragons from './data/dragons.json';
import events from './data/events.json';
import faiths from './data/faiths.json';
import famine from './data/famine.json';
import flock from './data/flock.json';
import features from './data/features.json';
import greatWorks from './data/great-works.json';
import health from './data/health.json';
import items from './data/items.json';
import jobs from './data/jobs.json';
import lamp from './data/lamp.json';
import life from './data/life.json';
import lore from './data/lore.json';
import metal from './data/metal.json';
import laws from './data/laws.json';
import memories from './data/memories.json';
import names from './data/names.json';
import needs from './data/needs.json';
import races from './data/races.json';
import region from './data/region.json';
import resources from './data/resources.json';
import schools from './data/schools.json';
import seasons from './data/seasons.json';
import strangers from './data/strangers.json';
import stops from './data/stops.json';
import tales from './data/tales.json';
import pastimes from './data/pastimes.json';
import leans from './data/leans.json';
import works from './data/works.json';
import teach from './data/teach.json';
import callings from './data/callings.json';
import self from './data/self.json';
import colony from './data/colony.json';
import defy from './data/defy.json';
import family from './data/family.json';
import terrain from './data/terrain.json';
import tiers from './data/tiers.json';
import gift from './data/gift.json';
import tools from './data/tools.json';
import tavern from './data/tavern.json';
import town from './data/town.json';
import townpaths from './data/townpaths.json';
import cunning from './data/cunning.json';
import lord from './data/lord.json';
import contests from './data/contests.json';
import methods from './data/methods.json';
import asks from './data/asks.json';
import traits from './data/traits.json';
import weather from './data/weather.json';
import wild from './data/wild.json';
import fight from './data/fight.json';
import storyteller from './data/storyteller.json';
import cards from './data/cards.json';
import purpose from './data/purpose.json';
import lives from './data/lives.json';
import raids from './data/raids.json';
import blaze from './data/blaze.json';
import outbreak from './data/outbreak.json';
import below from './data/below.json';
import host from './data/host.json';
import dragon from './data/dragon.json';
import work from './data/work.json';
import worship from './data/worship.json';
import type { Infer } from './schema';
import { SCHEMAS, type ContentFile } from './schemas';
import { contentHash as hashOf } from './hash';
import { renamed } from './places.ts';
import { validateContent } from './validate';

export type Content = { readonly [F in ContentFile]: Infer<(typeof SCHEMAS)[F]> };
export { validateContent } from './validate';
export { SHAPES } from './giftshapes.ts';
export { contentHash as hashContent } from './hash';

/** The content files as loaded, before any check: for tests and tools. */
export const rawContent: Readonly<Record<ContentFile, unknown>> = {
  abilities,
  ailments,
  annals,
  awakenings,
  band,
  biomes,
  buildings,
  calendar,
  clothes,
  conditions,
  creatures,
  cultures,
  diseases,
  dragons,
  events,
  faiths,
  flock,
  features,
  'great-works': greatWorks,
  health,
  items,
  jobs,
  lamp,
  laws,
  life,
  lore,
  memories,
  metal,
  names,
  needs,
  races,
  region,
  resources,
  schools,
  seasons,
  stops,
  strangers,
  tales,
  pastimes,
  leans,
  works,
  teach,
  callings,
  self,
  colony,
  defy,
  family,
  terrain,
  tiers,
  tools,
  traits,
  tavern,
  town,
  townpaths,
  cunning,
  gift,
  lord,
  contests,
  methods,
  asks,
  weather,
  wild,
  fight,
  storyteller,
  cards,
  purpose,
  lives,
  raids,
  blaze,
  outbreak,
  below,
  host,
  dragon,
  famine,
  work,
  worship,
};

const errors = validateContent(rawContent);
if (errors.length > 0) throw new Error(`Content is invalid:\n${errors.join('\n')}`);

/** All content, valid by the schemas in schemas.ts, with pages called by their present names. */
export const content = renamed(rawContent) as unknown as Content;
/** Fingerprint of the content files; changes whenever any entry does. */
export const contentHash: string = hashOf(rawContent);
