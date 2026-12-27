// Public surface of the render layer: boots Phaser with the valley scene and hands the page a
// small handle to feed it snapshots and drive the camera.
import Phaser from 'phaser';
import {
  TICKS_PER_SECOND,
  type AnimalView,
  type AuraView,
  type BuildView,
  type ChunkView,
  type FightView,
  type FloodLineView,
  type ClockView,
  type FindMark,
  type GoodsView,
  type PersonView,
  type RaidView,
  type ReeveView,
  type WalkerView,
  type WeatherView,
} from '../worker/index.ts';
import type { Cover } from './offview.ts';
import { BuildSprites } from './build.ts';
import { onScreen, watchForChecks } from './checks.ts';
import { pageHex } from './fade.ts';
import { Lighting } from './lighting.ts';
import { FurnitureSprites } from './furniture.ts';
import { FieldSprites } from './fields.ts';
import { BurialSprites } from './burial.ts';
import { ShaftSprites } from './shafts.ts';
import { GoodsSprites } from './goods.ts';
import { GreenSprites } from './green.ts';
import { TownMarks } from './townmarks.ts';
import { DarkMarks } from './darkmarks.ts';
import { FightMarks } from './fightmarks.ts';
import { LandMarks } from './landmarks.ts';
import { PeopleSprites } from './people.ts';
import { RaidSprites } from './raiders.ts';
import { ReeveSprite } from './reeve.ts';
import { WorkBars } from './progress.ts';
import { Bubbles } from './bubbles.ts';
import { Finder } from './finder.ts';
import { WildSprites } from './wild.ts';
import { WearLayer } from './wear.ts';
import { FloodLayer } from './flood.ts';
import { CanopyLayer } from './canopy.ts';
import { FlagLayer } from './flags.ts';
import { TrailClock } from './trail.ts';
import { thumbnailOf } from './thumbnail.ts';
import { TapMark, type Box, type Standing, type Tapped } from './tapped.ts';
import { TILE, ValleyScene, type Hover } from './scene.ts';

export type { Hover } from './scene.ts';
export type { Tapped } from './tapped.ts';

/** The snapshot's speed, hour and weather, for what the goods' lights and bars look like. */
interface Sky {
  rate: number;
  skipping: boolean;
  clock: ClockView;
  weather: WeatherView;
}

