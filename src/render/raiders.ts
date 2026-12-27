// Raiders and their camp on the map (P8 Slice 5, V-381 q5): each raider a cloaked figure drawn like
// the people (folkpictures.ts), walking the trail their rows give, an axe in hand unless they are
// the hungry who come by night; the hurt left behind lie as our own do (asleep.ts). A camp is two hide tents
// and a fire with its name over it. Pictures only: who and where is the engine's (GAME-02), and
// nothing here is a lever (V-041).
import Phaser from 'phaser';
import { ownPick, type CampView, type RaiderView, type RaidView } from '../worker/index.ts';
import { lieAt } from './asleep.ts';
import { lookOf, type Look } from './folk/index.ts';
import { FolkPictures, GROUND, rimmed } from './folkpictures.ts';
import { headingOf, stepAt, type Facing } from './gait.ts';
import { BUILDINGS, ITEMS } from './sheets.ts';
import type { Box } from './tapped.ts';
import { tents } from './tents.ts';
import { cssToken } from './tokens.ts';
import { Trails, type TrailClock } from './trail.ts';
import { TOOL_SIZE } from './work-math.ts';

const TILE = 32;
/** With the reeve and the carts; the camp's ground under them, its name over all but the marks. */
const [FOLK_DEPTH, CAMP_DEPTH, NAME_DEPTH] = [8, 7.8, 9.5];
/** A camp's half width in tiles, for a tap and its outline. */
const REACH = 2;
const AXE = 'item.iron-axe';
const HAIR = ['short', 'long', 'braid', 'tied'] as const;
const HAIR_COLOURS = ['#5a3d28', '#2e221a', '#8a4b22', '#6f6a60'] as const;
const DRESS = ['#6b2f22', '#5a4a34', '#4a3b34'] as const;

const raiderLook = (r: RaiderView): Look => ({
  ...lookOf({
    // Of middle years among any people: neither a child nor grey.
    ...{ id: r.id, race: r.race, sex: r.sex, age: 1000, trade: '' },
    look: {
      hair: ownPick(r.id, 6, HAIR),
      hairColour: ownPick(r.id, 7, HAIR_COLOURS),
      dress: ownPick(r.id, 10, DRESS),
    },
  }),
  ...{ old: false, elder: false, hairColour: ownPick(r.id, 7, HAIR_COLOURS) },
});

interface Shown {
  view: RaiderView;
  look: Look;
  image: Phaser.GameObjects.Image;
  /** The axe in hand, for the armed. */
  axe: Phaser.GameObjects.Image | undefined;
  pos: { x: number; y: number };
  facing: Facing;
  walked: number;
}

export class RaidSprites {
  private readonly shown = new Map<number, Shown>();
  private camps: { view: CampView; parts: { destroy(): void; setVisible(on: boolean): void }[] }[] =
    [];
  private view: RaidView | undefined;
  private key = '';
  private pictures: FolkPictures | undefined;
  private z = 0;
  private readonly trails = new Trails();
  private readonly scene: Phaser.Scene;
  private readonly clock: TrailClock;

  constructor(game: Phaser.Game, scene: Phaser.Scene, clock: TrailClock) {
    this.scene = scene;
    this.clock = clock;
    game.events.once(Phaser.Core.Events.READY, () =>
      scene.events.once(Phaser.Scenes.Events.CREATE, () => {
        this.pictures = new FolkPictures(scene);
        this.draw();
        scene.events.on(Phaser.Scenes.Events.UPDATE, (_: number, delta: number) =>
          this.glide(delta),
        );
      }),
    );
  }

  /** The raiders as the snapshot has them; none once they have gone. */
  set(view: RaidView | undefined): void {
    this.view = view;
    for (const r of view?.folk ?? []) this.trails.note(r.id, this.clock.latest, r.x, r.y);
    this.trails.keep(new Set(view?.folk.map((r) => r.id)));
    this.draw();
  }

  setLevel(z: number): void {
    this.z = z;
    this.glide(0);
  }

  /** The raid whose raider or camp is on a tile of the level on screen, if any. */
  at(x: number, y: number): number | undefined {
    for (const s of this.shown.values())
      if (s.image.visible && Math.round(s.pos.x) === x && Math.round(s.pos.y) === y)
        return s.view.raid;
    if (this.z !== 0) return undefined;
    return this.camps.find(({ view: c }) => Math.max(Math.abs(c.x - x), Math.abs(c.y - y)) < REACH)
      ?.view.raid;
  }

  /** What to outline for a raid, in map px: its camp, else its first raider drawn. */
  standing(raid: number): Box | undefined {
    const camp = this.z === 0 ? this.camps.find((c) => c.view.raid === raid)?.view : undefined;
    if (camp) {
      const side = (REACH * 2 - 1) * TILE;
      const [x, y] = [camp.x - REACH + 1, camp.y - REACH + 1];
      return { x: x * TILE, y: y * TILE, w: side, h: side };
    }
    const s = [...this.shown.values()].find((r) => r.view.raid === raid && r.image.visible);
    return s && { x: s.pos.x * TILE, y: s.pos.y * TILE, w: TILE, h: TILE };
  }

