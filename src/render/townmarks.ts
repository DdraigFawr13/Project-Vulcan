// The town's marks on the map (6D Slice 8, V-260, mock-up q3 and q4): the carts waiting on the
// green (a tap there opens the market page) and the street names, in small bone letters along
// each named way, shown only at 1x or closer, as thought bubbles are (V-154); and each great work
// (6U Slice 8, V-290 q7): its name over the site and, finished, its centrepiece. Pictures only: where
// and what come from the snapshot's `BuildView`; nothing here is a lever (V-041).
import Phaser from 'phaser';
import type { BuildView } from '../worker/index.ts';
import { BUILDINGS, ITEMS } from './sheets.ts';
import { circleStones } from './circlestones.ts';
import { cssToken } from './tokens.ts';

const TILE = 32;
// Carts with the reeve's (7.9); names over the buildings and people, under the selection (10).
const CART_DEPTH = 7.9;
const NAME_DEPTH = 9.5;

export class TownMarks {
  private carts: Phaser.GameObjects.Image[] = [];
  private names: Phaser.GameObjects.Text[] = [];
  private works: (
    Phaser.GameObjects.Image | Phaser.GameObjects.Text | Phaser.GameObjects.Graphics
  )[] = [];
  private view: Pick<BuildView, 'carts' | 'streets' | 'workMarks'> | undefined;
  private key = '';
  private z = 0;
  private live = false;
  private near = true;
  private readonly scene: Phaser.Scene;
  private readonly parent: HTMLElement;

  constructor(game: Phaser.Game, scene: Phaser.Scene, parent: HTMLElement) {
    this.scene = scene;
    this.parent = parent;
    game.events.once(Phaser.Core.Events.READY, () =>
      scene.events.once(Phaser.Scenes.Events.CREATE, () => {
        this.live = true;
        this.draw();
      }),
    );
    // Names show at 1x or closer, where they do not pile up (q4 A).
    game.events.on(Phaser.Core.Events.PRE_RENDER, () => {
      const near = scene.cameras?.main ? scene.cameras.main.zoom >= 1 : true;
      if (near === this.near) return;
      this.near = near;
      for (const n of this.names) n.setVisible(near);
      this.count();
    });
  }

  set(view: BuildView): void {
    this.view = { carts: view.carts, streets: view.streets, workMarks: view.workMarks };
    this.draw();
  }

  setLevel(z: number): void {
    this.z = z;
    this.key = '';
    this.draw();
  }

  /** For the browser check: how many street names show now (`data-streets` on the map), and the
   * great works' labels (`data-works`). */
  private count(): void {
    this.parent.dataset['streets'] = String(this.names.filter((n) => n.visible).length);
    this.parent.dataset['works'] = (this.view?.workMarks ?? []).map((m) => m.label).join('|');
  }

  private draw(): void {
    const view = this.view;
    if (!this.live || !view) return;
    const key = JSON.stringify([this.z, view]);
    if (key === this.key) return;
    this.key = key;
    for (const o of [...this.carts, ...this.names, ...this.works]) o.destroy();
    [this.carts, this.names, this.works] = [[], [], []];
    if (this.z !== 0) return this.count();
    if (this.scene.textures.exists(ITEMS))
      this.carts = view.carts.map((c) =>
        this.scene.add
          .image(c.x * TILE, c.y * TILE, ITEMS, 'cart')
          .setOrigin(0)
          .setDepth(CART_DEPTH),
      );
    const look = {
      fontFamily: cssToken('--display', 'Georgia, serif'),
      color: cssToken('--map-bone', '#efe2c2'),
      stroke: cssToken('--map-dark', '#1a110b'),
    };
    this.names = view.streets.map((s) => this.label(s, look));
    for (const m of view.workMarks) this.work(m, look);
    this.count();
  }

  /** A great work: its centrepiece at 2x in the site's middle once finished, its name above. */
  private work(
    m: BuildView['workMarks'][number],
    look: { fontFamily: string; color: string; stroke: string },
  ): void {
    const cx = (m.x + m.w / 2) * TILE;
    const cy = (m.y + m.h / 2) * TILE;
    if (m.circle) {
      const g = this.scene.add.graphics().setDepth(CART_DEPTH);
      circleStones(g, m, m.circle);
      this.works.push(g);
    }
    const art = m.art && this.scene.textures.get(BUILDINGS)?.has(m.art) ? m.art : undefined;
    if (art)
      this.works.push(
        this.scene.add.image(cx, cy, BUILDINGS, art).setScale(2).setDepth(CART_DEPTH),
      );
    const top = art ? cy - 1.5 * TILE : cy;
    // The name shows at every zoom: one per valley, it never piles up.
    const at = { name: m.label, x: cx / TILE - 0.5, y: top / TILE - 0.5, across: true };
    this.works.push(this.label(at, look).setVisible(true));
  }

  /** A street's name centred on its middle tile, turned to run down a way that runs down. */
  private label(
    s: BuildView['streets'][number],
    look: { fontFamily: string; color: string; stroke: string },
  ): Phaser.GameObjects.Text {
    return this.scene.add
      .text((s.x + 0.5) * TILE, (s.y + 0.5) * TILE, s.name, {
        ...look,
        fontSize: '13px',
        fontStyle: 'bold',
        strokeThickness: 3,
        resolution: 2,
      })
      .setOrigin(0.5)
      .setAngle(s.across ? 0 : 90)
      .setDepth(NAME_DEPTH)
      .setVisible(this.near);
  }
}
