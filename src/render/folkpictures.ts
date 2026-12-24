// The pictures of the people on the map (8U Slice 8), drawn by code the first time someone is seen
// a way (folk/stand.ts) and kept as small textures of their own: one a person and way. Drawing one takes under a millisecond on a desktop and more on a phone, so a crowd's first
// ones are spread over frames; until theirs is made, someone keeps the picture they had.
import type Phaser from 'phaser';
import { SHEET, stand, type Look, type Stance, type Stood, type Wound } from './folk/index.ts';

/** Milliseconds a frame may spend drawing people another way, and people nobody can see yet for want
 * of any picture; one is always drawn. */
const BUDGET = { again: 3, first: 12 };
/** Pictures kept for each person: every way they walk and work, in and out of a coat. */
const KEPT = 60;
/** Numbers every picture made, whoever makes it: textures are named in one list. */
let made = 0;
/** Where the ground between someone's feet is on their tile. */
export const GROUND = { x: 16, y: 31 } as const;

/** Whether people are drawn small enough now to need a pale rim to be found. */
export const rimmed = (scene: Phaser.Scene): boolean => scene.cameras.main.zoom < 1;

/** A hurt on the other side of them, for the picture that is mirrored. */
const mirrored = (w: Wound): Wound => ({
  ...w,
  part: w.part.replace(/left|right/, (side) => (side === 'left' ? 'right' : 'left')),
});

export interface Kept {
  key: string;
  /** The ground between their feet, and the hand from there. */
  ground: { x: number; y: number };
  hand: { x: number; y: number };
  w: number;
  /** From the crown down to the ground. */
  tall: number;
  /** How many images show it now: it stays while any does. */
  shown: number;
}

export class FolkPictures {
  /** Each person's pictures, by how they are seen. */
  private readonly people = new Map<number, Map<string, Kept>>();
  private readonly on = new Map<Phaser.GameObjects.Image, Kept>();
  private spent = 0;
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /** A new frame: time to draw again. */
  frame(): void {
    this.spent = 0;
  }

  /** Shows `look` in `image` as `v` has them, west the mirror of east, the ground between their
   * feet at the image's place; what the image shows now, which is what it showed before if there
   * is no time left this frame (unless `now`). */
  show(
    image: Phaser.GameObjects.Image,
    look: Look,
    v: Omit<Stance, 'facing'> & { facing: 's' | 'n' | 'e' | 'w' },
    now = false,
  ): Kept | undefined {
    const west = v.facing === 'w';
    const seen: Stance = {
      ...v,
      facing: v.facing === 'w' ? 'e' : v.facing,
      wounds: west ? v.wounds?.map(mirrored) : v.wounds,
    };
    const was = this.on.get(image);
    const kept = this.of(look, seen, now ? Infinity : was ? BUDGET.again : BUDGET.first);
    if (!kept) return was;
    if (kept !== was) {
      kept.shown += 1;
      if (was) was.shown -= 1;
      this.on.set(image, kept);
      image.setTexture(kept.key).setVisible(true);
    } else if (image.flipX === west) return kept;
    // Phaser mirrors a picture within its own box.
    const x = west ? kept.w - kept.ground.x : kept.ground.x;
    image.setFlipX(west).setDisplayOrigin(x, kept.ground.y);
    return kept;
  }

  /** The image is going: its picture may go too. */
  drop(image: Phaser.GameObjects.Image): void {
    const was = this.on.get(image);
    if (was) was.shown -= 1;
    this.on.delete(image);
  }

  /** Only these people are still about. */
  keep(ids: ReadonlySet<number>): void {
    for (const [id, own] of this.people) {
      if (ids.has(id)) continue;
      this.thin(own, 0);
      if (!own.size) this.people.delete(id);
    }
  }

  private of(look: Look, v: Stance, budget: number): Kept | undefined {
    const { coat, ...rest } = v;
    // Their look is part of it: a year older or in another trade, they are drawn again; not so with
    // what else a coat carries, as the hours it has left.
    const way = JSON.stringify([rest, coat?.art, coat?.look, look]);
    let own = this.people.get(look.id);
    if (!own) this.people.set(look.id, (own = new Map()));
    const have = own.get(way);
    if (have) return have;
    if (this.spent > budget) return undefined;
    const from = performance.now();
    this.thin(own, KEPT - 1);
    const kept = this.make(stand(look, v));
    if (kept) own.set(way, kept);
    this.spent += performance.now() - from;
    return kept;
  }

  /** Lets the oldest pictures nobody shows go, down to `most`. */
  private thin(own: Map<string, Kept>, most: number): void {
    for (const [way, k] of own) {
      if (own.size <= most) return;
      if (k.shown) continue;
      own.delete(way);
      this.scene.textures.remove(k.key);
    }
  }

  private make({ pixels, x, y, w, h, hand }: Stood): Kept | undefined {
    const key = `folk.${(made += 1)}`;
    const canvas = this.scene.textures.createCanvas(key, w, h);
    if (!canvas) return undefined;
    canvas.context.putImageData(new ImageData(pixels, w, h), 0, 0);
    canvas.refresh();
    const ground = { x: SHEET.x - x, y: SHEET.y - y };
    const from = { x: hand.x - SHEET.x, y: hand.y - SHEET.y };
    return { key, w, ground, tall: ground.y, hand: from, shown: 0 };
  }
}
