// The marks on the land (6E Slice 8, V-329): the gibbet (a dark shroud while someone hangs there),
// the stocks, cairns over their graves, carved stones, an outlaws' camp and a hermit's cell, one
// tile each from the `items` sheet, drawn for everyone. Surface only, over the graves (6) and under
// people; a frame the sheet lacks is skipped. Writes `data-land-marks` (the frames drawn, sorted)
// on the map for the browser check. Where and what come from the snapshot's `BuildView`.
import Phaser from 'phaser';
import type { BuildView, LandMark } from '../worker/index.ts';
import { ITEMS } from './sheets.ts';

const TILE = 32;
const DEPTH = 6.5;

export class LandMarks {
  private marks: LandMark[] = [];
  private shown: Phaser.GameObjects.Image[] = [];
  private key = '';
  private z = 0;
  private live = false;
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
  }

  set(view: Pick<BuildView, 'land'>): void {
    this.marks = view.land;
    this.draw();
  }

  setLevel(z: number): void {
    this.z = z;
    this.draw();
  }

  private draw(): void {
    if (!this.live || !this.scene.textures.exists(ITEMS)) return;
    const key = `${this.z}:${JSON.stringify(this.marks)}`;
    if (key === this.key) return;
    this.key = key;
    for (const s of this.shown) s.destroy();
    this.shown = [];
    const sheet = this.scene.textures.get(ITEMS);
    const drawn = this.z === 0 ? this.marks.filter((m) => sheet.has(m.frame)) : [];
    for (const m of drawn)
      this.shown.push(
        this.scene.add
          .image(m.x * TILE, m.y * TILE, ITEMS, m.frame)
          .setOrigin(0)
          .setDepth(DEPTH),
      );
    this.parent.dataset['landMarks'] = drawn
      .map((m) => m.frame)
      .sort()
      .join(' ');
  }
}