  /** The raiders drawn, for the marks that glide with them. */
  spots(): { id: number; x: number; y: number }[] {
    return [...this.shown.values()]
      .filter((s) => s.image.visible)
      .map((s) => ({ id: s.view.id, x: (s.pos.x + 0.5) * TILE, y: (s.pos.y + 0.5) * TILE }));
  }

  /** The middle of the first camp, else raider, in map px, for the browser check to tap. */
  first(): { x: number; y: number } | undefined {
    const raid = this.camps[0]?.view.raid ?? this.view?.folk[0]?.raid;
    const box = raid === undefined ? undefined : this.standing(raid);
    return box && { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  }

  private draw(): void {
    const { scene, pictures } = this;
    if (!pictures) return;
    const folk = new Map(this.view?.folk.map((r) => [r.id, r]));
    for (const [id, s] of this.shown) {
      if (folk.has(id)) continue;
      pictures.drop(s.image);
      s.image.destroy();
      s.axe?.destroy();
      this.shown.delete(id);
    }
    pictures.keep(new Set(folk.keys()));
    for (const r of folk.values()) {
      const was = this.shown.get(r.id);
      if (was) was.view = r;
      else
        this.shown.set(r.id, {
          ...{ view: r, look: raiderLook(r), pos: { x: r.x, y: r.y }, facing: 's', walked: 0 },
          image: scene.add.image(0, 0, '__DEFAULT').setDepth(FOLK_DEPTH),
          axe: r.armed ? this.axe() : undefined,
        });
    }
    const camps = this.view?.camps ?? [];
    const key = JSON.stringify(camps);
    if (key !== this.key) {
      this.key = key;
      for (const c of this.camps) for (const p of c.parts) p.destroy();
      this.camps = camps.map((view) => ({ view, parts: this.camp(view) }));
    }
    this.glide(0);
  }

  private axe(): Phaser.GameObjects.Image | undefined {
    if (!this.scene.textures.get(ITEMS).has(AXE)) return undefined;
    const image = this.scene.add.image(0, 0, ITEMS, AXE).setDepth(FOLK_DEPTH + 0.01);
    return image.setDisplaySize(TOOL_SIZE, TOOL_SIZE);
  }

  /** Two tents and a fire between them, the name over them at every zoom: a camp never piles up. */
  private camp(c: CampView) {
    const { scene } = this;
    const [x, y] = [(c.x + 0.5) * TILE, (c.y + 0.5) * TILE];
    const g = scene.add.graphics().setDepth(CAMP_DEPTH);
    tents(g, x, y);
    const name = scene.add
      .text(x, y - 2.2 * TILE, c.name, {
        ...{ fontFamily: cssToken('--display', 'Georgia, serif'), fontStyle: 'bold' },
        ...{ color: cssToken('--map-bone', '#efe2c2'), stroke: cssToken('--map-dark', '#1a110b') },
        ...{ fontSize: '15px', strokeThickness: 3, resolution: 2 },
      })
      .setOrigin(0.5)
      .setDepth(NAME_DEPTH);
    const fire = scene.textures.get(BUILDINGS)?.has('furn.hearth.lit.1')
      ? [scene.add.image(x, y + 10, BUILDINGS, 'furn.hearth.lit.1').setDepth(CAMP_DEPTH)]
      : [];
    return [g, name, ...fire];
  }

  /** Each frame: every raider where the screen's clock finds them on their trail. */
  private glide(delta: number): void {
    const { pictures, scene } = this;
    if (!pictures) return;
    pictures.frame();
    for (const s of this.shown.values()) {
      const d = this.trails.at(s.view.id, this.clock.at(scene.game.loop.time));
      s.pos = d ? { x: d.x, y: d.y } : { x: s.view.x, y: s.view.y };
      if (d?.moving) s.facing = headingOf(d.dx, d.dy);
      s.walked = d?.moving ? s.walked + delta : 0;
      const drawn = pictures.show(s.image, s.look, {
        ...{ facing: s.facing, step: stepAt(s.walked), coat: { art: 'cloak', look: 'plain' } },
        ...{ rim: rimmed(scene), lying: s.view.down ? 'down' : undefined },
      });
      this.place(s, drawn);
    }
    for (const c of this.camps) for (const p of c.parts) p.setVisible(this.z === 0);
  }

  /** Puts a raider's picture on their tile, lying if hurt, and the axe beside the hand (walking away,
   * the body hides it). */
  private place(s: Shown, drawn: ReturnType<FolkPictures['show']>): void {
    const lie = s.view.down && drawn ? lieAt('east', drawn.tall) : { ...GROUND, angle: 0 };
    const [x, y] = [s.pos.x * TILE, s.pos.y * TILE];
    const seen = this.z === s.view.z && !!drawn;
    s.image
      .setAngle(lie.angle)
      .setPosition(x + lie.x, y + lie.y)
      .setVisible(seen);
    const side = s.image.flipX ? -1 : 1;
    s.axe
      ?.setPosition(x + GROUND.x + side * (drawn?.hand.x ?? 0), y + GROUND.y + (drawn?.hand.y ?? 0))
      .setFlipX(s.image.flipX)
      .setVisible(seen && !s.view.down && s.facing !== 'n');
  }
}