export interface Renderer {
  /** Sizes the map and opens the view on tile `on` (the band's green), or the middle without it. */
  setMapSize(width: number, height: number, on?: { x: number; y: number }): void;
  /** Draws changed chunks; ones that arrive before the scene is ready are held until it is. */
  applyChunks(chunks: readonly ChunkView[], floodLine?: FloodLineView): void;
  /** Draws the aura spots' glow (the snapshot's `aura`); a no-op while they are unchanged. */
  setAura(spots: readonly AuraView[]): void;
  zoomStep(direction: 1 | -1): void;
  /** Centres the view on a tile, below the bar; moves the camera only. */
  lookAt(x: number, y: number): void;
  /** Where the clear view's edge points to a surface tile off it; undefined while it is in view. */
  edge(x: number, y: number, over: Cover): { x: number; y: number; turn: number } | undefined;
  /** The page's bar covers the top `px` of the view; fitting and scrolling keep clear of it. */
  setInsets(top: number, bottom: number, shut: number): void;
  /** Shows level `z`: 0 the surface, 1 to 4 below. */
  setLevel(z: number): void;
  /** Finds a person: their tile and level now, or undefined if not drawn. */
  placeOf(id: number): { x: number; y: number; z: number } | undefined;
  /** Centres the view on a tile between the bar and a sheet covering the bottom `below` px,
   * coming in to 1x if zoomed farther out; moves the camera only. */
  focus(x: number, y: number, below: number): void;
  /** Rings a walking person at their feet, pulsing once if `pulse`; undefined clears it. */
  follow(id: number | undefined, pulse?: boolean): void;
  /** Rings and names everyone on the level on screen, or stops. */
  showNames(on: boolean): void;
  /** Draws the people on the level on screen (P2.1). */
  setPeople(people: readonly PersonView[]): void;
  /** The person drawn where the last tap fell on a tile of the level on screen, or standing on it. */
  personAt(x: number, y: number): PersonView | undefined;
  /** Draws the live animals (the snapshot's `animals`, when sent) on the surface (Bundle 2). */
  setAnimals(animals: readonly AnimalView[]): void;
  /** Marks the fight on the map and the blood fights left (P8 Slice 3 part 4); none clears. */
  setFight(view: FightView | undefined): void;
  /** The animal standing on a tile of the surface, if any: its id. */
  animalAt(x: number, y: number): number | undefined;
  /** The surface tile animal `id` stands on, if it is drawn. */
  animalPlace(id: number): { x: number; y: number } | undefined;
  /** Draws the lord's reeve and cart while in the valley; none clears them (6C). */
  setReeve(reeve: ReeveView | undefined): void;
  /** Draws raiders and their camp while they are in the valley (P8 Slice 5). */
  setRaid(raid: RaidView | undefined): void;
  /** Whose page a tap on a tile of the level on screen asks for: raiders or their camp, else the
   * reeve or his cart. */
  metAt(x: number, y: number): { type: 'reeve' } | { type: 'raid'; id: number } | undefined;
  /** Flags the found places (6W Slice 6). */
  setFinds(marks: readonly FindMark[]): void;
  /** Moves the people to where the latest snapshot (its tick and speed) stands them (P2.3); they
   * walk there a few game minutes behind, at the pace they really walked (trail.ts). */
  movePeople(
    walkers: readonly WalkerView[],
    at: { tick: number; rate: number; skipping: boolean },
  ): void;
  /** Draws the store, the items lying about and test marks (P2.4), the plans (P3.1) and the
   * furniture (P3.4); at night the firelight (P3.6), and the progress bars, which glide at the
   * snapshot's speed (a skip counts as the fastest). */
  setGoods(goods: GoodsView, sky: Sky): void;
  /** Draws the green and the names of planned houses (P3.7). */
  setBuild(view: BuildView): void;
  /** Outlines what was tapped in stitches, or clears the outline. */
  mark(what: Tapped | undefined): void;
  /** A small picture of what was tapped as it stands on the map, or of an item by its frame. */
  picture(of: Tapped | { frame: string }): HTMLCanvasElement | undefined;
  /** A small picture of the current view as a JPEG data URL, for the save list; '' if none. */
  thumbnail(): Promise<string>;
  /** Frames per second Phaser measured, for the debug readout. */
  fps(): number;
  destroy(): void;
}

export function startRenderer(
  parent: HTMLElement,
  hooks: {
    onHover(hover: Hover | undefined): void;
    onSelect(tile: { x: number; y: number }): void;
  },
): Renderer {
  const scene = new ValleyScene();
  scene.hover.onHover = hooks.onHover;
  scene.onSelect = hooks.onSelect;
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: pageHex(),
    pixelArt: true,
    scale: { mode: Phaser.Scale.RESIZE, width: parent.clientWidth, height: parent.clientHeight },
    // The page owns Space and the number keys (speed); Phaser only reads the pan keys.
    input: { keyboard: { capture: [] } },
    scene: [scene],
  });
  const l = layersOf(game, scene, parent);
  watchForChecks(l);
  return { ...viewHandle(l), ...peopleHandle(l), ...goodsHandle(l) };
}

