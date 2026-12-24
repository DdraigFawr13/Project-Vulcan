// Public surface of the parts table people are drawn from: the page sews the band's figures with it,
// and the map draws everyone from it in pixels (`stand`).
export { BODY, DWARF_BODY, TOYS } from './body.ts';
export { markParts } from './facemarks.ts';
export { HEADS } from './heads.ts';
export { breadthOf, feetOf, headOf, heightOf, isChild, lookOf, SKINS } from './look.ts';
export type { Look, Race, Tool, Who } from './look.ts';
export { dyesOf, worn } from './parts.ts';
export type { Part, Rows } from './parts.ts';
export { SHEET } from './picture.ts';
export { stand } from './stand.ts';
export type { Stance, Stood, Wound } from './stand.ts';
