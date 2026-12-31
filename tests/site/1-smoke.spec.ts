/** The few things that must hold for the site to be worth publishing. Also run against the live site after a deployment (SITE_URL). */
import { expect, test } from '@playwright/test';
import { BOOKS, PAGES, closed, opened, shelf, spine } from './help.ts';

test('every page answers', async ({ request }) => {
  for (const p of PAGES.filter((p) => p !== '/404.html')) { const r = await request.get(p); expect(r.status(), p).toBe(200); expect((await r.text()).length, p).toBeGreaterThan(2000); }
  expect((await request.get('/no-such-page/')).status()).toBe(404);
});
test('the homepage is not blank', async ({ page }) => {
  await page.goto('/'); await expect(page.locator('h1')).toBeVisible(); await expect(page.locator('h1')).toHaveText(/It never\s+was hard,\s+it just took a bit\s+of explaining\./);
  // The homepage's own type and colour win over the shared styles in the built files too
  expect(await page.locator('h1').evaluate((e) => getComputedStyle(e).fontFamily)).toContain('Libre Baskerville'); expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe('rgb(243, 233, 217)');
  for (const id of BOOKS) await expect(spine(page, id)).toBeVisible(); await expect(page.locator('#contact h2')).toBeVisible();
});
test('the 3D shelf loads, and a book opens and goes back', async ({ page }) => {
  const problems = await shelf(page); await spine(page, 'moonframe').click(); await opened(page, 'moonframe');
  await expect(page.getByRole('link', { name: 'Read the full case study' })).toBeVisible(); await page.keyboard.press('Escape'); await closed(page); expect(problems).toEqual([]);
});
