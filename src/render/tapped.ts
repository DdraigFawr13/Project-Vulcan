// What the player tapped, for its page (8U Slice 6, docs/FIRELIT_CLOTH.md): a stitched outline round
// it on the map, following an animal or the reeve, and the small picture beside its name, made
// from the very pieces the map is drawn with, so the two always match. The picture shows it by day,
// without the night, the lights and the marks. View state only: nothing here is game state.
import Phaser from 'phaser';
import { TILE } from './frames.ts';
import { ITEMS } from './sheets.ts';
import { cssToken } from './tokens.ts';
import { stitches } from './tap-math.ts';

/** Tiles (a room is wider than one), or one who moves. */
export type Tapped = { x: number; y: number; w?: number; h?: number } | Standing;
/** One who moves: an animal by its id, a raid's camp or raiders, or the lord's reeve. */
export type Standing = { animal: number } | { raid: number } | 'reeve';
/** A corner and a size in map px. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** A part of a picture that is drawn whole on the graphics card (the plans), named so it can be
 * drawn again here: its frame, its corner in map px and its tint. */
export interface Piece {
  sheet: string;
  frame: string;
  x: number;
  y: number;
  tint?: number;
}
/** Where a drawn-whole picture keeps its `Piece`s (Phaser's data). */
export const PARTS = 'parts';

/** Over the night (8.5) and the lights, under the progress bars (9.5). */
const DEPTH = 9;
/** The night's shade: it and all above it is light or a mark, not the thing. */
const LIGHT = 8.5;
/** Map px of ground shown round the thing, and the picture's own px. */
const ROUND = 3;
const SIDE = 144;
/** Stitches and the gaps between them, in screen px. */
const [LONG, GAP] = [8, 5];

const colour = (token: string, other: string): number =>
  Phaser.Display.Color.HexStringToColor(cssToken(token, other)).color;

export class TapMark {
  private readonly scene: Phaser.Scene;
  /** Where an animal or the reeve stands, if drawn. */
  private readonly standing: (what: Standing) => Box | undefined;
  private readonly far: () => boolean;
  private lines: Phaser.GameObjects.Graphics | undefined;
  private what: Tapped | undefined;

  constructor(
    game: Phaser.Game,
    scene: Phaser.Scene,
    standing: (what: Standing) => Box | undefined,
    far: () => boolean,
  ) {
    this.scene = scene;
    this.standing = standing;
    this.far = far;
    game.events.once(Phaser.Core.Events.READY, () =>
      scene.events.once(Phaser.Scenes.Events.CREATE, () => {
        this.lines = scene.add.graphics().setDepth(DEPTH);
        scene.events.on(Phaser.Scenes.Events.UPDATE, () => this.draw());
      }),
    );
  }

  /** Outlines this, or nothing. */
  set(what: Tapped | undefined): void {
    this.what = what;
  }

  private boxOf(what: Tapped): Box | undefined {
    if (what === 'reeve' || 'animal' in what || 'raid' in what) return this.standing(what);
    const { x, y, w = 1, h = 1 } = what;
    return { x: x * TILE, y: y * TILE, w: w * TILE, h: h * TILE };
  }

  /** Cream stitches with a dark edge, as thick on the screen at any zoom. */
  private draw(): void {
    const g = this.lines?.clear();
    const box = g && this.what && !this.far() && this.boxOf(this.what);
    if (!g || !box) return;
    const px = 1 / this.scene.cameras.main.zoom;
    const [x, y, w, h] = [box.x - 2, box.y - 2, box.w + 4, box.h + 4];
    g.lineStyle(6 * px, colour('--map-dark', '#1a110b'), 0.85).strokeRect(x, y, w, h);
    g.lineStyle(3 * px, colour('--map-bone', '#efe2c2'), 1);
    for (const [a, b] of stitches(w, LONG * px, GAP * px))
      for (const at of [y, y + h]) g.lineBetween(x + a, at, x + b, at);
    for (const [a, b] of stitches(h, LONG * px, GAP * px))
      for (const at of [x, x + w]) g.lineBetween(at, y + a, at, y + b);
  }

  /** The thing's picture, for its page: an item's by its frame, else as it stands on the map now
   * and again once the next frame is drawn (the view may have just moved there); none from so far out
   * that the map draws no tiles. */
  picture(of: Tapped | { frame: string }): HTMLCanvasElement | undefined {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [SIDE, SIDE];
    canvas.className = 'thing';
    canvas.setAttribute('aria-hidden', 'true');
    if (of !== 'reeve' && 'frame' in of) {
      const frame = this.scene.textures.get(ITEMS).get(of.frame);
      if (frame.name === of.frame)
        fit(canvas, TILE, TILE, (ctx) => stamp(ctx, frame, 0, 0, NO_TINT));
      return canvas;
    }
    if (this.far()) return undefined;
    const paint = (): void => {
      const box = this.boxOf(of);
      if (box) paintBox(canvas, this.scene, box);
    };
    paint();
    this.scene.game.events.once(Phaser.Core.Events.POST_RENDER, paint);
    return canvas;
  }
}

