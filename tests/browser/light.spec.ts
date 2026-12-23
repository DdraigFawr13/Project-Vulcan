import { expect, test, type Page } from '@playwright/test';
import { clearMap, mapDrawn, settle } from './helpers';

// The light on the map (8U Slice 7), at 390 px, paused. The snapshots on their way to the page are
// given an hour, fires and a house on fire of the test's own, and the picture is read back: night
// is darker than day, a fire in the dark lights the ground, and flames grow with their heat. Where
// light falls is light-math.test.ts; which house burns is burning.test.ts.
interface Sent {
  type: string;
  clock: { hour: number; dawn: number; dusk: number };
  walkers: { x: number; y: number }[];
  goods: { fires: object[]; lit: object[]; burning: object[] };
}
interface Set {
  hour: number;
  fire?: boolean;
  heat?: number;
}

/** The map's mean light (0 to 255) and its count of flame-coloured pixels under `set`. */
async function look(page: Page, set: Set) {
  await page.evaluate((s) => (window as unknown as { give(s: Set): void }).give(s), set);
  await mapDrawn(page);
  await mapDrawn(page);
  const { top, height } = await clearMap(page);
  const shot = await page.screenshot({ clip: { x: 0, y: top, width: 390, height } });
  return page.evaluate(
    async (png) => {
      const image = await createImageBitmap(await (await fetch(png)).blob());
      const g = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
      g.drawImage(image, 0, 0);
      const { data } = g.getImageData(0, 0, image.width, image.height);
      let [light, flames] = [0, 0];
      for (let i = 0; i < data.length; i += 4) {
        light += (data[i]! + data[i + 1]! + data[i + 2]!) / 3;
        if (data[i]! > 210 && data[i + 1]! < 170 && data[i + 2]! < 70) flames += 1;
      }
      return { light: light / (data.length / 4), flames };
    },
    `data:image/png;base64,${shot.toString('base64')}`,
  );
}

test('night falls, a fire lights it, and a house fire grows', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const Real = window.Worker;
    let [last, hand]: [Sent | undefined, ((e: MessageEvent) => void) | undefined] = [
      undefined,
      undefined,
    ];
    let set: Set | undefined;
    const send = (d: Sent) => {
      const at = d.walkers[0]!;
      const goods = { ...d.goods, fires: [] as object[], lit: [], burning: [] as object[] };
      if (set!.fire) goods.fires = [{ x: at.x, y: at.y, z: 0, radius: 4, banked: false }];
      if (set!.heat) goods.burning = [{ x: at.x - 2, y: at.y - 1, w: 5, h: 4, heat: set!.heat }];
      const clock = { ...d.clock, hour: set!.hour, dawn: 6, dusk: 18 };
      hand!(new MessageEvent('message', { data: { ...d, clock, goods } }));
    };
    Object.assign(window, {
      give(s: Set) {
        set = s;
        send(last!);
      },
      Worker: class extends Real {
        override set onmessage(f: (e: MessageEvent) => void) {
          super.onmessage = (e: MessageEvent<Sent>) => {
            // Only the test's own hours and fires are changed; before them the game is as it is.
            if (e.data.type !== 'snapshot') return f(e);
            [last, hand] = [e.data, f];
            if (!set) return f(e);
            send(last);
          };
        }
      },
    });
  });
  await settle(page, 'anvil', 1);
  const day = await look(page, { hour: 12 });
  const night = await look(page, { hour: 23 });
  const fire = await look(page, { hour: 23, fire: true });
  const caught = await look(page, { hour: 23, heat: 0.12 });
  const full = await look(page, { hour: 23, heat: 1 });
  await page.screenshot({ path: 'test-results/light-housefire.png' });
  expect(night.light).toBeLessThan(day.light * 0.5);
  expect(fire.light).toBeGreaterThan(night.light * 1.15);
  expect(caught.flames).toBeGreaterThan(night.flames);
  expect(full.flames).toBeGreaterThan(caught.flames * 3);
  expect(errors).toEqual([]);
});