/** The scene and every sprite layer drawn over it, made in drawing order. */
function layersOf(game: Phaser.Game, scene: ValleyScene, parent: HTMLElement) {
  const clock = new TrailClock();
  const people = new PeopleSprites(game, scene, clock, () => scene.window.far);
  const goods = new GoodsSprites(game, scene);
  const build = new BuildSprites(game, scene);
  const fields = new FieldSprites(game, scene);
  const shafts = new ShaftSprites(game, scene);
  const burial = new BurialSprites(game, scene);
  const furniture = new FurnitureSprites(game, scene);
  const green = new GreenSprites(game, scene);
  const marks = new TownMarks(game, scene, parent);
  const dark = new DarkMarks(game, scene, parent);
  const land = new LandMarks(game, scene, parent);
  const standing = () => [...people.spots().filter((s) => !s.flat), ...wild.spots()];
  const light = new Lighting(game, scene, standing);
  const bars = new WorkBars(game, scene);
  const wild = new WildSprites(game, scene, clock);
  const reeve = new ReeveSprite(game, scene, clock);
  const wear = new WearLayer(scene);
  const flood = new FloodLayer(scene);
  const canopy = new CanopyLayer(scene);
  const flags = new FlagLayer(game, scene);
  const raid = new RaidSprites(game, scene, clock);
  const placeOf = (what: Standing): Box | undefined => {
    if (what !== 'reeve' && 'raid' in what) return raid.standing(what.raid);
    if (what !== 'reeve') return wild.standing(what.animal);
    const at = reeve.standing();
    return at && { w: TILE, ...at };
  };
  const tapped = new TapMark(game, scene, placeOf, () => scene.window.far);
  scene.window.layers.push(wear, flood, canopy, wild, ...light.layers);
  scene.spots = () => people.spots();
  const finder = new Finder(game, scene, () => people.spots());
  const fight = new FightMarks(game, scene, parent, { people, animals: wild, raid });
  const bubbles = new Bubbles(game, scene, parent, () => people.spots());
  return {
    ...{ game, scene, parent, clock, people, goods, build, fields, shafts, burial, furniture },
    ...{ green, marks, dark, light, bars, wild, reeve, raid, wear, canopy, flags, finder, bubbles },
    ...{ flood, land, fight, tapped },
  };
}

type Layers = ReturnType<typeof layersOf>;

/** The map, the camera and the level on screen. */
function viewHandle(l: Layers) {
  const { game, scene, build, fields, light, wild, wear, flood, canopy, bubbles } = l;
  return {
    setMapSize: (width: number, height: number, on?: { x: number; y: number }) => {
      scene.setMapSize(width, height, on);
      build.setMapSize(width, height);
      fields.setMapSize(width);
      light.setMapSize(width, height);
      wild.setMapSize(width, height);
      wear.setMapSize();
      flood.setMapSize(width, height);
      canopy.setMapSize();
    },
    applyChunks: (chunks: readonly ChunkView[], floodLine?: FloodLineView) => {
      scene.applyChunks(chunks);
      build.applyChunks(chunks);
      wild.applyChunks(chunks);
      wear.applyChunks(chunks);
      flood.applyChunks(chunks);
      flood.setLine(floodLine);
      canopy.applyChunks(chunks);
      light.touch();
    },
    setAura: (spots: readonly AuraView[]) => scene.setAura(spots),
    zoomStep: (direction: 1 | -1) => scene.zoomStep(direction),
    lookAt: (x: number, y: number) => scene.controls?.lookAt((x + 0.5) * TILE, (y + 0.5) * TILE),
    edge: (x: number, y: number, over: Cover) =>
      scene.controls?.edge((x + 0.5) * TILE, (y + 0.5) * TILE, over),
    setInsets: (top: number, bottom: number, shut: number) => {
      scene.setInsets(top, bottom);
      scene.under = { bar: top, shut };
      bubbles.setInsets(top, bottom);
    },
    setLevel: (z: number) => {
      scene.setLevel(z);
      for (const layer of [l.people, l.goods, build, fields, l.shafts, l.burial, l.furniture])
        layer.setLevel(z);
      for (const layer of [
        l.green,
        l.marks,
        l.dark,
        l.land,
        light,
        l.bars,
        wild,
        l.reeve,
        l.raid,
        wear,
        flood,
        l.canopy,
        l.flags,
        l.fight,
      ])
        layer.setLevel(z);
    },
    focus: (x: number, y: number, below: number) =>
      scene.controls?.focus((x + 0.5) * TILE, (y + 0.5) * TILE, below),
    mark: (what: Tapped | undefined) => l.tapped.set(what),
    picture: (of: Tapped | { frame: string }) => l.tapped.picture(of),
    thumbnail: () => thumbnailOf(game),
    fps: () => game.loop.actualFps,
    destroy: () => game.destroy(true),
  };
}

