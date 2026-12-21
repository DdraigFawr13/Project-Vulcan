// The job table (refactor proposal 7): one row per Work sheet kind (and the jobs they lead to),
// saying how it is taken up, how a minute of it goes and whether it keeps its load overnight.
// jobs.ts reads only this table, so a new kind of work is a row here, not a branch there.
import type { EntityRow } from '../core/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { beekeeping, brewing, building, burning, chandling, coldHearth } from '../crafts/index.ts';
import { cooking, takeUpBrewing } from '../crafts/index.ts';
import { furnishing, LARDER_JOBS, MILL_JOBS, smelting, smithing } from '../crafts/index.ts';
import { arming, takeUpArmouring, takeUpFletching } from '../crafts/index.ts';
import { stationing, takeUpBeekeeping, takeUpBuilding, takeUpCarpentry } from '../crafts/index.ts';
import { takeUpChandling, takeUpCharcoal, takeUpCooking, takeUpHearth } from '../crafts/index.ts';
import { takeUpSmelting, takeUpSmithing, takeUpStation, takeUpTending } from '../crafts/index.ts';
import { takeUpThatching, tending, thatching, TRADE_JOBS } from '../crafts/index.ts';
import { limeBurning, masonry, takeUpLime, takeUpMasonry } from '../crafts/index.ts';
import { cleaningWell, takeUpAsk, takeUpWellCleaning } from '../crafts/index.ts';
import { burying, takeUpBurial, takeUpNursing } from '../care/index.ts';
import { giftMinute, takeUpGift } from '../gift/index.ts';
import {
  DIG,
  ENCHANT,
  enchantMinute,
  STILL,
  stillMinute,
  takeUpEnchant,
  takeUpStill,
  takeUpWard,
  WARD,
  wardMinute,
} from '../cunning/index.ts';
import { farming, foraging, gatherMinute, mining, takeUpFarming } from '../land/index.ts';
import { takeUpForaging, takeUpGathering, takeUpMarked, takeUpMining } from '../land/index.ts';
import { SEARCH_TASKS, scouting, searching, takeUpScouting } from '../land/index.ts';
import { haulMinute, knapping, takeUpHauling, takeUpKnapping } from '../band/index.ts';
import { atLessons, helping, teaching } from '../teach/index.ts';
import { RITE, riteMinute } from '../rite/index.ts';
import { fishing, takeUpFishing, hunting, takeUpHunting, takeUpHerding } from '../herding/index.ts';

type Step = (ctx: SystemContext, p: EntityRow) => boolean;

/** One kind of work. `takeUp` starts it (false when there is none to do); `work` is a minute of
 * it in hand, run in the work hours by the light it needs, or at any hour and light when
 * `always`; `atTarget` is a minute at the tile or item it chose, once loads are delivered and
 * only by daylight; `holds` keeps what was fetched when the working day ends. */
export interface JobRow {
  takeUp?: Step;
  work?: Step;
  always?: true;
  atTarget?: Step;
  holds?: true;
}

/** The work of the gift by what it went to (P7 Slice 6); anything else is a spell's (gift job.ts). */
const giftWork: Readonly<Record<string, (ctx: SystemContext, p: EntityRow) => boolean>> = {
  [STILL]: stillMinute,
  [ENCHANT]: enchantMinute,
  [DIG]: enchantMinute,
  [WARD]: wardMinute,
};

