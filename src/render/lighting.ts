// All the light on the surface, made and fed as one (8U Slice 7): what stands (surface.ts), the
// day's shadows, sky and falling snow (dayshade.ts), the night and its fires (firelight.ts) and
// houses on fire (housefire.ts).
import type Phaser from 'phaser';
import type { ClockView, GoodsView, WeatherView } from '../worker/index.ts';
import { DayShade } from './dayshade.ts';
import { Firelight } from './firelight.ts';
import { HouseFire, lightsOf } from './housefire.ts';
import type { ValleyScene } from './scene.ts';
import { Surface } from './surface.ts';
import type { WindowLayer } from './tile-window.ts';

export class Lighting {
  private readonly surface: Surface;
  private readonly day: DayShade;
  private readonly night: Firelight;
  private readonly houses: HouseFire;

  /** `standing` lists who and what throws a shadow of its own, in map px. */
  constructor(game: Phaser.Game, scene: ValleyScene, standing: () => { x: number; y: number }[]) {
    this.surface = new Surface(() => scene.surface);
    this.day = new DayShade(game, scene, this.surface, standing);
    this.night = new Firelight(game, scene, this.surface);
    this.houses = new HouseFire(game, scene);
  }

  get layers(): WindowLayer[] {
    return [this.surface, this.day, this.night, this.houses];
  }

  setMapSize(width: number, height: number): void {
    this.surface.setMapSize(width, height);
  }

  /** Chunks arrived. */
  touch(): void {
    this.surface.touch();
  }

  setLevel(z: number): void {
    for (const part of [this.day, this.night, this.houses]) part.setLevel(z);
  }

  set(view: GoodsView, sky: { clock: ClockView; weather: WeatherView }): void {
    this.night.set(view.fires, view.lit, sky.clock);
    this.night.setBurning(lightsOf(view.burning));
    this.houses.set(view.burning);
    this.day.set(sky.clock, sky.weather);
  }
}