/** The people and animals on screen, and finding them. */
function peopleHandle(l: Layers) {
  const { game, scene, parent, clock, people, wild, finder, bubbles } = l;
  return {
    placeOf: (id: number) => people.place(id),
    follow: (id: number | undefined, pulse?: boolean) => {
      finder.follow(id, pulse);
      bubbles.follow(id);
      // For the find check: the person's canvas px once the view is drawn.
      delete parent.dataset['found'];
      if (id !== undefined)
        game.events.once(Phaser.Core.Events.POST_RENDER, () => {
          const at = people.spots().find((s) => s.id === id);
          if (at) parent.dataset['found'] = onScreen(scene, at);
        });
    },
    showNames: (on: boolean) => finder.showNames(on),
    setPeople: (list: readonly PersonView[]) => people.set(list),
    personAt: (x: number, y: number) => {
      const { tap } = scene;
      const there = Math.floor(tap.x / TILE) === x && Math.floor(tap.y / TILE) === y;
      return there ? people.at(tap.x, tap.y) : people.at((x + 0.5) * TILE, (y + 0.5) * TILE);
    },
    movePeople: (
      walkers: readonly WalkerView[],
      at: { tick: number; rate: number; skipping: boolean },
    ) => {
      clock.seen(at.tick, at.rate, at.skipping);
      people.move(walkers);
      bubbles.setThoughts(walkers);
      finder.setNeeds(walkers);
    },
    setAnimals: (list: readonly AnimalView[]) => {
      wild.set(list);
      parent.dataset['animals'] = String(list.length);
    },
    animalAt: (x: number, y: number) => wild.at(x, y),
    animalPlace: (id: number) => wild.tileOf(id),
    setReeve: (view: ReeveView | undefined) => {
      l.reeve.set(view);
      parent.dataset['reeve'] = view ? '1' : '0';
    },
    setRaid: (view: RaidView | undefined) => {
      l.raid.set(view);
      parent.dataset['raid'] = `${view?.folk.length ?? 0},${view?.camps.length ?? 0}`;
    },
    metAt: (x: number, y: number) => {
      const raid = l.raid.at(x, y);
      if (raid !== undefined) return { type: 'raid' as const, id: raid };
      return l.reeve.at(x, y) ? { type: 'reeve' as const } : undefined;
    },
    setFight: (view: FightView | undefined) => l.fight.set(view),
  };
}

/** The goods, plans, buildings and fires each snapshot carries. */
function goodsHandle(l: Layers) {
  return {
    setGoods: (view: GoodsView, sky: Sky) => {
      l.parent.dataset['burning'] = String(view.burning.length);
      l.goods.set(view);
      l.build.setPlans(view.plans, view.lanes, view.ruins);
      l.fields.set(view.fields, view.landworks);
      l.scene.setFields(view.fields);
      l.shafts.set(view.shafts);
      l.burial.set(view);
      l.furniture.set(view.furniture);
      l.light.set(view, sky);
      l.bars.set(view.work, sky.skipping ? TICKS_PER_SECOND[3] : sky.rate);
      l.wild.setMiddens(view.middens);
    },
    setBuild: (view: BuildView) => {
      l.green.set(view);
      l.marks.set(view);
      l.dark.set(view);
      l.land.set(view);
    },
    setFinds: (marks: readonly FindMark[]) => l.flags.set(marks, l.parent),
  };
}
