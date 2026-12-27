// The engine's one public surface; pure: same seed, content and commands, same ledger (V-002,
// V-006). Only the worker runs it. A new system adds an export and a SYSTEMS entry.
import { annalsSystem } from './annals/index.ts';
import { beesSystem } from './bees/index.ts';
import { buildSystem } from './build/index.ts';
import { calendarSystem } from './calendar/index.ts';
import { cardSystem } from './card/index.ts';
import { fireSystem } from './fire/index.ts';
import { flockSystem } from './flock/index.ts';
import { goodsSystem } from './goods/index.ts';
import { healthSystem } from './health/index.ts';
import { purposeSystem } from './purpose/index.ts';
import { keepSystem } from './keep/index.ts';
import { lampSystem } from './lamp/index.ts';
import { lawSystem } from './law/index.ts';
import { defenceSystem } from './defence/index.ts';
import { ditchSystem } from './ditch/index.ts';
import { workingsSystem } from './workings/index.ts';
import { mapSystem } from './map/index.ts';
import { mineSystem } from './mine/index.ts';
import { needsSystem } from './needs/index.ts';
import { peopleSystem, strangersSystem } from './people/index.ts';
import { regionSystem } from './region/index.ts';
import { selfSystem } from './self/index.ts';
import { colonySystem } from './colony/index.ts';
import { defySystem } from './defy/index.ts';
import { familySystem } from './family/index.ts';
import { faithSystem } from './faith/index.ts';
import { innSystem } from './inn/index.ts';
import { lordSystem } from './lord/index.ts';
import { contestSystem } from './contest/index.ts';
import { asksSystem } from './asks/index.ts';
import { discoverSystem } from './discover/index.ts';
import { talesSystem } from './tales/index.ts';
import { marksSystem } from './marks/index.ts';
import { cunningSystem } from './cunning/index.ts';
import { riteSystem } from './rite/index.ts';
import { townNameSystem, townSystem } from './town/index.ts';
import { marketSystem } from './market/index.ts';
import { leanSystem } from './lean/index.ts';
import { teachSystem } from './teach/index.ts';
import { callingSystem } from './calling/index.ts';
import { darkSystem } from './dark/index.ts';
import { storySystem } from './story/index.ts';
import { raidSystem } from './raid/index.ts';
import { belowSystem } from './below/index.ts';
import { hostSystem } from './host/index.ts';
import { dragonSystem } from './dragon/index.ts';
import { blazeSystem } from './blaze/index.ts';
import { famineSystem } from './famine/index.ts';
import { outbreakSystem } from './outbreak/index.ts';
import { turningSystem } from './turning/index.ts';
import { townPathSystem } from './townpath/index.ts';
import { giftSystem } from './gift/index.ts';
import { livesSystem } from './lives/index.ts';
import { dangerSystem } from './danger/index.ts';
import { bigworkSystem } from './bigwork/index.ts';
import { outlawSystem } from './outlaw/index.ts';
import { cellSystem } from './cell/index.ts';
import { weatherSystem } from './weather/index.ts';
import { wildSystem } from './wild/index.ts';
import type { EngineContent } from './core/index.ts';
import { createSim as createSimWith, type Sim, type System } from './sim/index.ts';

