// Seen at work (V-190, V-194): the tool in a person's hand, the load in their arms and the drawn
// motion of the work they stand at. The worker says what (`WalkerView.act`, `held`, `load`); this only
// draws it: `stance` says how their arms and body are (folk/stand.ts draws them so), the tool turns
// about the hand, and bits fly at each strike (specks.ts). Strokes keep a steady real-time
// pace at every game speed and stop while paused. A picture choice only, never game state.
import Phaser from 'phaser';
import type { WalkerView } from '../worker/index.ts';
import type { Stance } from './folk/index.ts';
import { GROUND } from './folkpictures.ts';
import type { Facing } from './gait.ts';
import { ITEMS } from './sheets.ts';
import { Specks } from './specks.ts';
import {
  BEATS,
  BEHIND,
  CARRY,
  crossed,
  gripOf,
  poseAt,
  strikeAt,
  TOOL_SIZE,
  type Grip,
} from './work-math.ts';

/** What a person is seen doing this snapshot. */
export interface Seen {
  act?: WalkerView['act'] | undefined;
  held?: string | undefined;
  load?: string | undefined;
}

/** A person's sprite as at-work draws on it (people.ts `Shown`). */
export interface Dressed {
  id: number;
  /** Their tile: what they hold is laid in it with them. */
  box: Phaser.GameObjects.Container;
  /** How many map px tall they stand, and where their hand is from the ground between their feet,
   * facing east. */
  tall: number;
  hold: { x: number; y: number };
  /** Whether the picture of them that shows is mirrored, and the hand with it. */
  mirrored: boolean;
  hand?: Phaser.GameObjects.Container | undefined;
  tool?: Phaser.GameObjects.Image | undefined;
  load?: Phaser.GameObjects.Image | undefined;
  /** The stroke's phase last frame, to see a strike pass. */
  phase?: number | undefined;
}

/** A load's size in map px; its middle sits at the belly, this share of their height up, and this
 * far ahead of them seen from the side (V-413). */
const LOAD = { size: 20, up: 0.5, ahead: 8 };

export class AtWork {
  private readonly specks: Specks;
  private readonly grips = new Map<string, Grip | undefined>();
  /** Seconds of real time the motions have run (paused time does not count). */
  private time = 0;
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.specks = new Specks(scene);
  }

  /** Each frame, before the people: runs the clock and the bits `dt` seconds on unless paused. */
  tick(dt: number, paused: boolean): void {
    const run = paused ? 0 : Math.min(0.1, dt);
    this.time += run;
    this.specks.step(run);
  }

  get bits(): number {
    return this.specks.count;
  }

  /** Where in the stroke of their work they are now, each at their own time; none at no work. */
  private phaseOf(id: number, act: Seen['act']): number | undefined {
    return act && (this.time / BEATS[act.motion].period + ((id * 0.37) % 1)) % 1;
  }

  /** How their arms and body are now: round a load, at the stroke of the work they stand at, or
   * with a tool before them on the way to it. */
  stance(id: number, seen: Seen | undefined): Partial<Stance> {
    if (seen?.load) return { hug: true };
    const phase = this.phaseOf(id, seen?.act);
    if (phase === undefined) return seen?.held ? { arm: CARRY.arm } : {};
    const { arm, lean, kneel } = poseAt(seen!.act!.motion, phase);
    return { arm, lean, kneel };
  }

  /** Draws a person's tool, load and the bits of their work; `act` only when they stand at it. */
  draw(d: Dressed, seen: Seen | undefined, facing: Facing): void {
    const act = seen?.act;
    const phase = this.phaseOf(d.id, act);
    const angle = act ? poseAt(act.motion, phase!).angle : CARRY.angle;
    this.hold(d, seen, facing, angle);
    this.carry(d, seen?.load, facing);
    if (act?.effect && d.phase !== undefined)
      for (const mark of BEATS[act.motion].strikes)
        if (crossed(d.phase, phase!, mark)) {
          const sign = facing === 'w' ? -1 : 1;
          const at = strikeAt(act.motion, d.hold, d.tall);
          const [x, y] = [d.box.x + GROUND.x + sign * at.x, d.box.y + GROUND.y + at.y];
          // Bits fly back towards the worker from a tool, ahead of them otherwise.
          const dir = BEATS[act.motion].angles ? -sign : sign;
          this.specks.throw(act.effect, x, y, dir, at.up);
        }
    d.phase = phase;
  }

  /** Drops what at-work added to a sprite (before it is destroyed or restyled lying). */
  clear(d: Dressed): void {
    d.hand?.destroy();
    d.load?.destroy();
    d.hand = d.tool = d.load = undefined;
    d.phase = undefined;
  }

  /** The held tool: turned about the hand while working, carried upright while walking to work. */
  private hold(d: Dressed, seen: Seen | undefined, facing: Facing, angle: number): void {
    const frame = seen?.held;
    const grip = frame && this.gripOf(frame);
    if (!frame || !grip || seen?.load) {
      d.hand?.setVisible(false);
      return;
    }
    if (!d.hand || !d.tool) {
      d.tool = this.scene.add.image(0, 0, ITEMS, frame);
      d.hand = this.scene.add.container(0, 0, [d.tool]);
      d.box.add(d.hand);
    }
    if (d.tool.frame.name !== frame) d.tool.setFrame(frame);
    const g = this.gripOf(frame)!;
    const k = TOOL_SIZE / Math.max(g.box.w, g.box.h);
    const sign = d.mirrored ? -1 : 1;
    d.tool
      .setOrigin(g.grip.x / d.tool.width, g.grip.y / d.tool.height)
      .setScale(k)
      .setAngle(angle - g.head);
    d.hand
      .setVisible(true)
      .setPosition(GROUND.x + sign * d.hold.x, GROUND.y + d.hold.y)
      .setScale(sign, 1);
    // Behind the head on the lift, and behind the body when they walk away.
    const behind = facing === 'n' || angle < BEHIND;
    if (behind) d.box.sendToBack(d.hand);
    else d.box.bringToTop(d.hand);
  }

  /** The load at the stomach, ahead of them on the side they face, behind them walking away. */
  private carry(d: Dressed, frame: string | undefined, facing: Facing): void {
    if (!frame || !this.scene.textures.get(ITEMS).has(frame)) {
      d.load?.setVisible(false);
      return;
    }
    if (!d.load) {
      d.load = this.scene.add.image(0, 0, ITEMS, frame);
      d.box.add(d.load);
    }
    if (d.load.frame.name !== frame) d.load.setFrame(frame);
    const ahead = facing === 'e' ? LOAD.ahead : facing === 'w' ? -LOAD.ahead : 0;
    d.load
      .setVisible(true)
      .setDisplaySize(LOAD.size, LOAD.size)
      .setPosition(GROUND.x + ahead, GROUND.y - LOAD.up * d.tall);
    if (facing === 'n') d.box.sendToBack(d.load);
    else d.box.bringToTop(d.load);
  }

  /** A tool icon's grip, read once from its pixels. */
  private gripOf(frame: string): Grip | undefined {
    if (this.grips.has(frame)) return this.grips.get(frame);
    const tex = this.scene.textures;
    const f = tex.get(ITEMS).has(frame) ? tex.getFrame(ITEMS, frame) : undefined;
    const grip =
      f && gripOf((x, y) => (tex.getPixel(x, y, ITEMS, frame)?.alpha ?? 0) > 0, f.width, f.height);
    this.grips.set(frame, grip);
    return grip;
  }
}
