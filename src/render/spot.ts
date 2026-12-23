// Where someone is drawn on the level on screen, for whatever is laid over or under them.

export interface Spot {
  id: number;
  name: string;
  /** The middle of the tile they are drawn on, in map px. */
  x: number;
  y: number;
  /** How many map px tall they are drawn, hat and all; none for what stands on no more than a tile. */
  tall?: number;
  /** Lying down: asleep, hurt or dead. */
  flat?: boolean;
}

/** From the middle of someone's tile down to the ground they stand on. */
const FEET = 15;
/** How tall a grown human is drawn, and how high someone lying down reaches. */
export const TALL = 40;
const LYING = 10;

/** The top of their head, in map px. */
export const crownOf = (s: Pick<Spot, 'y' | 'tall' | 'flat'>): number =>
  s.flat ? s.y - LYING : s.y + FEET - (s.tall ?? TALL);
