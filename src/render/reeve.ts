// The lord's reeve on the map (6C Slice 4, V-237) while he is in the valley: a cloaked figure drawn like
// the people (folkpictures.ts) with the `cart` from the items sheet one tile behind him. He walks the
// trail his rows give, like a person (trail.ts), facing the way he goes. While the lord rides with
// him (6C Slice 7) the lord walks at his side in a gold-edged cloak. A picture only: where he is and
// why is the engine's (GAME-02).
import Phaser from 'phaser';
import type { ReeveView } from '../worker/index.ts';
import { lookOf, type Look } from './folk/index.ts';
import { FolkPictures, GROUND, rimmed } from './folkpictures.ts';
import { headingOf, stepAt, type Facing } from './gait.ts';
import { ITEMS } from './sheets.ts';
import { Trails, type TrailClock } from './trail.ts';

const TILE = 32;
const ID = 1;
/** Where the cart stands from him: one tile behind, against the way he faces. */
const BEHIND: Readonly<Record<Facing, { x: number; y: number }>> = {
  e: { x: -1, y: 0 },
  w: { x: 1, y: 0 },
  n: { x: 0, y: 1 },
  s: { x: 0, y: -1 },
};
/** Where the lord walks from him: one tile to his right hand. */
const BESIDE: Readonly<Record<Facing, { x: number; y: number }>> = {
  e: { x: 0, y: 1 },
  w: { x: 0, y: -1 },
  n: { x: 1, y: 0 },
  s: { x: -1, y: 0 },
};
/** The two men, always the same: a number picks their skin and beard. */
const REEVE = { id: 1, dress: '#51628f', coat: { art: 'cloak', look: 'plain' } } as const;
const LORD = { id: 2, dress: '#b0482c', coat: { art: 'cloak', look: 'fine' } } as const;

const manOf = (race: string, { id, dress }: typeof REEVE | typeof LORD): Look =>
  // Of middle years among any people, neither a child nor grey.
  ({
    ...lookOf({
      ...{ id, race, sex: 'm', age: 1000, trade: '' },
      look: { hair: 'short', hairColour: '#5a3d28', dress },
    }),
    ...{ old: false, elder: false, hairColour: '#5a3d28' },
  });

export class ReeveSprite {
  private view: ReeveView | undefined;
  private body: Phaser.GameObjects.Image | undefined;
  private cart: Phaser.GameObjects.Image | undefined;
  private lord: Phaser.GameObjects.Image | undefined;
  /** How tall he is drawn, hat and all. */
  private tall = TILE;
  private pos = { x: 0, y: 0 };
  private facing: Facing = 's';
  private walked = 0;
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

  /** The reeve as the snapshot has him; none once he has gone. */
  set(view: ReeveView | undefined): void {
    const was = this.view?.race;
    const had = this.view?.lord;
    this.view = view;
    if (view) {
      this.trails.note(ID, this.clock.latest, view.x, view.y);
      if (was === undefined) this.pos = { x: view.x, y: view.y };
    } else this.trails.keep(new Set());
    if (was !== view?.race || had !== view?.lord) this.draw();
  }

  setLevel(z: number): void {
    this.z = z;
    this.glide(0);
  }

  /** Whether he (or his cart) stands on a tile of the level on screen. */
  at(x: number, y: number): boolean {
    if (!this.view || !this.body?.visible) return false;
    const [tx, ty] = [Math.round(this.pos.x), Math.round(this.pos.y)];
    const b = BEHIND[this.facing];
    const s = BESIDE[this.facing];
    const lord = !!this.lord && tx + s.x === x && ty + s.y === y;
    return (tx === x && ty === y) || (tx + b.x === x && ty + b.y === y) || lord;
  }

  /** Where he is drawn now, in map px: a tile wide, from his crown to his feet. */
  standing(): { x: number; y: number; h: number } | undefined {
    if (!this.body?.visible) return undefined;
    return { x: this.pos.x * TILE, y: this.pos.y * TILE + GROUND.y - this.tall, h: this.tall };
  }

  /** The middle of his tile in map px, for the browser check to tap; none when not drawn. */
  spot(): { x: number; y: number } | undefined {
    if (!this.body?.visible) return undefined;
    return { x: (Math.round(this.pos.x) + 0.5) * TILE, y: (Math.round(this.pos.y) + 0.5) * TILE };
  }

  private draw(): void {
    for (const man of [this.body, this.lord]) if (man) this.pictures?.drop(man);
    for (const image of [this.body, this.cart, this.lord]) image?.destroy();
    [this.body, this.cart, this.lord] = [undefined, undefined, undefined];
    const { scene, view } = this;
    if (!this.pictures || !view) return;
    const man = () => scene.add.image(0, 0, '__DEFAULT').setDepth(8);
    this.body = man();
    if (scene.textures.exists(ITEMS))
      this.cart = scene.add.image(0, 0, ITEMS, 'cart').setOrigin(0).setDepth(7.9);
    if (view.lord) this.lord = man();
    this.glide(0);
  }

  /** Each frame: draw him where the screen's clock finds him on his trail, facing his way. */
  private glide(delta: number): void {
    const { view, body, cart, lord, pictures } = this;
    if (!view || !body || !pictures) return;
    const d = this.trails.at(ID, this.clock.at(this.scene.game.loop.time));
    const [x, y] = d ? [d.x, d.y] : [view.x, view.y];
    this.pos = { x, y };
    if (d?.moving) this.facing = headingOf(d.dx, d.dy);
    this.walked = d?.moving ? this.walked + delta : 0;
    const shown = this.z === view.z;
    const place = (
      image: Phaser.GameObjects.Image,
      who: typeof REEVE | typeof LORD,
      at = { x: 0, y: 0 },
    ) => {
      const stance = {
        ...{ facing: this.facing, step: stepAt(this.walked), coat: who.coat },
        rim: rimmed(this.scene),
      };
      const drawn = pictures.show(image, manOf(view.race, who), stance, true);
      image
        .setPosition((x + at.x) * TILE + GROUND.x, (y + at.y) * TILE + GROUND.y)
        .setVisible(shown && !!drawn);
      if (image === body && drawn) this.tall = drawn.tall;
    };
    place(body, REEVE);
    if (lord) place(lord, LORD, BESIDE[this.facing]);
    const b = BEHIND[this.facing];
    cart?.setPosition((x + b.x) * TILE, (y + b.y) * TILE).setVisible(shown);
  }
}