/** Draws a `w` by `h` px scene whole into the square picture, pixels crisp while it is no smaller
 * than life. */
function fit(
  canvas: HTMLCanvasElement,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): void {
  const whole = document.createElement('canvas');
  [whole.width, whole.height] = [w, h];
  const [from, to] = [whole.getContext('2d'), canvas.getContext('2d')];
  if (!from || !to) return;
  draw(from);
  to.clearRect(0, 0, canvas.width, canvas.height);
  to.imageSmoothingEnabled = w > canvas.width;
  to.drawImage(whole, 0, 0, canvas.width, canvas.height);
}

function paintBox(canvas: HTMLCanvasElement, scene: Phaser.Scene, box: Box): void {
  const side = Math.max(box.w, box.h) + ROUND * 2;
  const [x, y] = [box.x + (box.w - side) / 2, box.y + (box.h - side) / 2];
  const area = { x, y, w: side, h: side };
  const things = scene.children.list
    .filter((o): o is Phaser.GameObjects.GameObject & Drawn => 'depth' in o && 'visible' in o)
    .filter((o) => o.visible && o.depth < LIGHT)
    .sort((a, b) => a.depth - b.depth);
  fit(canvas, side, side, (ctx) => {
    ctx.translate(-x, -y);
    for (const o of things) {
      if (o instanceof Phaser.Tilemaps.TilemapLayer) paintTiles(ctx, o, area);
      else if (o instanceof Phaser.GameObjects.RenderTexture) paintParts(ctx, o);
      else if (o instanceof Phaser.GameObjects.Image) paintImage(ctx, o, area);
    }
  });
}

interface Drawn {
  depth: number;
  visible: boolean;
}

function paintTiles(
  ctx: CanvasRenderingContext2D,
  layer: Phaser.Tilemaps.TilemapLayer,
  area: Box,
): void {
  const at = (px: number) => Math.floor(px / TILE);
  for (let ty = at(area.y - layer.y); ty <= at(area.y + area.h - layer.y); ty += 1)
    for (let tx = at(area.x - layer.x); tx <= at(area.x + area.w - layer.x); tx += 1) {
      const tile = layer.getTileAt(tx, ty);
      const spot = tile?.tileset?.getTileTextureCoordinates(tile.index) as
        { x: number; y: number } | null | undefined;
      const source = tile?.tileset?.image?.getSourceImage() as CanvasImageSource | undefined;
      if (!tile || !spot || !source) continue;
      ctx.globalAlpha = tile.alpha * layer.alpha;
      const to = [layer.x + tx * TILE, layer.y + ty * TILE] as const;
      ctx.drawImage(source, spot.x, spot.y, TILE, TILE, ...to, TILE, TILE);
    }
  ctx.globalAlpha = 1;
}

const NO_TINT = 0xffffff;

function paintImage(ctx: CanvasRenderingContext2D, o: Phaser.GameObjects.Image, area: Box): void {
  const near = o.getBounds();
  if (near.right <= area.x || near.x >= area.x + area.w) return;
  if (near.bottom <= area.y || near.y >= area.y + area.h) return;
  ctx.save();
  ctx.globalAlpha = o.alpha;
  ctx.translate(o.x, o.y);
  ctx.rotate(o.rotation);
  ctx.scale(o.scaleX, o.scaleY);
  ctx.translate(-o.displayOriginX, -o.displayOriginY);
  if (o.flipX) {
    ctx.translate(o.width, 0);
    ctx.scale(-1, 1);
  }
  stamp(ctx, o.frame, 0, 0, o.tintTopLeft);
  ctx.restore();
}

/** A picture drawn whole (the plans), from the parts it was made of. */
function paintParts(ctx: CanvasRenderingContext2D, o: Phaser.GameObjects.RenderTexture): void {
  ctx.globalAlpha = o.alpha;
  for (const p of (o.getData(PARTS) as Piece[] | undefined) ?? [])
    stamp(ctx, o.scene.textures.getFrame(p.sheet, p.frame)!, p.x, p.y, p.tint ?? NO_TINT);
  ctx.globalAlpha = 1;
}

/** One frame of a sheet with its corner at (x, y), its tint laid on as the map does. */
function stamp(
  ctx: CanvasRenderingContext2D,
  frame: Phaser.Textures.Frame,
  x: number,
  y: number,
  tint: number,
): void {
  const { cutX, cutY, cutWidth: w, cutHeight: h } = frame;
  const source = frame.source.image as CanvasImageSource;
  const to = [x + frame.x, y + frame.y, w, h] as const;
  if (tint === NO_TINT) return ctx.drawImage(source, cutX, cutY, w, h, ...to);
  const dyed = document.createElement('canvas');
  [dyed.width, dyed.height] = [w, h];
  const c = dyed.getContext('2d');
  if (!c) return;
  c.drawImage(source, cutX, cutY, w, h, 0, 0, w, h);
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = `rgb(${tint >> 16}, ${(tint >> 8) & 255}, ${tint & 255})`;
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(source, cutX, cutY, w, h, 0, 0, w, h);
  ctx.drawImage(dyed, ...to);
}
