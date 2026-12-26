// Public surface of the goods system.
export { goodsSystem } from './system.ts';
export {
  GOODS_TABLES,
  itemDef,
  itemsAt,
  itemsOf,
  layItem,
  loadOf,
  stackSize,
  takeFrom,
} from './stacks.ts';
export { storedEnough } from './plates.ts';
export {
  garmentOf,
  leftOf,
  lifeOf,
  putOn,
  shortOf,
  sparesOf,
  wornIn,
  wornOf,
  worthFor,
} from './clothes.ts';
export {
  DEPOT_TABLES,
  depotAt,
  depotsFor,
  depotTakes,
  depotsOf,
  depotTiles,
  insideDepot,
  onDepot,
  storeKindOf,
  cutStore,
} from './depots.ts';
export { noteTrip, rollTrips, TRIP_CELL, TRIP_TABLES, tripsFor, tripsOf } from './trips.ts';
export {
  depotSlot,
  dryAt,
  freeTile,
  growSpot,
  growStore,
  haveOf,
  inHomeStore,
  inStore,
  raiseStock,
  setStock,
  slotFor,
  stacksByTile,
  type StacksByTile,
  stockOf,
  storeOf,
  STORE_TABLES,
  wantedOf,
  wantOf,
} from './store.ts';
export {
  betterTool,
  freeTools,
  heldBy,
  HELD,
  isWorn,
  layTool,
  lifeFor,
  memoTools,
  restOf,
  speedOf,
  toolOf,
  toolsChanged,
  wornAsk,
  wornTools,
} from './tools.ts';
export {
  barnOf,
  broughtIn,
  fromBarn,
  backToBarn,
  hiddenOf,
  TITHE_TABLES,
  dropTithe,
  inForest,
  titheRow,
  titheRows,
  tithing,
} from './tithe.ts';
export {
  apartOf,
  ASK_TABLES,
  asksOf,
  emptyAsk,
  fitsAsk,
  madeForOther,
  heldOf,
  liveAsks,
  setApart,
  stillWanted,
  takenAsks,
} from './asks.ts';
export { armsHeld, arrowFor, arrowsHeld, giveArms, heldCount, useArrow } from './arms.ts';
export { RACKED, rackedCount, rackedOf, rackGoodOf } from './arms.ts';
export { fromStore, storeCounts } from './stored.ts';
export { daysToHarvest, eatFrom, famineNow, foodDays, foodGoneLine, storeLasts } from './food.ts';
export { isTree, markedTree, marksOf, unmark } from './marks.ts';
export {
  charcoalNeeded,
  ingotWant,
  mergeTrails,
  oreTrail,
  plannedRuns,
  trailOf,
  trailText,
  wantedBy,
  withStep,
  type Step,
} from './metal.ts';
