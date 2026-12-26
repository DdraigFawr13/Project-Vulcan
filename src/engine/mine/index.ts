// Public surface of the mine system.
export { mineSystem } from './system.ts';
export {
  fill,
  leanDig,
  metalsOf,
  MINE_TABLES,
  isDeep,
  oreShort,
  plateOf,
  SHAFT_STATES,
  shaftFor,
  shaftsOf,
} from './shafts.ts';
export { nextDig } from './tunnel.ts';
export { isAdit } from './shafts.ts';
export { liveSeams, openVein, seamsOf, siteShaft, veinOpen } from './site.ts';
export { beginSearch, searchDig, type SearchBegin } from './search.ts';
export { saltCause, saltShort, smokehouseOf } from './salt.ts';
export { plantSeam } from './plant.ts';