export * from './core/index.ts';
export * from './log/index.ts';
export * from './entity/index.ts';
export { applyDue, createWorld, replay, step, submitCommand } from './sim/index.ts';
export type { Cadence, Sim, SimHooks, System, SystemContext } from './sim/index.ts';
export * from './annals/index.ts';
export * from './bees/index.ts';
export * from './build/index.ts';
export * from './calendar/index.ts';
export * from './fire/index.ts';
export * from './flock/index.ts';
export * from './goods/index.ts';
export * from './health/index.ts';
export * from './keep/index.ts';
export * from './lamp/index.ts';
export * from './law/index.ts';
export * from './defence/index.ts';
export * from './ditch/index.ts';
export * from './workings/index.ts';
export * from './map/index.ts';
export * from './mine/index.ts';
export * from './needs/index.ts';
export * from './people/index.ts';
export * from './region/index.ts';
export * from './self/index.ts';
export * from './colony/index.ts';
export * from './defy/index.ts';
export * from './family/index.ts';
export * from './faith/index.ts';
export * from './inn/index.ts';
export * from './lord/index.ts';
export * from './contest/index.ts';
export * from './asks/index.ts';
export * from './discover/index.ts';
export * from './tales/index.ts';
export * from './town/index.ts';
export * from './market/index.ts';
export * from './lean/index.ts';
export * from './teach/index.ts';
export * from './calling/index.ts';
export * from './dark/index.ts';
export * from './story/index.ts';
export * from './raid/index.ts';
export * from './below/index.ts';
export * from './host/index.ts';
export * from './dragon/index.ts';
export * from './danger/index.ts';
export { burningNow } from './blaze/index.ts';
export { liveCamp } from './outlaw/index.ts';
export * from './turning/index.ts';
export * from './townpath/index.ts';
export * from './gift/index.ts';
export * from './bigwork/index.ts';
export { spareOf } from './pastime/index.ts';
export { bloodOf, boutsOf, castsShown, fightScene, type FightScene } from './herding/index.ts';
export * from './cell/index.ts';
export { boardsOf, hangingIn, stonesOf, wallRoom } from './marks/index.ts';
export * from './card/index.ts';
export * from './purpose/index.ts';
export * from './lives/index.ts';
export * from './weather/index.ts';
export * from './wild/index.ts';
// Two names more than one system exports: the engine's surface takes these.
export { placeOf } from './fire/index.ts';
export { brokenThisSeason, childJobs, toolsOfKind, toolWaits } from './band/index.ts';
export type { Hours } from './core/index.ts';

/** The test-mode tools (V-041): direct orders on a tile, never levers. The worker refuses them
 * unless the page opened in test mode. */
export const TEST_TOOLS: readonly string[] = [
  'placeBuilding',
  'deconstruct',
  'cutStairs',
  'sinkShaft',
  'findSeam',
  'markFell',
  'markStore',
  'hurt',
  'sicken',
  'raiseRiver',
  'raiseMarks',
  'holdWay',
  'showMagic',
  'showFight',
  'showRaid',
  'showFire',
  'showBreach',
  'wakeDead',
  'showDragon',
];

/** The game's systems in tick order. Later milestones add theirs here. */
export const SYSTEMS: readonly System[] = [
  regionSystem,
  mapSystem,
  peopleSystem,
  strangersSystem,
  healthSystem,
  goodsSystem,
  buildSystem,
  mineSystem,
  workingsSystem,
  fireSystem,
  lampSystem,
  needsSystem,
  selfSystem,
  lawSystem,
  defenceSystem,
  ditchSystem,
  colonySystem,
  townSystem,
  townNameSystem,
  defySystem,
  outlawSystem,
  cellSystem,
  talesSystem,
  marksSystem,
  familySystem,
  giftSystem,
  cunningSystem,
  riteSystem,
  faithSystem,
  teachSystem,
  callingSystem,
  darkSystem,
  storySystem,
  raidSystem,
  belowSystem,
  hostSystem,
  dragonSystem,
  blazeSystem,
  outbreakSystem,
  famineSystem,
  turningSystem,
  townPathSystem,
  bigworkSystem,
  innSystem,
  contestSystem,
  lordSystem,
  asksSystem,
  marketSystem,
  leanSystem,
  discoverSystem,
  calendarSystem,
  weatherSystem,
  wildSystem,
  flockSystem,
  beesSystem,
  keepSystem,
  purposeSystem,
  cardSystem,
  annalsSystem,
  livesSystem,
  dangerSystem,
];

/** A simulation over `content` with the game's systems, or the given ones (tests add fixtures). */
export const createSim = (
  content: EngineContent,
  systems: readonly System[] = SYSTEMS,
  recentDays?: number,
): Sim => createSimWith(content, systems, recentDays);
