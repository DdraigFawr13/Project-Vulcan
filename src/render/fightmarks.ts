// The fight on the map (P8 Slice 3 part 4, V-378 q1, taste board B): while a fight lasts, a dashed
// ring in rubric on bone round its ground, a small rubric mark over each foe, faced or not, an iron
// one over each who stands, hollow over one who came but will not strike, and the spells cast; a
// dotted bone trail ahead of each who runs to shelter; and the blood a fight drew, fading over the
// days it lies. The marks follow the drawn sprites, so they glide with them. Where and who come from
// the snapshot's `fight`; a view only, never a lever (V-041).
import Phaser from 'phaser';
import type { FightView } from '../worker/index.ts';
import { hashAt } from './frames.ts';
import { drawSpell } from './spellmarks.ts';
import { crownOf } from './spot.ts';
import { tokenColour } from './tokens.ts';

const TILE = 32;
/** The ring, marks and trails: over the people (8) and the night (8.6), under the dark marks. */
const DEPTH = 8.8;
/** Blood lies on the ground: over prints (1.8), under features (2). */
const BLOOD_DEPTH = 1.9;
/** A fight's ring stays this long (real ms), fading, after its last foe leaves the view: a stand
 * often breaks off and closes again a game minute later (one valley-year in Smoke, 2026-12-22, saw
 * 54 fights of 1 to 2 minutes on one day), which would flicker. */
const LINGER_MS = 1500;
/** The ring's dashes round its edge, every other one drawn. */
const SEGMENTS = 48;

/** A drawn sprite: the middle of its tile now, in map px. */
export interface Drawn {
  id: number;
  x: number;
  y: number;
  tall?: number;
}

/** Where to draw one in the fight: on its sprite if drawn, else the middle of its tile. */
function placed(t: { id: number; x: number; y: number }, drawn: Map<number, Drawn>): Drawn {
  return drawn.get(t.id) ?? { id: t.id, x: (t.x + 0.5) * TILE, y: (t.y + 0.5) * TILE };
}

/** The ring's middle and half-widths round the foes and those who stand, a tile clear of each. */
export function ringOf(points: readonly { x: number; y: number; tall?: number }[]): {
  x: number;
  y: number;
  rx: number;
  ry: number;
} {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  // A beast far bigger than a tile needs a ring round its body.
  const great = Math.max(0, ...points.map((p) => p.tall ?? 0).filter((t) => t > 2 * TILE));
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return {
    x: (x0 + x1) / 2,
    y: (y0 + y1) / 2,
    rx: Math.max(1.5 * TILE, (x1 - x0) / 2 + Math.max(1.2 * TILE, great * 1.1)),
    ry: Math.max(1.2 * TILE, (y1 - y0) / 2 + Math.max(TILE, great * 0.6)),
  };
}

export class FightMarks {
  private view: FightView | undefined;
  private z = 0;
  private marks: Phaser.GameObjects.Graphics | undefined;
  private blood: Phaser.GameObjects.Graphics | undefined;
  private bloodKey = '';
  /** The last view with a foe, and ms since: drawn fading for LINGER_MS. */
  private held: FightView | undefined;
  private since = LINGER_MS;
  private readonly parent: HTMLElement;
  private readonly people: () => Drawn[];
  private readonly foes: () => Drawn[];

  constructor(
    game: Phaser.Game,
    scene: Phaser.Scene,
    parent: HTMLElement,
    drawn: Record<'people' | 'animals' | 'raid', { spots(): Drawn[] }>,
  ) {
    this.parent = parent;
    this.people = () => drawn.people.spots();
    this.foes = () => [...drawn.animals.spots(), ...drawn.raid.spots()];
    game.events.once(Phaser.Core.Events.READY, () =>
      scene.events.once(Phaser.Scenes.Events.CREATE, () => {
        this.marks = scene.add.graphics().setDepth(DEPTH);
        this.blood = scene.add.graphics().setDepth(BLOOD_DEPTH);
        this.drawBlood();
        scene.events.on(Phaser.Scenes.Events.UPDATE, (_: number, delta: number) =>
          this.frame(delta),
        );
      }),
    );
  }

