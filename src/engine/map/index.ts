// Public surface of the map system.
export { mapSystem } from './map.ts';
export {
  CHUNK,
  chunksAcross,
  chunksDown,
  chunkTiles,
  diggable,
  layerOf,
  builtEpoch,
  chunkEpoch,
  layerEpoch,
  raiseChunk,
  setBuilt,
  setTile,
  tileKind,
  withBuilt,
  withBuiltAll,
} from './tiles.ts';
export { auraAt } from './aura.ts';
export { setWater, stillReaches } from './course.ts';
export { strandedWater } from './checks.ts';
export { tread, walksADay, wearStage } from './wear.ts';
export { cutStairsAt, openAround, reachLevel, sinkShaftAt } from './levels.ts';
export { makeLevel } from './underground.ts';
export { compass } from './green.ts';
export { atLookout, bankTiles, foundAreas, placeKind } from './places.ts';
export {
  clearFace,
  deepFace,
  faceList,
  faceWalked,
  isFace,
  rockOdds,
  seamAt,
  walkFaces,
} from './faces.ts';
export {
  bareKnown,
  eachKnown,
  inAreas,
  isKnown,
  see,
  tellSeen,
  forgetSeen,
  workAreas,
  type Area,
} from './known.ts';
