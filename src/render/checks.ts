// What the browser checks ask of the map: each `vulcan:*` event on the page's `#game` finds or changes
// something drawn and writes what it saw to a `data-*` there. Views only (V-041).
import Phaser from 'phaser';
import type { CoatView } from '../worker/index.ts';
import type { DarkMarks } from './darkmarks.ts';
import type { PeopleSprites } from './people.ts';
import type { RaidSprites } from './raiders.ts';
import type { ReeveSprite } from './reeve.ts';
import type { ValleyScene } from './scene.ts';
import type { WildSprites } from './wild.ts';

interface Watched {
  game: Phaser.Game;
  scene: ValleyScene;
  parent: HTMLElement;
  people: PeopleSprites;
  wild: WildSprites;
  reeve: ReeveSprite;
  raid: RaidSprites;
  dark: DarkMarks;
}

/** Where a world point stands on screen, in canvas px, as "x,y". */
export function onScreen(scene: ValleyScene, at: { x: number; y: number }): string {
  const cam = scene.cameras.main;
  return [(at.x - cam.worldView.x) * cam.zoom, (at.y - cam.worldView.y) * cam.zoom]
    .map(Math.round)
    .join(',');
}

/** For the smoke: centres on a drawn animal, writes its canvas px to `data-animal-at` and map px
 * to `data-animal-map`; none drawn clears both. */
function watchAnimalFinder({ game, scene, parent, wild }: Watched): void {
  parent.addEventListener('vulcan:find-animal', (e) => {
    const kind = (e as CustomEvent<string | undefined>).detail;
    delete parent.dataset['animalAt'];
    delete parent.dataset['animalMap'];
    const first = wild.first(kind);
    if (!first) return;
    scene.controls?.lookAt(first.x, first.y);
    // The camera's view updates as a frame is drawn.
    game.events.once(Phaser.Core.Events.POST_RENDER, () => {
      const at = wild.first(kind) ?? first;
      parent.dataset['animalAt'] = onScreen(scene, at);
      parent.dataset['animalMap'] = `${at.x},${at.y}`;
    });
  });
}

/** For the lord's browser check: centres on the drawn reeve and writes his canvas px to
 * `data-reeve-at`; none drawn clears it. */
function watchReeveFinder({ game, scene, parent, reeve }: Watched): void {
  parent.addEventListener('vulcan:find-reeve', () => {
    delete parent.dataset['reeveAt'];
    const first = reeve.spot();
    if (!first) return;
    scene.controls?.lookAt(first.x, first.y);
    game.events.once(Phaser.Core.Events.POST_RENDER, () => {
      const at = reeve.spot();
      if (at) parent.dataset['reeveAt'] = onScreen(scene, at);
    });
  });
}

/** For the raid's browser check: centres on the first camp, else raider, and writes its canvas px to
 * `data-raid-at`; none drawn clears it. */
function watchRaidFinder({ game, scene, parent, raid }: Watched): void {
  parent.addEventListener('vulcan:find-raid', () => {
    delete parent.dataset['raidAt'];
    const at = raid.first();
    if (!at) return;
    scene.controls?.lookAt(at.x, at.y);
    game.events.once(Phaser.Core.Events.POST_RENDER, () => {
      parent.dataset['raidAt'] = onScreen(scene, at);
    });
  });
}

/** For the dark marks' check: centres on the first mark and writes its canvas px to
 * `data-dark-at`; none drawn clears it. */
function watchDarkFinder({ game, scene, parent, dark }: Watched): void {
  parent.addEventListener('vulcan:find-dark', () => {
    delete parent.dataset['darkAt'];
    const at = dark.first();
    if (!at) return;
    scene.controls?.lookAt(at.x, at.y);
    game.events.once(Phaser.Core.Events.POST_RENDER, () => {
      parent.dataset['darkAt'] = onScreen(scene, at);
    });
  });
}

/** Seen at work (V-194): centres on someone working with the named motion, then writes where
 * they stand, the bits in the air and how many hold a tool or a load (`data-*`). */
function watchWorkFinder({ game, scene, parent, people }: Watched): void {
  parent.addEventListener('vulcan:find-worker', (e) => {
    const motion = (e as CustomEvent<string | undefined>).detail;
    const first = people.working(motion);
    if (first) scene.controls?.lookAt(first.x, first.y);
    game.events.once(Phaser.Core.Events.POST_RENDER, () => {
      const now = people.working(motion);
      if (now) parent.dataset['workerAt'] = onScreen(scene, now);
      else delete parent.dataset['workerAt'];
      parent.dataset['bits'] = String(people.bits);
      parent.dataset['tools'] = String(people.carrying.tools);
      parent.dataset['loads'] = String(people.carrying.loads);
    });
  });
}

/** For the coats' check, which has no cold to wait for: dresses everyone in one coat (none: as the
 * worker says again) and writes how many are drawn in it to `data-coats`. */
function watchCoatTrial({ game, parent, people }: Watched): void {
  parent.addEventListener('vulcan:try-coat', (e) => {
    const coat = (e as CustomEvent<CoatView | undefined>).detail;
    game.events.once(Phaser.Core.Events.POST_RENDER, () => {
      parent.dataset['coats'] = String(people.tryCoat(coat));
    });
  });
}

export function watchForChecks(l: Watched): void {
  for (const watch of [
    ...[watchAnimalFinder, watchReeveFinder, watchDarkFinder, watchWorkFinder],
    ...[watchCoatTrial, watchRaidFinder],
  ])
    watch(l);
}