export const JOBS: Readonly<Record<string, JobRow>> = {
  fell: { takeUp: (ctx, p) => takeUpGathering(ctx, p, 'fell'), atTarget: gatherMinute },
  quarry: { takeUp: (ctx, p) => takeUpGathering(ctx, p, 'quarry'), atTarget: gatherMinute },
  haul: { takeUp: takeUpHauling, atTarget: haulMinute },
  forage: { takeUp: takeUpForaging, atTarget: foraging },
  hunt: { takeUp: takeUpHunting, work: hunting },
  fish: { takeUp: takeUpFishing, work: fishing },
  farm: { takeUp: takeUpFarming, work: farming },
  herd: { takeUp: takeUpHerding },
  // Scouting (V-205): a trip goes on into the evening, until bedtime.
  // A searcher for a late scout (V-206) is on the same row, at its search tasks.
  scout: {
    takeUp: takeUpScouting,
    work: (ctx, p) =>
      SEARCH_TASKS.includes(p['task'] as string) ? searching(ctx, p) : scouting(ctx, p),
    always: true,
  },
  // The builder's row: a burial first (P5.6), a cold room's hearth, a well the flood fouled (6F),
  // clearing a house's site, then hearths, workstations and plans.
  build: {
    takeUp: (ctx, p) =>
      takeUpBurial(ctx, p) ||
      (coldHearth(ctx) && takeUpHearth(ctx, p)) ||
      takeUpWellCleaning(ctx, p) ||
      takeUpMarked(ctx, p, true) ||
      takeUpHearth(ctx, p) ||
      takeUpStation(ctx, p) ||
      takeUpBuilding(ctx, p),
    work: building,
  },
  hearth: { work: furnishing },
  cleanwell: { work: cleaningWell },
  station: { work: stationing, holds: true },
  bury: { work: burying, always: true },
  tend: { takeUp: takeUpTending, work: tending, always: true },
  cook: { takeUp: takeUpCooking, work: cooking },
  carpentry: { takeUp: takeUpCarpentry, work: furnishing },
  thatch: { takeUp: takeUpThatching, work: thatching },
  mason: { takeUp: takeUpMasonry, work: masonry },
  limeburn: { takeUp: takeUpLime, work: limeBurning },
  mine: { takeUp: takeUpMining, work: mining },
  charcoal: { takeUp: takeUpCharcoal, work: burning, holds: true },
  smelt: { takeUp: takeUpSmelting, work: smelting, holds: true },
  smith: { takeUp: takeUpSmithing, work: smithing, holds: true },
  // P8 Slice 2 (V-376 q4): arms made by want, at the forge and the bench.
  armour: { takeUp: takeUpArmouring, work: arming, holds: true },
  fletch: { takeUp: takeUpFletching, work: arming, holds: true },
  'craft-tools': { takeUp: takeUpKnapping, work: knapping, holds: true },
  heal: { takeUp: takeUpNursing },
  // The work of the gift (P7 Slice 3): the taught Gifted, beside the sick or at a house's hearth.
  // The still, wards and enchanting at the forge (P7 Slice 6) are the work of the gift too.
  gift: {
    takeUp: (ctx, p) =>
      takeUpGift(ctx, p) || takeUpStill(ctx, p) || takeUpWard(ctx, p) || takeUpEnchant(ctx, p),
    work: (ctx, p) => giftWork[p['what'] as string]?.(ctx, p) ?? giftMinute(ctx, p),
  },

  chandle: { takeUp: takeUpChandling, work: chandling },
  beekeep: { takeUp: takeUpBeekeeping, work: beekeeping },
  brew: { takeUp: takeUpBrewing, work: brewing, holds: true },
  // 6B Bundle 6 (V-189): an apprentice working beside their master (teach `help.ts`).
  help: { work: helping },
  // The schoolroom (V-189 q7): the teacher at lessons, and a child at them (teach `school.ts`).
  teach: { work: teaching },
  lesson: { work: atLessons },
  // P7 Slice 7: the weather-caller's call, a Gifted pair's day at the stone circle (engine rite).
  [RITE]: { work: riteMinute, always: true },
  // 6C Slice 3 (V-225): a taken-up ask, at the colony's priority for it (jobs.ts `kindsFor`); its
  // work goes on as carrying or smithing.
  ask: { takeUp: takeUpAsk },
  ...LARDER_JOBS,
  ...MILL_JOBS,
  ...TRADE_JOBS,
};
