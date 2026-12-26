import { expect, test, type Page } from '@playwright/test';
import {
  beadSides,
  chooseWork,
  clearMap,
  clickMap,
  openLaw,
  openSheet,
  phoneRules,
  settle,
  skipOnce,
  unfold,
} from './helpers';

// The phone sheets on one settled valley (smoke/2, test mode on), one page for the whole file
// (audit 2026-11-18 F2): each check used to settle its own world, about 5 s of boot apiece. The
// checks run in order on the same game, so the ones that only read come first and the ones that
// skip time, hurt or sicken someone come last. Every lever here is a level, a row or a law, never
// an order to one person or tile (V-041). The smoke (smoke.spec.ts) keeps boot, save and reload.
test.describe.configure({ mode: 'serial', timeout: 90_000 });

let page: Page;
const errors: string[] = [];
const panel = () => page.getByTestId('panel');
const more = (sheet: string) => openSheet(page, sheet);

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await settle(page, 'smoke', 2);
});
test.afterAll(() => page.close());

test('the person sheet shows what they wear', async () => {
  // 5B Bundle 5: the Needs tab lists Wearing, a row per garment, read-only.
  await page.locator('.pslot').first().click();
  await panel().getByRole('button', { name: 'Needs' }).click();
  const rows = panel().getByTestId('wearing-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('Everyday');
  await expect(rows.first()).toContainText(/Wool tunic, plain/);
  await expect(rows.first()).toContainText(/came with them · worn \d+% · warms 2°/);
  await expect(rows.last()).toContainText('Outer');
  await expect(rows.last()).toContainText(/Wool cloak, plain/);
  await expect(rows.last()).toContainText(/worn \d+% · warms 4° outdoors/);
  await panel().getByRole('button', { name: 'Skills' }).click();
  await expect(panel()).toContainText('Trade:');
  await panel().getByRole('button', { name: 'Work' }).click();
  await expect(panel()).toContainText('Felling');
  expect(await phoneRules(page)).toEqual([]);
});

test('the Goods page has a row for each good, and a level is a ledger line', async () => {
  await more('stock');
  const p = panel();
  // P2.4: asking for plenty of wood is a ledger line, with no order to anyone.
  const good = (id: string) => p.getByTestId(`stock-${id}`);
  const kept = (id: string) => good(id).locator('[data-have]');
  await expect(kept('logs')).toHaveText(/^\d+ of 50/);
  await good('logs').getByRole('button', { name: 'Plenty (200)' }).click();
  await expect(kept('logs')).toHaveText(/^\d+ of 200/);
  await expect(good('firewood')).toContainText('Firewood');
  await expect(kept('firewood')).toHaveText(/^\d+ of 20/);
  await expect(good('firewood').getByRole('button', { name: 'Plenty (60)' })).toBeVisible();
  for (const plate of ['Iron ingots', 'Copper ingots', 'Tin ingots', 'Bronze ingots'])
    await expect(p).toContainText(plate);
  // A name unfolds what the good waits on, where it lies and what goes into it.
  await expect(good('iron-ingot').getByText(/ iron ore in the store\./)).toBeHidden();
  for (const id of ['iron-ingot', 'stone', 'clothes', 'candles', 'flour', 'herbs'])
    await unfold(good(id));
  await expect(good('iron-ingot').getByText(/ iron ore in the store\./)).toBeVisible();
  await expect(good('stone')).toContainText('comes up as stone.');
  await expect(p).not.toContainText('join this sheet when quarrying');
  await expect(kept('seed')).toHaveText(/^\d+ of 100/);
  await expect(good('seed').getByRole('button', { name: 'Plenty (200)' })).toBeVisible();
  // 5B Bundle 5: Clothes lists the spares and what is held to make more.
  const clothes = good('clothes');
  await expect(kept('clothes')).toHaveText(/^\d+ of \d+/);
  await expect(clothes.getByRole('button', { name: 'Some (3)' })).toBeVisible();
  for (const kind of ['everyday', 'outer'])
    await expect(clothes.locator('[data-clothes]')).toContainText(kind);
  await expect(clothes.locator('[data-clothes]')).toContainText(/to make them: .*flax/);
  // P5.13: Candles, three levels and a stores line.
  const candles = good('candles');
  await expect(kept('candles')).toHaveText(/^\d+ of \d+/);
  await expect(candles).toContainText('in store');
  await expect(candles).toContainText('To make more:');
  await expect(candles.locator('.bead')).toHaveCount(3);
  // 5B Bundle 4 and 5A Bundle 6: Flour and Herbs (the gathering is the colonists' own).
  await expect(good('flour')).toContainText(/flour/i);
  await expect(good('herbs')).toContainText(/herbs/i);
  for (const plate of ['stock-clothes', 'stock-candles']) {
    await p.getByTestId(plate).scrollIntoViewIfNeeded();
    expect(await phoneRules(page)).toEqual([]);
  }
  await openSheet(page, 'ledger');
  await expect(p).toContainText('The colony now wants plenty of wood.');
});

test('People by work: the day strip, a word for each trade, and threads that are ledger lines', async () => {
  await more('work');
  const p = panel();
  await expect(p).toContainText("The colony's day");
  await expect(p.locator('[data-day]')).toHaveCount(0);
  // P5.13: the day strip names the hours worked indoors by light.
  await expect(p.locator('.legend')).toContainText('indoors by light');
  await expect(p.locator('.legend')).toContainText('work in daylight');
  await expect(p.locator('.day')).toHaveAttribute('aria-label', /daylight \d\d:\d\d to \d\d:\d\d/);
  await expect(p.locator('.day i')).toHaveCount(96);
  // 5B Bundle 4: Mill is one word, with its kinds of work under it.
  await chooseWork(page, 'Mill');
  await expect(p.locator('.jobunder button')).toHaveText(['All', 'Milling', 'Baking']);
  // Bundle 2 (V-071): "All" sets every kind of work under a trade, one priority each.
  await chooseWork(page, 'Land');
  const row = p.locator('.folkrow').first();
  const who = await row.getAttribute('data-person');
  await row.getByRole('button', { name: /^Land for .+: second$/ }).click();
  for (const job of ['farm', 'forage']) {
    await chooseWork(page, 'Land', job);
    await expect(
      p.locator(`.folkrow[data-person="${who}"]`).getByRole('button', { name: /: second$/ }),
    ).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(p.locator('.jobunder [data-job="farm"]')).toHaveText('Farming');
  // Everyone is listed, the best at it first, and a name says how far they can go.
  await chooseWork(page, 'Wood', 'carpentry');
  await expect(p.locator('.folkrow')).toHaveCount(5);
  await expect(p.locator('.folkrow .tname').first()).toHaveAttribute(
    'aria-label',
    /, crafting \d+, can reach \d+$/,
  );
  const skills = await p.locator('.folkrow small').allInnerTexts();
  const levels = skills.map((t) => Number(/\d+$/.exec(t)![0]));
  expect(levels).toEqual([...levels].sort((a, b) => b - a));
  // A kind of work standing alone (Food, Care) has no words under it.
  await chooseWork(page, 'Food');
  await expect(p.locator('.jobunder')).toHaveCount(0);
  await expect(p.locator('.folkrow').first()).toContainText(/cooking \d+/);
  await chooseWork(page, 'Care');
  await expect(p.locator('.jobunder')).toHaveCount(0);
  await expect(p.getByTestId('care-note')).toContainText('Binding a bleeding wound');
  await chooseWork(page, 'Tending');
  await expect(p.locator('.folkrow').first()).toContainText('no skill needed');
  const sides = await beadSides(page);
  expect(sides).toHaveLength(5 * 4);
  expect(Math.min(...sides)).toBeGreaterThanOrEqual(44);
  expect(await phoneRules(page)).toEqual([]);
  // Scrolled to its foot, the sheet keeps its title and ✕ in view.
  await p.evaluate((el) => (el.scrollTop = el.scrollHeight));
  const sheet = (await p.boundingBox())!;
  const close = (await p.getByRole('button', { name: 'Close panel' }).boundingBox())!;
  expect(close.y).toBeGreaterThanOrEqual(sheet.y);
  expect(close.y + close.height).toBeLessThanOrEqual(sheet.y + sheet.height);
  await chooseWork(page, 'Hauling');
  await p
    .getByRole('button', { name: /^Hauling for .+: second$/ })
    .first()
    .click();
  await openSheet(page, 'ledger');
  await expect(p).toContainText(/ now puts hauling second\./);
});

test('the Building page and the Laws page are levels and laws, 44 px each', async () => {
  await more('build');
  const p = panel();
  const fields = p.getByTestId('build-fields');
  await expect(fields).toContainText('Fields');
  for (const kind of ['fields', 'houses', 'pastures']) await unfold(p.getByTestId(`build-${kind}`));
  await expect(p.getByTestId('build-field-need')).toContainText('tiles of crops');
  const houses = p.getByTestId('build-houses');
  await expect(houses).toContainText('Houses');
  await expect(p.getByTestId('build-need')).toContainText('Beds:');
  await expect(p.getByTestId('build-pasture-need')).toContainText('Need:');
  const at = (level: string) => houses.getByRole('button', { name: `Houses: ${level}` });
  await expect(at('first')).toHaveAttribute('aria-pressed', 'true');
  await at('second').click();
  await expect(at('second')).toHaveAttribute('aria-pressed', 'true');
  expect(await phoneRules(page)).toEqual([]);
  // P5.9, P6.5: the Laws page has a line for every law, each opening a page of its own. The Strangers law
  // is Those in need from the start (V-117); it names no stranger and admits no one. 6B adds
  // the Hearths law, Steady by custom, the Feasts law (faith.spec.ts opens it) and the
  // Apprentices law (V-189), 6C the New Ways law (discover.spec.ts opens it) and 6D the Town
  // ways law (V-246), 6E the Killing law, Blood price from the start (V-256), and the Strange ways
  // law's row (V-263), and the dead law's row (V-344), and P8 the Militia law (V-384)
  // and the Tribute law, with the Land law's missing row (V-432).
  await more('laws');
  await expect(p.locator('.lawfold')).toHaveCount(16);
  const line = (law: string) => p.locator(`.lawfold[data-law="${law}"]`);
  await expect(line('killing')).toContainText('Blood price');
  await expect(line('dead')).toHaveCount(1);
  await expect(line('town-ways')).toHaveCount(1);
  await expect(line('hearths')).toContainText('Steady');
  await expect(p.getByRole('group', { name: 'Work hours law' })).toHaveCount(0);
  expect(await phoneRules(page)).toEqual([]);
  await openLaw(page, 'strangers');
  await expect(p.locator('h2')).toHaveText('Strangers');
  const strangers = p.getByRole('group', { name: 'Strangers law' }).getByRole('button');
  await expect(strangers).toHaveText(['Open door', 'Those in need', 'Closed']);
  await expect(strangers.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(p).toContainText('If the band is split, the law decides');
  await strangers.nth(2).click();
  await expect(strangers.nth(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(p).toContainText('Set to Closed on');
  await expect(p.getByTestId('law-came')).toBeVisible(); // what came of it (V-395)
  await openLaw(page, 'work hours');
  await expect(p.getByRole('group', { name: 'Strangers law' })).toHaveCount(0);
  const hours = p.getByRole('group', { name: 'Work hours law' }).getByRole('button');
  expect(await hours.count()).toBeGreaterThanOrEqual(3);
  await expect(p).toContainText('Work from 08:00 to 16:00; in winter 09:00 to 15:00.');
  expect(await phoneRules(page)).toEqual([]);
  // P6.5: Short rations is answered by everyone, and the law's line carries the tally.
  const rations = p.getByRole('group', { name: 'Rations law' });
  await openLaw(page, 'rations');
  await rations.getByRole('button', { name: 'Short rations' }).click();
  await expect(p).toContainText("The band's answers");
  await expect(p).toContainText('days for everyone at full plates');
  expect(await phoneRules(page)).toEqual([]);
  await p.getByTestId('all-laws').click();
  await expect(line('rations')).toContainText(/obey|grumble|refuse/);
  expect(await phoneRules(page)).toEqual([]);
  // Back from a law, the list stands where it was left (on a short screen, where it scrolls).
  await page.setViewportSize({ width: 390, height: 520 });
  await p.locator('.lawfold').last().scrollIntoViewIfNeeded();
  const down = await p.evaluate((e) => e.scrollTop);
  expect(down).toBeGreaterThan(0);
  await p.locator('.lawfold').last().click();
  await expect(p.getByTestId('all-laws')).toBeInViewport();
  await p.getByTestId('all-laws').click();
  expect(await p.evaluate((e) => e.scrollTop)).toBe(down);
  await page.setViewportSize({ width: 390, height: 844 });
  // Back to the custom, so the later tests' valley runs at full plates: nobody answers it.
  await openLaw(page, 'rations');
  await rations.getByRole('button', { name: 'Full plates' }).click();
  await p.getByTestId('all-laws').click();
  await expect(line('rations')).toContainText('Full plates');
  await expect(line('rations')).not.toContainText(/obey|grumble|refuse/);
  await openSheet(page, 'ledger');
  await expect(p).toContainText(/ now puts Houses second\./);
});

test('the Saves die fills the seed box with two words and starts nothing (6W Slice 1)', async () => {
  await more('saves');
  const form = panel().getByRole('form', { name: 'New game' });
  const box = form.getByRole('textbox', { name: 'Seed' });
  await expect(box).toHaveValue('smoke');
  const url = page.url();
  // The die sits between the seed box and New game.
  expect(
    await form
      .locator('> *')
      .evaluateAll((all) =>
        all.map((e) => e.tagName + (e.getAttribute('aria-label') ?? e.textContent)),
      ),
  ).toEqual(['INPUTSeed', 'BUTTONRoll a new seed', 'BUTTONNew game']);
  await form.getByRole('button', { name: 'Roll a new seed' }).click();
  await expect(box).toHaveValue(/^[a-z]+-[a-z]+$/);
  expect(page.url()).toBe(url);
  expect(await phoneRules(page)).toEqual([]);
  await page.getByRole('button', { name: 'Close panel' }).click();
});

test('wanting iron plans a shaft or adit the alert shows, and the plan can be sent back once', async () => {
  test.setTimeout(150_000);
  const p = panel();
  await more('stock');
  await p.getByTestId('stock-iron-ingot').getByRole('button', { name: 'Some (10)' }).click();
  // Ores are hidden (V-215): test mode's tool marks the nearest iron seam found, from any tile.
  await p.getByRole('button', { name: 'Close panel' }).click();
  // A tile off to one side of the green, clear of the band.
  await clickMap(page, 120, 120);
  await p.getByRole('button', { name: 'Find an iron seam' }).click();
  // The plan is a notable line, so Skip stops paused on it, before a miner takes it up. Worn tools
  // may plan copper and tin shafts first, so skip until iron's is in the Alerts sheet (another
  // alert on the same tick can take the alert line, as it did in CI).
  const ironPlan = p.locator('[data-line]').filter({
    hasText:
      /planned (a shaft for iron beside|an adit for iron into the rock face at) the rust seam/,
  });
  // The open Alerts page takes each new alert at its top (blind playtest, item 7).
  const planned = async () => (await ironPlan.count()) > 0;
  // The order's answer redraws the tile's page, so it is closed until the news under it is reached.
  await expect(async () => {
    await page.keyboard.press('Escape');
    await page.getByTestId('alert').click({ timeout: 1000 });
  }).toPass({ timeout: 20_000 });
  for (let skips = 0; skips < 20 && !(await planned()); skips++) await skipOnce(page);
  // A seam in a deep face gets an adit, with stairs and no ladder (V-307); any other a shaft.
  const adit = (await ironPlan.first().textContent())!.includes('an adit');
  await ironPlan.first().getByTestId('alert-show').click();
  // Show centres the tile in the clear part of the map.
  await clickMap(page, 0, 0);
  if (adit) {
    await expect(p).toContainText('Adit, planned');
    await expect(p).toContainText('an adit driven in at the face, down by stairs to level');
    await expect(p).not.toContainText('for the ladder');
  } else {
    await expect(p).toContainText('Shaft, planned');
    await expect(p).toContainText('a shaft with a ladder, down to level');
    await expect(p).toContainText('2 logs for the ladder');
  }
  await expect(p).toContainText('A plan can be sent back once');
  await p.getByTestId('send-back-shaft').click();
  await expect(p.getByTestId('send-back-shaft')).toBeHidden();
  await openSheet(page, 'ledger');
  await expect(p).toContainText('The shaft plan for iron was sent back');
});

test('days on, a pasture is laid out with its reason, Herding joins Work, and Yesterday has figures', async () => {
  test.setTimeout(150_000);
  await more('build');
  // Skip stops on every notable line; the pasture's plan comes on day 10 or so on this seed.
  const planned = panel().getByTestId('build-pasture');
  for (let skips = 0; skips < 30 && !(await planned.count()); skips++) await skipOnce(page);
  await unfold(panel().getByTestId('build-pastures'));
  await expect(planned).toContainText(/pasture/i);
  await expect(panel().getByTestId('send-back-pasture')).toBeVisible();
  // 5A Bundle 3 and 6: with the flock come the Herding row under Land and its watch note.
  await more('work');
  await chooseWork(page, 'Land', 'herd');
  await expect(panel().locator('.folkrow').first()).toContainText(/\d/);
  await expect(panel().getByTestId('watch-note')).toContainText('Herding also keeps watch');
  // P2.9: the sheet says what they are doing; the book → Yesterday opens the dawn page.
  await page.keyboard.press('Escape');
  await page.locator('.pslot').first().click();
  await expect(panel().getByTestId('doing-now')).toContainText('Doing now');
  await more('dawn');
  await expect(panel().getByTestId('dawn-tally')).toContainText('logs felled');
  expect(await phoneRules(page)).toEqual([]);
  await panel().getByRole('button', { name: 'Carry on' }).click();
  await expect(panel()).toBeHidden();
});

test('a face finds its person on the map, and the names button toggles', async () => {
  // Zoomed all the way out, a face opens their sheet and brings the camera to them, clear of the
  // bar and the band (Morgan, 2026-10-25). A view aid only (V-015).
  for (let i = 0; i < 6; i += 1) await page.keyboard.press('-');
  await page.locator('.pslot').nth(2).click();
  await expect(panel()).toBeVisible();
  // A tall page hides the map, so its Show closes it and finds them.
  await page.getByTestId('show-person').click();
  await expect(panel()).toBeHidden();
  const game = page.locator('#game');
  await expect(game).toHaveAttribute('data-found', /\d+,\d+/);
  const [x, y] = (await game.getAttribute('data-found'))!.split(',').map(Number);
  const { top, bottom } = await clearMap(page);
  expect(x).toBeGreaterThan(390 * 0.3);
  expect(x).toBeLessThan(390 * 0.7);
  expect(y).toBeGreaterThan(top);
  expect(y).toBeLessThan(bottom);
  const names = page.getByTestId('names');
  await page.getByTestId('map-tools').click();
  await names.click();
  await expect(names).toBeHidden(); // a choice folds the list
  await page.getByTestId('map-tools').click();
  await expect(names).toHaveAttribute('aria-pressed', 'true');
  await names.click();
  await page.getByTestId('map-tools').click();
  await expect(names).toHaveAttribute('aria-pressed', 'false');
  expect(await phoneRules(page)).toEqual([]);
});

test('a hurt and then a sick colonist show on the Health tab and in the band', async () => {
  // P5.6 and P5.7: only the test-mode rows can hurt or sicken anyone (V-041).
  const p = panel();
  await page.locator('.pslot').last().click();
  await p.getByRole('button', { name: 'Health' }).click();
  await expect(p.getByTestId('blood')).toBeVisible();
  await p.getByLabel('Part').selectOption('left-leg');
  await p.getByLabel('Severity').selectOption('deep');
  await p.getByTestId('hurt-go').click();
  await expect(p.getByTestId('wound')).toContainText('left leg · deep');
  await expect(page.locator('.pslot.hurt').last().locator('.hbadge')).toHaveText('+');
  await p.getByLabel('Illness').selectOption('chill');
  await p.getByTestId('sicken-go').click();
  const box = p.getByTestId('illness');
  await expect(box).toContainText('The chill');
  await expect(box).toContainText('by a test-mode order');
  await expect(box.locator('.course i')).not.toHaveCount(0);
  await expect(p.getByTestId('health-state')).toContainText('Sick.');
  expect(await phoneRules(page)).toEqual([]);
});

test('no page error on the way', () => {
  expect(errors).toEqual([]);
});
