// The kinds of tale a board on the hall wall can show (P8 Slice 11), a row each of the baked sheet
// `boards.png` (tools/draw-boards.mjs), with a picture for each level of the telling: a tales.json
// id, and which beast after a beast's. No imports: the art tool reads it too.
export const BOARD_KINDS = [
  'beast-wolf',
  'beast-cave-bear',
  'death',
  'hungry-winter',
  'brawl',
  'left',
  'below-killed',
  'raid-paid',
  'raid-took',
  'raid-broke',
  'dragon-came',
  'dragon-paid',
  'dragon-hurt',
  'dragon-killed',
  'fire-out',
  'outbreak',
  'famine',
  'turning-hard',
  'turning-feud',
  'great-work',
] as const;

/** Levels a tale can have (tales.json `levels`), a column each. */
export const BOARD_LEVELS = 4;
