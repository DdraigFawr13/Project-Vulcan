// Finding people (Morgan, 2026-10-25): a view aid, never an order (V-015). The person whose sheet
// is open wears an ember ring under their feet that walks with them, with a pulse as it goes on; Names rings
// everyone on the level on screen in ember too and writes their first name over their head. Whoever
// needs the player has a "!" over their head (8U Slice 3), the same people as in the band by the
// worker's word, one size at every zoom. All follow the drawn sprites. View state only.
import Phaser from 'phaser';
import type { WalkerView } from '../worker/index.ts';
import { cssToken } from './tokens.ts';

const TILE = 32;
/** Under the people (8) and over the lying (7.9); the pulse and names over the night (8.6). */
const RING_DEPTH = 7.8;
const PULSE_DEPTH = 8.7;
const NAME_DEPTH = 9.6;
/** The pulse: two waves widening from the feet, over this many ms. */
const PULSE_MS = 2400;
const WAVES = 2;
/** Names stay this many screen px tall at any zoom. */
const NAME_PX = 14;
/** The "!": over the names, this many screen px round, its middle this far over the head. */
const BANG_DEPTH = 9.7;
const BANG_PX = 10;

/** A person drawn on the level on screen: the middle of their tile, in map px. */
export interface Spot {
  id: number;
  name: string;
  x: number;
  y: number;
  /** Lying down: asleep, hurt or dead. */
  flat?: boolean;
}

const colour = (hex: string): number => Phaser.Display.Color.HexStringToColor(hex).color;

export class Finder {
  private followed: number | undefined;
  /** ms since the ring went on: the pulse runs while under PULSE_MS. */
  private age = PULSE_MS;
  private all = false;
  private rings: Phaser.GameObjects.Graphics | undefined;
  private pulse: Phaser.GameObjects.Graphics | undefined;
  private bangs: Phaser.GameObjects.Graphics | undefined;
  private needs = new Set<number>();
  private readonly names = new Map<number, Phaser.GameObjects.Text>();
  private readonly scene: Phaser.Scene;
  private readonly spots: () => Spot[];

  constructor(game: Phaser.Game, scene: Phaser.Scene, spots: () => Spot[]) {
    this.scene = scene;
    this.spots = spots;
    game.events.once(Phaser.Core.Events.READY, () =>
      scene.events.once(Phaser.Scenes.Events.CREATE, () => {
        this.rings = scene.add.graphics().setDepth(RING_DEPTH);
        this.pulse = scene.add.graphics().setDepth(PULSE_DEPTH);
        this.bangs = scene.add.graphics().setDepth(BANG_DEPTH);
        scene.events.on(Phaser.Scenes.Events.UPDATE, (_: number, delta: number) =>
          this.frame(delta),
        );
      }),
    );
  }

  /** Rings this person (their sheet is open) and pulses once; undefined takes the ring off. */
  follow(id: number | undefined, pulse = true): void {
    if (id !== this.followed || pulse) this.age = pulse && id !== undefined ? 0 : PULSE_MS;
    this.followed = id;
  }

  /** Rings and names everyone on the level on screen, or stops. */
  showNames(on: boolean): void {
    this.all = on;
  }

  /** Who needs the player, from each snapshot. */
  setNeeds(walkers: readonly WalkerView[]): void {
    this.needs = new Set(walkers.filter((w) => w.needsYou).map((w) => w.id));
  }

  /** A red "!" in a white round over each who needs the player, and over their name if it shows. */
  private drawBangs(zoom: number): void {
    const g = this.bangs?.clear();
    if (!g || !this.needs.size) return;
    const red = colour(cssToken('--bang', '#a5260f'));
    const white = colour(cssToken('--bang-ground', '#fffaf0'));
    const px = 1 / zoom;
    for (const s of this.spots()) {
      if (!this.needs.has(s.id)) continue;
      const y = s.y - TILE * (this.all ? 1 : 0.7) - (BANG_PX + (this.all ? NAME_PX + 6 : 0)) * px;
      g.fillStyle(white, 1).fillCircle(s.x, y, BANG_PX * px);
      g.lineStyle(2 * px, red, 1).strokeCircle(s.x, y, BANG_PX * px);
      g.fillStyle(red, 1);
      g.fillRect(s.x - 1.5 * px, y - 6 * px, 3 * px, 7 * px);
      g.fillRect(s.x - 1.5 * px, y + 3 * px, 3 * px, 3 * px);
    }
  }

  private frame(delta: number): void {
    const rings = this.rings;
    const pulse = this.pulse;
    if (!rings || !pulse) return;
    rings.clear();
    pulse.clear();
    this.age = Math.min(PULSE_MS, this.age + delta);
    const zoom = this.scene.cameras.main.zoom;
    this.drawBangs(zoom);
    const ember = colour(cssToken('--map-ember', '#c8743a'));
    const dark = colour(cssToken('--map-dark', '#1a110b'));
    const named = new Set<number>();
    for (const s of this.spots()) {
      const mine = s.id === this.followed;
      if (!mine && !this.all) continue;
      // An ember ring under the feet (Morgan's pick), on the tile's lower part, with a dark edge
      // to read on snow.
      const [cx, cy] = [s.x, s.y + TILE * 0.32];
      const line = Math.max(2, 2.5 / zoom);
      rings.lineStyle(line + 2 / zoom, dark, 0.7).strokeEllipse(cx, cy, TILE * 1.1, TILE * 0.5);
      rings.lineStyle(line, ember, 1).strokeEllipse(cx, cy, TILE * 1.1, TILE * 0.5);
      if (mine && this.age < PULSE_MS)
        for (let w = 0; w < WAVES; w += 1) {
          const t = (this.age / PULSE_MS) * WAVES - w;
          if (t < 0 || t > 1) continue;
          const wave = TILE * (0.6 + 2.4 * t);
          pulse.lineStyle(Math.max(3, 4 / zoom), ember, 1 - t).strokeCircle(s.x, s.y, wave);
        }
      if (this.all) {
        named.add(s.id);
        this.nameOf(s)
          .setPosition(s.x, s.y - TILE * 1.0)
          .setScale(1 / zoom);
      }
    }
    for (const [id, text] of this.names)
      if (!named.has(id)) {
        text.destroy();
        this.names.delete(id);
      }
  }

  /** A first name in the page's reading face, bone with a dark edge, like the map's other labels. */
  private nameOf(s: Spot): Phaser.GameObjects.Text {
    let text = this.names.get(s.id);
    if (!text) {
      text = this.scene.add
        .text(0, 0, s.name.split(' ')[0]!, {
          fontFamily: cssToken('--text', 'Georgia, serif'),
          fontSize: `${NAME_PX}px`,
          fontStyle: 'bold',
          color: cssToken('--map-bone', '#efe2c2'),
          stroke: cssToken('--map-dark', '#1a110b'),
          strokeThickness: 4,
          resolution: 3,
        })
        .setOrigin(0.5, 1)
        .setDepth(NAME_DEPTH);
      this.names.set(s.id, text);
    }
    return text;
  }
}