  set(view: FightView | undefined): void {
    this.view = view;
    if (view?.foes.length) [this.held, this.since] = [view, 0];
    // For the browser check: who the fight marks now, and the blood lying.
    this.parent.dataset['fight'] = view
      ? `${view.foes.length},${view.stand.length},${view.run.length}`
      : '0,0,0';
    this.parent.dataset['about'] = `${view?.about.length ?? 0},${view?.aside.length ?? 0}`;
    this.parent.dataset['spells'] = (view?.spells ?? []).map((s) => s.does).join(',');
    this.parent.dataset['blood'] = String(view?.blood.length ?? 0);
    this.drawBlood();
  }

  setLevel(z: number): void {
    this.z = z;
    this.bloodKey = '';
    this.drawBlood();
  }

  private frame(delta: number): void {
    const g = this.marks;
    if (!g) return;
    g.clear();
    this.since += delta;
    const live = !!this.view?.foes.length;
    const v = live || this.since >= LINGER_MS ? this.view : this.held;
    if (!v || this.z !== 0) return;
    g.setAlpha(live || v === this.view ? 1 : 1 - this.since / LINGER_MS);
    const people = new Map(this.people().map((d) => [d.id, d]));
    const abroad = new Map(this.foes().map((d) => [d.id, d]));
    const foes = v.foes.map((f) => placed(f, abroad));
    const stand = v.stand.map((s) => placed(s, people));
    // Foes abroad are those of now, also while the last fight's marks fade.
    const about = (this.view?.about ?? []).map((f) => placed(f, abroad));
    const aside = v.aside.map((p) => placed(p, people));
    marksOf(g, { foes, stand, about, aside, ways: v.run.map((r) => r.way) });
    if (live) spellsOf(g, v.spells, foes, stand);
  }

  /** The blood, redrawn only when it changes. */
  private drawBlood(): void {
    const g = this.blood;
    if (!g) return;
    const list = this.z === 0 ? (this.view?.blood ?? []) : [];
    const key = JSON.stringify(list);
    if (key === this.bloodKey) return;
    this.bloodKey = key;
    g.clear();
    const red = tokenColour('--blood', '#6e1410');
    for (const b of list) splash(g, b, red);
  }
}

/** The ring, the runners' trails, and a mark over each foe and each who came. */
function marksOf(
  g: Phaser.GameObjects.Graphics,
  on: Record<'foes' | 'stand' | 'about' | 'aside', Drawn[]> & { ways: [number, number][][] },
) {
  const ink = tokenColour('--map-dark', '#1a110b');
  const bone = tokenColour('--map-bone', '#efe2c2');
  const rubric = tokenColour('--map-red', '#8e2f22');
  const iron = tokenColour('--map-iron', '#5c5e5e');
  for (const way of on.ways) trail(g, way, bone, ink);
  if (on.foes.length) dashedRing(g, ringOf([...on.foes, ...on.stand]), bone, rubric);
  // Over a great beast's back, not in its belly.
  for (const f of [...on.foes, ...on.about])
    foeMark(g, f.x, f.tall ? crownOf(f) - 8 : f.y - TILE * 0.7, rubric, ink);
  for (const s of on.stand) standMark(g, s.x, crownOf(s) - 2, iron, ink);
  for (const s of on.aside) asideMark(g, s.x, crownOf(s) - 2, bone, ink);
}

