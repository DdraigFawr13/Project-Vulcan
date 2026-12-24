// The people on the map (P2.1; drawn by code since 8U Slice 8, docs/MAP_PEOPLE.md): each in the skin,
// hair, hat and dress of their own face, as tall as their people and their years. Since P2.3 they
// walk: each snapshot moves them to the tile their row says, and on screen they walk there at the
// pace they really walked (trail.ts), facing the way they go and stepping, then stand. Those on one
// tile stand side by side (piles.ts). All of it is a picture choice, never game state.
import Phaser from 'phaser';
import type { CoatView, PersonView, WalkerView } from '../worker/index.ts';
import { lieAt } from './asleep.ts';
import { AtWork, type Dressed, type Seen } from './at-work.ts';
import { heightOf, lookOf, type Look, type Stance, type Wound } from './folk/index.ts';
import { FolkPictures, GROUND, rimmed } from './folkpictures.ts';
import { headingOf, stepAt, type Facing } from './gait.ts';
import { glintOn } from './magicsigns.ts';
import { pilesOf } from './piles.ts';
import { TALL, type Spot } from './spot.ts';
import { Trails, type TrailClock } from './trail.ts';
import { inSpan, viewOf } from './view.ts';

const TILE = 32;
/** Everyone's layer: over the features and the aura glow, under the selection marks. */
const DEPTH = 8;
/** A carried person lies a few pixels off their carrier. */
const CARRIED = { x: 4, y: 7 };
/** Within the layer the nearer are drawn over the farther: the lying under who stands by them, the
 * carried over their carrier. */
const [UNDER, OVER] = [-TILE / 2, 1];
/** Map px past the view's edge where people are still drawn. */
const SPARE = TILE * 2;
/** How long someone takes to step aside on a shared tile, in ms. */
const ASIDE = 120;

/** Not drawn on the map: the buried, and anyone away from the valley (P6.5). */
const hidden = (lying: string | undefined): boolean => lying === 'buried' || lying === 'away';

/** On the ground, hurt or dead: not one of those asleep, who may still be walking to bed. */
const isDown = (lying: string | undefined): boolean => !!lying && lying !== 'asleep';

/** The hurts of someone that show on the map, as their Health tab has them. */
const woundsOf = (w: WalkerView): Wound[] =>
  (w.health?.parts ?? []).flatMap(({ id, shows }) => (shows ? [{ part: id, shows }] : []));

interface Shown extends Dressed {
  body: Phaser.GameObjects.Image;
  view: PersonView;
  look: Look;
  facing: Facing;
  /** The side they last walked towards: they work facing it (V-194). */
  side: 'e' | 'w';
  walked: number;
  /** Where a carried person lies from their carrier's tile, in pixels. */
  off: { x: number; y: number };
  /** How tall they are drawn upright. */
  up: number;
  /** How far aside they stand on a tile others share. */
  aside: { x: number; y: number };
  /** Drawn lying asleep now (asleep.ts). */
  abed: boolean;
  /** Near enough to the view to be drawn. */
  near: boolean;
}

/** A person's lying state from the snapshot (P5.6, P5.8): down, dead, buried or asleep (and in
 * what), and carried. */
interface Lying {
  lying: WalkerView['lying'];
  bed: WalkerView['bed'];
  carried: number | undefined;
}

export class PeopleSprites {
  private people: PersonView[] = [];
  private shown = new Map<number, Shown>();
  private lying = new Map<number, Lying>();
  /** The coat each person wears on the map now (V-190), as the worker last said. */
  private coat = new Map<number, CoatView>();
  /** One coat everyone is drawn in, for the browser check (`vulcan:try-coat`). */
  private tried: CoatView | undefined;
  private z = 0;
  private readonly trails = new Trails();
  /** The hurts that show on each person. */
  private readonly wounds = new Map<number, Wound[]>();
  /** What each walker is seen doing (V-194), from the latest snapshot. */
  private readonly seen = new Map<number, Seen>();
  /** Made once the scene is: until then nobody is drawn. */
  private stage:
    { layer: Phaser.GameObjects.Layer; pictures: FolkPictures; work: AtWork } | undefined;

  private readonly scene: Phaser.Scene;
  private readonly clock: TrailClock;
  /** Whether the view is so far out that the overview draws people as dots instead. */
  private readonly far: () => boolean;

