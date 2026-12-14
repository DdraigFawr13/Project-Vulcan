// Fields on the map (P4.7): ploughed furrows from the `buildings` sheet, one frame a tile, under
// everything that stands or lies on them. The furrows run on across neighbouring tiles with no
// edge, so a field takes the shape of the good soil it was laid on (the taste board's pick). The
// worker names each tile's frame (planned, sown, ripe by crop, fallow); this only draws them.
// Redrawn only when what the surface shows has changed. The works on the land the worker lists
// (6F Slice 8: ditches, broken banks, adit mouths) draw the same way from `tiles-world`, just over
// the fields, since a ditch may run beside or through a field's rows.
import Phaser from 'phaser';
import type { GoodsView } from '../worker/index.ts';
import { BUILDINGS } from './sheets.ts';

const TILE = 32;
// Above the ground and the shore, under plans (4), items (6) and people (8).
const DEPTH = 3;
const WORKS = 'tiles-world';
const WORKS_DEPTH = 3.5;

export class FieldSprites {
  private fields: GoodsView['fields'] = [];
  private works: GoodsView['landworks'] = [];
  private width = 0;
  private shown: Phaser.GameObjects.Image[] = [];
  private key = '';
  private z = 0;
  private live = false;

  private readonly scene: Phaser.Scene;

  constructor(game: Phaser.Game, scene: Phaser.Scene) {
    this.scene = scene;
    game.events.once(Phaser.Core.Events.READY, () =>
      scene.events.once(Phaser.Scenes.Events.CREATE, () => {
        this.live = true;
        this.draw();
      }),
    );
  }

  setMapSize(width: number): void {
    this.width = width;
    this.key = '';
  }

  set(fields: GoodsView['fields'], works: GoodsView['landworks'] = []): void {
    this.fields = fields;
    this.works = works;
    this.draw();
  }

  setLevel(z: number): void {
    this.z = z;
    this.draw();
  }

  private draw(): void {
    if (!this.live || !this.width || !this.scene.textures.exists(BUILDINGS)) return;
    const key = `${this.z}:${this.width}:${JSON.stringify([this.fields, this.works])}`;
    if (key === this.key) return;
    this.key = key;
    for (const s of this.shown) s.destroy();
    this.shown = [];
    if (this.z !== 0) return;
    this.layer(BUILDINGS, this.fields, DEPTH);
    if (this.scene.textures.exists(WORKS)) this.layer(WORKS, this.works, WORKS_DEPTH);
  }

  private layer(key: string, list: GoodsView['fields'], depth: number): void {
    const sheet = this.scene.textures.get(key);
    for (const { frame, tiles } of list) {
      if (!sheet.has(frame)) continue;
      for (const i of tiles)
        this.shown.push(
          this.scene.add
            .image((i % this.width) * TILE, Math.floor(i / this.width) * TILE, key, frame)
            .setOrigin(0)
            .setDepth(depth),
        );
    }
  }
}
