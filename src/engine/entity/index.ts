// Public surface of the entity tables: rows by kind with one id counter, and their generic check.
export {
  addEntity,
  citedByEntities,
  entityOf,
  entityIf,
  removeEntity,
  rowsVersion,
  tablesProblem,
} from './tables.ts';
export { ofKind, ofKinds, keptApart, ofPerson, rowsBy } from './byperson.ts';
export { heldItems, moveItem, ownItems } from './owned.ts';
export type { FieldType, Schemas, TableSchema } from './tables.ts';
export { alive, awake, far, people, personName, personOf, skillLine, tableOf } from './rows.ts';
export { pushers, pushOf, type Pusher } from './callings.ts';
export { cellOf, darkActs, inCell, kinOf, pathOf } from './dark.ts';
export { charmHeld, charmOn, wardOn } from './charm.ts';
export { byCircle, circleNear, holyStone, stoneName } from './circle.ts';
export { relicGift, relicsHeld } from './relic.ts';
export { lessMinutes, wayBy, wayEffect } from './ways.ts';
export { skyCallsOn, skyNeed, type SkyNeed } from './skycall.ts';
export { lambBlessings, lambsBlessed, rowBlessed, rowBlessings } from './blessing.ts';
