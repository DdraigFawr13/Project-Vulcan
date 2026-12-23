// The kept pictures of the people on the map: two who draw them (the villagers and the reeve) never
// take each other's, one shown is never let go, and time a frame bounds the drawing.
import { beforeAll, describe, expect, it } from 'vitest';
import { lookOf } from './folk/index.ts';
import { FolkPictures } from './folkpictures.ts';

type Scene = ConstructorParameters<typeof FolkPictures>[0];
type Image = Parameters<FolkPictures['show']>[0];

/** Phaser's textures as far as they are used: a name taken once is refused. */
function sceneOf() {
  const names = new Set<string>();
  const createCanvas = (key: string) => {
    if (names.has(key)) return null;
    names.add(key);
    return { context: { putImageData: () => {} }, refresh: () => {} };
  };
  const textures = { createCanvas, remove: (key: string) => names.delete(key) };
  return { names, scene: { textures } as unknown as Scene };
}
function imageOf() {
  const image = { key: '', flipX: false, origin: [0, 0] };
  const chain = {
    setTexture: (key: string) => ((image.key = key), chain),
    setVisible: () => chain,
    setFlipX: (on: boolean) => ((image.flipX = on), chain),
    setDisplayOrigin: (x: number, y: number) => ((image.origin = [x, y]), chain),
    get flipX() {
      return image.flipX;
    },
  };
  return { image, as: chain as unknown as Image };
}
const look = (id: number) =>
  lookOf({
    ...{ id, race: 'human', sex: 'f', age: 30, trade: '' },
    look: { hair: 'long', hairColour: '#5a3d28', dress: '#3f6d86' },
  });

beforeAll(() => {
  globalThis.ImageData ??= class {} as unknown as typeof ImageData;
});

describe('FolkPictures', () => {
  it('names no picture as another drawer of the same scene has', () => {
    const { scene, names } = sceneOf();
    const [villagers, reeve] = [new FolkPictures(scene), new FolkPictures(scene)];
    for (const id of [1, 2, 3]) villagers.show(imageOf().as, look(id), { facing: 's' }, true);
    const { image, as } = imageOf();
    expect(reeve.show(as, look(1), { facing: 's' }, true)).toBeDefined();
    expect(names.has(image.key)).toBe(true);
    expect(names.size).toBe(4);
  });

  it('mirrors the east side for the west without drawing it again', () => {
    const { scene, names } = sceneOf();
    const pictures = new FolkPictures(scene);
    const { image, as } = imageOf();
    const kept = pictures.show(as, look(1), { facing: 'e' }, true)!;
    const [east] = image.origin;
    pictures.show(as, look(1), { facing: 'w' }, true);
    expect(names.size).toBe(1);
    expect(image.flipX).toBe(true);
    expect(image.origin[0]).toBe(kept.w - east!);
  });

  it('lets old pictures go, but never one that shows', () => {
    const { scene, names } = sceneOf();
    const pictures = new FolkPictures(scene);
    const [held, moving] = [imageOf(), imageOf()];
    pictures.show(held.as, look(1), { facing: 's' }, true);
    for (let grown = 0; grown < 90; grown += 1)
      pictures.show(moving.as, { ...look(1), grown }, { facing: 'n' }, true);
    expect(names.size).toBeLessThanOrEqual(60);
    expect(names.has(held.image.key) && names.has(moving.image.key)).toBe(true);
    pictures.drop(held.as);
    pictures.drop(moving.as);
    pictures.keep(new Set());
    expect(names.size).toBe(0);
  });

  it('keeps a hurt on their own side when the picture is mirrored', () => {
    const { scene, names } = sceneOf();
    const pictures = new FolkPictures(scene);
    const { as } = imageOf();
    const hurt = (facing: 'e' | 'w', part: string) =>
      pictures.show(as, look(1), { facing, wounds: [{ part, shows: 'blood' }] }, true)!.key;
    // Facing west we see their left arm where facing east we see the right.
    expect(hurt('w', 'left-arm')).toBe(hurt('e', 'right-arm'));
    expect(hurt('w', 'right-arm')).not.toBe(hurt('e', 'right-arm'));
    expect(names.size).toBe(2);
  });

  it('keeps the picture while a coat only wears', () => {
    const { scene, names } = sceneOf();
    const pictures = new FolkPictures(scene);
    const { as } = imageOf();
    for (const left of [50, 49, 48]) {
      const coat = { art: 'cloak', look: 'plain', left } as const;
      pictures.show(as, look(1), { facing: 's', coat }, true);
    }
    expect(names.size).toBe(1);
  });
});
