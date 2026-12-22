// Playtest 2026-12-22-1736-phone, note F4: a law set a moment ago, while paused, already leaves people thinking they worked the long days.
// Fails while the bug is there and passes once it is fixed. Run it from the project's root, with the app served:
//   PLAYTEST_URL=http://127.0.0.1:5301/ node --test docs/playtest/2026-12-22-1736-phone/repro/F4.repro.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from '../../launch.mjs';

const PAGE = process.env.PLAYTEST_URL ?? 'http://127.0.0.1:5301/';
const VIEW = {
  desktop: { viewport: { width: 1280, height: 800 } },
  phone: { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true },
}['phone'];

test('nobody says they worked the long days before any time has passed', { timeout: 110_000 }, async (t) => {
  const browser = await launch();
  t.after(() => browser.close());
  const page = await (await browser.newContext(VIEW)).newPage();
  await page.goto(new URL('?seed=fox-cross', PAGE).href); // the seed the tester's die rolled
  // Settle valley 3, arrive, and set Work hours to Long days while paused at 06:00 on day 1.
  await page.getByTestId('valley-3').click({ timeout: 40_000 });
  await page.getByRole('button', { name: 'Settle here' }).click();
  await page.getByTestId('arrive').click({ timeout: 30_000 });
  await page.getByRole('button', { name: 'More' }).click();
  await page.getByTestId('open-laws').click();
  await page.locator('.lawfold[data-law="work-hours"] .fold').click();
  await page.getByRole('button', { name: 'Long days', exact: true }).click();
  await page.locator('.ans').first().waitFor();
  const thoughts = [];
  for (const face of await page.locator('.pslot').all()) {
    await face.click();
    const name = await face.getAttribute('data-name');
    await page.getByTestId('panel').getByRole('heading', { name }).waitFor();
    thoughts.push(`${name}: ${await page.getByTestId('thinking').innerText()}`);
  }
  assert.deepEqual(thoughts.filter((s) => /worked the long days/i.test(s)), []);
});