/** The spells of the last round, each from its caster to the foe it was cast at. */
function spellsOf(
  g: Phaser.GameObjects.Graphics,
  spells: FightView['spells'],
  foes: Drawn[],
  stand: Drawn[],
) {
  if (!spells.length) return;
  const ink = tokenColour('--map-dark', '#1a110b');
  const bone = tokenColour('--map-bone', '#efe2c2');
  const red = tokenColour('--map-red', '#8e2f22');
  const ember = tokenColour('--map-ember', '#c8743a');
  const hide = tokenColour('--map-hide', '#8a6a45');
  for (const s of spells) {
    const by = stand.find((p) => p.id === s.by);
    const on = foes.find((f) => f.id === s.on) ?? foes[0];
    if (by && on) drawSpell(g, s.does, by, on, { ink, bone, ember, hide, red });
  }
}

/** A dashed ellipse: a wide bone line under a narrow rubric one, every other dash drawn. */
function dashedRing(
  g: Phaser.GameObjects.Graphics,
  r: { x: number; y: number; rx: number; ry: number },
  bone: number,
  rubric: number,
) {
  const at = (i: number) => {
    const a = (i / SEGMENTS) * Math.PI * 2;
    return [r.x + r.rx * Math.cos(a), r.y + r.ry * Math.sin(a)] as const;
  };
  for (const [w, c] of [
    [5, bone],
    [3, rubric],
  ] as const) {
    g.lineStyle(w, c, 1);
    for (let i = 0; i < SEGMENTS; i += 2) {
      const [ax, ay] = at(i);
      const [bx, by] = at(i + 1);
      g.lineBetween(ax, ay, bx, by);
    }
  }
}

/** A small rubric point-down mark over a foe's head. */
function foeMark(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  rubric: number,
  ink: number,
) {
  g.fillStyle(ink, 1).fillTriangle(x - 6, y - 7, x + 6, y - 7, x, y + 1);
  g.fillStyle(rubric, 1).fillTriangle(x - 4.5, y - 6, x + 4.5, y - 6, x, y - 0.5);
}

/** A small iron plate over the head of one who stands. */
function standMark(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  iron: number,
  ink: number,
) {
  g.fillStyle(ink, 1).fillRect(x - 5, y - 5, 10, 8);
  g.fillStyle(iron, 1).fillRect(x - 4, y - 4, 8, 6);
}

/** The same plate, hollow: they came, but will not strike. */
function asideMark(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  bone: number,
  ink: number,
) {
  g.lineStyle(4, ink, 1).strokeRect(x - 4, y - 4, 8, 6);
  g.lineStyle(2, bone, 1).strokeRect(x - 4, y - 4, 8, 6);
}

/** Bone dots along a runner's way: at each tile's middle and halfway between. */
function trail(
  g: Phaser.GameObjects.Graphics,
  way: readonly [number, number][],
  bone: number,
  ink: number,
) {
  const mid = way.map(([x, y]) => [(x + 0.5) * TILE, (y + 0.5) * TILE] as const);
  const dots = mid.flatMap((p, i) => {
    const next = mid[i + 1];
    return next ? [p, [(p[0] + next[0]) / 2, (p[1] + next[1]) / 2] as const] : [p];
  });
  for (const [x, y] of dots) {
    g.fillStyle(ink, 0.6).fillCircle(x, y, 2.4);
    g.fillStyle(bone, 0.9).fillCircle(x, y, 1.6);
  }
}

/** Blood where a fight was: two drops a wound, up to eight, spread by the tile's hash, fading. */
function splash(
  g: Phaser.GameObjects.Graphics,
  b: { x: number; y: number; drops: number; age: number },
  red: number,
) {
  const n = Math.min(8, 2 * b.drops);
  const alpha = 0.9 * (1 - b.age) + 0.1;
  for (let i = 0; i < n; i++) {
    const h = hashAt(b.x * 8 + i, b.y * 8 - i);
    const dx = ((h & 0xff) / 255 - 0.5) * TILE * 0.9;
    const dy = (((h >>> 8) & 0xff) / 255 - 0.5) * TILE * 0.7;
    const r = 1.5 + ((h >>> 16) % 3);
    g.fillStyle(red, alpha).fillCircle((b.x + 0.5) * TILE + dx, (b.y + 0.5) * TILE + dy, r);
  }
}