  constructor(game: Phaser.Game, scene: Phaser.Scene, clock: TrailClock, far: () => boolean) {
    [this.scene, this.clock, this.far] = [scene, clock, far];
    // The scene has no events until the game boots; people set before it has made its layers are
    // drawn once it has.
    game.events.once(Phaser.Core.Events.READY, () =>
      scene.events.once(Phaser.Scenes.Events.CREATE, () => {
        const layer = scene.add.layer().setDepth(DEPTH);
        this.stage = { layer, pictures: new FolkPictures(scene), work: new AtWork(scene) };
        this.draw();
        scene.events.on(Phaser.Scenes.Events.UPDATE, (_: number, delta: number) =>
          this.glide(delta),
        );
      }),
    );
  }

  set(people: readonly PersonView[]): void {
    this.people = people.map((p) => ({ ...p }));
    this.draw();
  }

  /** Where everyone stands now (each snapshot); a change of level redraws them. */
  move(walkers: readonly WalkerView[]): void {
    let level = false;
    this.trails.keep(new Set(walkers.map((w) => w.id)));
    for (const w of walkers) {
      // A change of level is a leap: they appear on the new level's tile at once.
      this.trails.note(w.id, this.clock.latest, w.x + w.z * 1000, w.y);
      this.seen.set(w.id, { act: w.act, held: w.held, load: w.load });
      if (w.coat) this.coat.set(w.id, w.coat);
      else this.coat.delete(w.id);
      this.wounds.set(w.id, woundsOf(w));
      const p = this.people.find((q) => q.id === w.id);
      if (!p) continue;
      if (p.z !== w.z) level = true;
      [p.x, p.y, p.z] = [w.x, w.y, w.z];
      const s = this.shown.get(w.id);
      if (s) glintOn(this.scene, s.box, w.cast, s.tall);
      const was = this.lying.get(w.id);
      const now = { lying: w.lying, bed: w.bed, carried: w.carried };
      if (was && JSON.stringify(was) === JSON.stringify(now)) continue;
      if (!was && !now.lying) continue;
      this.lying.set(w.id, now);
      if (s) this.restyle(s);
    }
    if (level) this.draw();
  }

  /** Draws everyone in `coat` (none: as the worker says again); returns how many are drawn in it. */
  tryCoat(coat: CoatView | undefined): number {
    this.tried = coat;
    const all = [...this.shown.values()];
    const drawn = all.filter((s) => this.pose(s, {}, true));
    return coat ? drawn.length : 0;
  }

  setLevel(z: number): void {
    this.z = z;
    this.draw();
  }

  /** Whoever is drawn at a point of the map, the nearest first; else who stands on its tile. */
  at(px: number, py: number): PersonView | undefined {
    // Of two as near, the later is drawn over the other.
    const under = [...this.shown.values()]
      .reverse()
      .filter((s) => s.box.visible && s.body.getBounds().contains(px, py))
      .sort((a, b) => b.box.depth - a.box.depth)[0];
    if (under) return under.view;
    const [x, y] = [Math.floor(px / TILE), Math.floor(py / TILE)];
    return this.people.find(
      (p) => p.x === x && p.y === y && p.z === this.z && !hidden(this.lying.get(p.id)?.lying),
    );
  }

  /** Where a person stands now (their tile and level), for the camera to find them. */
  place(id: number): { x: number; y: number; z: number } | undefined {
    const p = this.people.find((q) => q.id === id);
    return p && !hidden(this.lying.get(id)?.lying) ? { x: p.x, y: p.y, z: p.z } : undefined;
  }

  /** Everyone on the level on screen, where they are drawn now. */
  spots(): Spot[] {
    return [...this.shown.values()]
      .filter((s) => s.box.visible)
      .map((s) => ({
        id: s.view.id,
        name: s.view.name,
        flat: !!this.lying.get(s.view.id)?.lying,
        tall: s.tall,
        x: s.box.x - s.off.x + TILE / 2,
        y: s.box.y - s.off.y + TILE / 2,
      }));
  }

