// The shape of every forked content file (src/content/data/<file>.json), one spec per file.
// References name the file whose ids they must match; validate.ts resolves them.
import { ANNALS_SCHEMAS } from './schemas-annals';
import { CLIMATE_SCHEMAS } from './schemas-climate';
import { CLOTHES_SCHEMAS } from './schemas-clothes';
import { GROUND_SCHEMAS } from './schemas-ground';
import { HEALTH_SCHEMAS } from './schemas-health';
import { LAMP_SCHEMAS } from './schemas-lamp';
import { LAWS_SCHEMAS } from './schemas-laws';
import { LIFE_SCHEMAS } from './schemas-life';
import { FLOCK_SCHEMAS } from './schemas-flock';
import { METAL_SCHEMAS } from './schemas-metal';
import { PEOPLE_SCHEMAS } from './schemas-people';
import { REGION_SCHEMAS } from './schemas-region';
import { STAGES_SCHEMAS } from './schemas-stages';
import { STRANGERS_SCHEMAS } from './schemas-strangers';
import { TALES_SCHEMAS } from './schemas-tales';
import { PASTIMES_SCHEMAS } from './schemas-pastimes';
import { LEANS_SCHEMAS } from './schemas-leans';
import { WORKS_SCHEMAS } from './schemas-works';
import { SELF_SCHEMAS } from './schemas-self';
import { COLONY_SCHEMAS } from './schemas-colony';
import { DEFY_SCHEMAS } from './schemas-defy';
import { FAMILY_SCHEMAS } from './schemas-family';
import { WORSHIP_SCHEMAS } from './schemas-worship';
import { TEACH_SCHEMAS } from './schemas-teach';
import { CALLINGS_SCHEMAS } from './schemas-callings';
import { TAVERN_SCHEMAS } from './schemas-tavern';
import { LORD_SCHEMAS } from './schemas-lord';
import { CONTESTS_SCHEMAS } from './schemas-contests';
import { METHODS_SCHEMAS } from './schemas-methods';
import { ASKS_SCHEMAS } from './schemas-asks';
import { TIME_SCHEMAS } from './schemas-time';
import { TOOLS_SCHEMAS } from './schemas-tools';
import { TOWNPATHS_SCHEMAS } from './schemas-townpaths';
import { CUNNING_SCHEMAS } from './schemas-cunning';
import { GIFT_SCHEMAS } from './schemas-gift';
import { FIGHT_SCHEMAS, WILD_SCHEMAS } from './schemas-wild';
import { STORY_SCHEMAS } from './schemas-story';
import { PURPOSE_SCHEMAS } from './schemas-purpose';
import { LIVES_SCHEMAS } from './schemas-lives';
import { RAID_SCHEMAS } from './schemas-raid';
import { BLAZE_SCHEMAS } from './schemas-blaze';
import { FAMINE_SCHEMAS } from './schemas-famine';
import { OUTBREAK_SCHEMAS } from './schemas-outbreak';
import { BELOW_SCHEMAS } from './schemas-below';
import { HOST_SCHEMAS } from './schemas-host';
import { DRAGON_SCHEMAS } from './schemas-dragon';
import { WORLD_SCHEMAS } from './schemas-world';

export const SCHEMAS = {
  ...WORLD_SCHEMAS,
  ...GROUND_SCHEMAS,
  ...LIFE_SCHEMAS,
  ...LAWS_SCHEMAS,
  ...HEALTH_SCHEMAS,
  ...METAL_SCHEMAS,
  ...CLIMATE_SCHEMAS,
  ...PEOPLE_SCHEMAS,
  ...REGION_SCHEMAS,
  ...TOOLS_SCHEMAS,
  ...WILD_SCHEMAS,
  ...FIGHT_SCHEMAS,
  ...STORY_SCHEMAS,
  ...PURPOSE_SCHEMAS,
  ...LIVES_SCHEMAS,
  ...RAID_SCHEMAS,
  ...BLAZE_SCHEMAS,
  ...OUTBREAK_SCHEMAS,
  ...BELOW_SCHEMAS,
  ...HOST_SCHEMAS,
  ...DRAGON_SCHEMAS,
  ...FAMINE_SCHEMAS,
  ...FLOCK_SCHEMAS,
  ...STRANGERS_SCHEMAS,
  ...LAMP_SCHEMAS,
  ...STAGES_SCHEMAS,
  ...TOWNPATHS_SCHEMAS,
  ...CUNNING_SCHEMAS,
  ...GIFT_SCHEMAS,
  ...TALES_SCHEMAS,
  ...PASTIMES_SCHEMAS,
  ...LEANS_SCHEMAS,
  ...WORKS_SCHEMAS,
  ...SELF_SCHEMAS,
  ...COLONY_SCHEMAS,
  ...DEFY_SCHEMAS,
  ...FAMILY_SCHEMAS,
  ...WORSHIP_SCHEMAS,
  ...TEACH_SCHEMAS,
  ...CALLINGS_SCHEMAS,
  ...TAVERN_SCHEMAS,
  ...LORD_SCHEMAS,
  ...CONTESTS_SCHEMAS,
  ...METHODS_SCHEMAS,
  ...ASKS_SCHEMAS,
  ...CLOTHES_SCHEMAS,
  ...ANNALS_SCHEMAS,
  ...TIME_SCHEMAS,
};

export type ContentFile = keyof typeof SCHEMAS;