  private draw(): void {
    const { scene, stage } = this;
    if (!stage) return;
    const were = this.shown;
    this.shown = new Map();
    for (const s of were.values()) {
      stage.pictures.drop(s.body);
      s.box.destroy();
    }
    for (const p of this.people.filter((q) => q.z === this.z)) {
      const body = scene.add.image(GROUND.x, GROUND.y, '__DEFAULT').setVisible(false);
      const box = scene.add.container(p.x * TILE, p.y * TILE, [body]);
      stage.layer.add(box);
      const look = lookOf(p);
      const tall = TALL * heightOf(look);
      const { facing = 's', side = p.id % 2 ? 'w' : 'e' } = were.get(p.id) ?? {};
      const s: Shown = {
        ...{ id: p.id, view: p, look, box, body, walked: 0, abed: false, near: true },
        ...{ tall, up: tall, hold: { x: 0, y: 0 }, mirrored: false },
        ...{ facing, side },
        ...{ off: { x: 0, y: 0 }, aside: { x: 0, y: 0 } },
      };
      this.shown.set(p.id, s);
      this.restyle(s);
    }
    stage.pictures.keep(new Set(this.people.map((p) => p.id)));
    // As they stand now, so nobody blinks when the list changes.
    this.glide(0);
  }

  /** How someone lies or stands: the hurt and the dead turned on the ground, the
   * buried and those away not drawn, and a carried person over their carrier a few pixels off
   * (P5.6, P5.8). Sleepers stand here: `glide` lays them down once they have walked to bed. */
  private restyle(s: Shown): void {
    const st = this.lying.get(s.view.id);
    s.abed = false;
    s.off = st?.carried ? CARRIED : { x: 0, y: 0 };
    s.box.setVisible(!hidden(st?.lying));
    s.body.setCrop().setAngle(0).setPosition(GROUND.x, GROUND.y);
    if (st?.lying) this.stage?.work.clear(s);
    this.pose(s);
  }

  /** Lays a sleeper down where they are; true while they lie. The screen runs behind the world, so
   * someone still walking to bed there is drawn walking. */
  private sleeps(s: Shown, moving: boolean): boolean {
    const abed = this.lying.get(s.view.id)?.lying === 'asleep' && !moving;
    if (s.abed && !abed) this.restyle(s);
    else if (abed && !s.abed) {
      this.stage?.work.clear(s);
      [s.abed, s.walked, s.facing] = [true, 0, 's'];
    }
    return abed;
  }

  /** Each frame: draw everyone where the screen's clock finds them on their trail, facing the way
   * they go and stepping while they move, and those who stand on one tile side by side. */
  private glide(delta: number): void {
    const { stage, clock } = this;
    if (!stage) return;
    const far = this.far();
    stage.layer.setVisible(!far);
    stage.pictures.frame();
    stage.work.tick(delta / 1000, clock.paused);
    const now = clock.at(this.scene.game.loop.time);
    const view = viewOf(this.scene.cameras.main);
    const all = [...this.shown.values()].map((s) => {
      const d = this.trails.at(s.view.id, now);
      const at = d ? { x: d.x - s.view.z * 1000, y: d.y } : { x: s.view.x, y: s.view.y };
      return { s, d, at, moving: !!d?.moving };
    });
    const piles = pilesOf(
      all
        .filter(({ s, moving }) => !moving && !this.lying.get(s.id)?.lying)
        .map(({ s, at }) => ({ id: s.id, tile: `${at.x},${at.y}` })),
    );
    for (const { s, d, at, moving } of all) {
      // Someone carried goes where their carrier does.
      this.stand(s, at, piles.get(this.lying.get(s.id)?.carried ?? s.id), delta);
      s.near =
        !far &&
        inSpan(s.box.x, TILE, view.x - SPARE, view.x + view.w + SPARE) &&
        inSpan(s.box.y, TILE, view.y - SPARE, view.y + view.h + SPARE);
      this.act(s, moving ? d : undefined, delta);
    }
  }

  /** Puts someone on their tile, easing aside on one they share. */
  private stand(
    s: Shown,
    at: { x: number; y: number },
    aside: { x: number; y: number } = { x: 0, y: 0 },
    delta: number,
  ): void {
    // Redrawn (no time passed), they are where they were going.
    const t = delta ? Math.min(1, delta / ASIDE) : 1;
    s.aside.x += (aside.x - s.aside.x) * t;
    s.aside.y += (aside.y - s.aside.y) * t;
    if (Math.abs(aside.x - s.aside.x) + Math.abs(aside.y - s.aside.y) < 0.5) s.aside = { ...aside };
    s.box.setPosition(at.x * TILE + s.off.x + s.aside.x, at.y * TILE + s.off.y + s.aside.y);
    const st = this.lying.get(s.id);
    const depth = Math.round(s.box.y) + (st?.carried ? OVER : st?.lying ? UNDER : 0);
    if (s.box.depth !== depth) s.box.setDepth(depth);
  }

  /** What someone does where they are: lie, stand at work or walk on (`d`). */
  private act(s: Shown, d: { dx: number; dy: number } | undefined, delta: number): void {
    const work = this.stage?.work;
    const lying = this.lying.get(s.id)?.lying;
    if (this.sleeps(s, !!d) || isDown(lying)) {
      s.walked = 0;
      this.pose(s);
      return;
    }
    const seen = this.seen.get(s.id);
    if (!d) {
      // At work they face the side they came from, so the stroke lands on the work (V-194).
      if (seen?.act) s.facing = s.side;
      s.walked = 0;
      this.pose(s, work?.stance(s.id, seen));
      work?.draw(s, seen, s.facing);
      return;
    }
    s.facing = headingOf(d.dx, d.dy);
    if (d.dx) s.side = d.dx > 0 ? 'e' : 'w';
    s.walked += delta;
    // The screen runs behind the world: no stroke is drawn until they have walked there.
    const has = seen && { held: seen.held, load: seen.load };
    this.pose(s, work?.stance(s.id, has));
    work?.draw(s, has, s.facing);
  }

  /** The first person on the level on screen standing at work with `motion` (any motion when
   * none is named; `load` finds someone carrying one, `asleep` a sleeper), for the browser check. */
  working(motion?: string): Spot | undefined {
    const hit = [...this.shown.values()].find((s) => {
      if (motion === 'asleep') return s.box.visible && s.abed;
      if (motion === 'load') return s.box.visible && !!s.load?.visible;
      const act = this.seen.get(s.id)?.act;
      return s.box.visible && !!act && (!motion || act.motion === motion);
    });
    return hit && this.spots().find((p) => p.id === hit.id);
  }

  /** How many people on the level on screen carry a load or hold a tool (the browser check). */
  get carrying(): { loads: number; tools: number } {
    const shown = [...this.shown.values()].filter((s) => s.box.visible);
    return {
      loads: shown.filter((s) => s.load?.visible).length,
      tools: shown.filter((s) => s.hand?.visible).length,
    };
  }

  /** How many work bits are in the air (the browser check reads it). */
  get bits(): number {
    return this.stage?.work.bits ?? 0;
  }

  /** Draws someone as they are now, if anyone can see them (or `now` in any case); whether they
   * are drawn at all. */
  private pose(s: Shown, doing: Partial<Stance> = {}, now = false): boolean {
    if (!now && !s.near) return false;
    const st = this.lying.get(s.id);
    const down = st?.lying === 'dead' ? 'dead' : isDown(st?.lying) ? 'down' : undefined;
    const lying = s.abed ? (st?.bed ? 'bed' : 'asleep') : down;
    const kept = this.stage?.pictures.show(
      s.body,
      s.look,
      {
        ...doing,
        facing: lying ? 's' : s.facing,
        step: stepAt(s.walked),
        coat: this.tried ?? this.coat.get(s.id),
        lying,
        wounds: this.wounds.get(s.id),
        rim: rimmed(this.scene),
      },
      now,
    );
    if (!kept) return false;
    if (lying) {
      const lie = lieAt(s.abed ? (st?.bed ?? 'west') : 'east', kept.tall);
      s.body.setAngle(lie.angle).setPosition(lie.x, lie.y);
      if (lie.rows) s.body.setCrop(0, 0, kept.w, lie.rows);
      return true;
    }
    // Upright they are as tall as their picture; a walk's bob, or the kneeling they rose from, does
    // not count.
    if (!s.walked && !doing.kneel) s.up = kept.tall;
    s.tall = doing.kneel ? kept.tall : s.up;
    [s.hold, s.mirrored] = [kept.hand, s.body.flipX];
    return true;
  }
}
