import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { BOOKS, PAGES, closed, opened, shelf, spine, state } from './help.ts';

const SIZES = { 'large desktop': [1920, 1080], laptop: [1366, 650], tablet: [820, 1180], 'tablet landscape': [1180, 820], phone: [390, 844], 'small phone': [320, 568], 'phone landscape': [844, 390] } as const;
for (const [name, [width, height]] of Object.entries(SIZES)) test(`${name}: nothing spills sideways and every book can be reached`, async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: width < 1200, isMobile: width < 1200 })).newPage();
  for (const url of PAGES) { await page.goto(url); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), url).toBeLessThanOrEqual(0); }
  await shelf(page, 'shelf=flat');
  for (const id of BOOKS) { const b = (await spine(page, id).boundingBox())!; expect(b.width, id).toBeGreaterThanOrEqual(width < 1200 ? 34 : 24); expect(b.height, id).toBeGreaterThan(80); expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(width); }
  for (const id of ['floorkraft', 'palmridge-problem']) {
    await spine(page, id).click(); await opened(page, id);
    const sheet = await page.locator('#reader').evaluate((e) => e.classList.contains('sheet'));
    expect(await page.locator('#reader .pages').evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(14);
    if (!sheet) for (const side of await page.locator('#reader .side').all()) expect(await side.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1);
    await page.locator('#reader .on a').scrollIntoViewIfNeeded(); await expect(page.locator('#reader .on a')).toBeInViewport();
    const link = (await page.locator('#reader .on a').boundingBox())!, bar = (await page.locator('.controls').boundingBox())!; expect(link.y + link.height, 'the link is not under the buttons').toBeLessThanOrEqual(bar.y + 1);
    for (const b of await page.locator('.controls button').all()) { const r = (await b.boundingBox())!; expect(r.height).toBeGreaterThanOrEqual(44); expect(r.width).toBeGreaterThanOrEqual(44); }
    await page.getByRole('button', { name: 'Put it back' }).click(); await closed(page);
  }
});

for (const url of PAGES) test(`no accessibility faults found by axe on ${url}`, async ({ page }) => {
  await page.goto(url); const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
});
test('no accessibility faults with a book open', async ({ page }) => {
  await shelf(page, 'shelf=flat'); await spine(page, 'moonframe').click(); await opened(page, 'moonframe'); await page.waitForTimeout(400);
  const { violations } = await new AxeBuilder({ page }).include('#reader').analyze(); expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
});

test('the whole shelf can be used from the keyboard', async ({ page }) => {
  await shelf(page); await page.keyboard.press('Tab');
  const at = await page.evaluate(() => `${document.hasFocus()} ${document.activeElement?.outerHTML.slice(0, 90)}`); await expect(page.locator('.skip'), `first Tab stop; found: ${at}`).toBeFocused();
  await spine(page, BOOKS[0]).focus();
  for (const id of BOOKS) { await expect(spine(page, id)).toBeFocused(); expect(await spine(page, id).evaluate((e) => getComputedStyle(e).outlineStyle)).toBe('solid'); await page.keyboard.press('Tab'); }
  await spine(page, 'jotstak').focus(); await page.keyboard.press('Enter'); await opened(page, 'jotstak');
  const inside = new Set<string>(); for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); inside.add(await page.evaluate(() => { const a = document.activeElement!; return a.closest('#reader') ? 'reader' : a === document.body ? 'browser' : 'page behind'; })); }
  expect(inside.has('page behind')).toBe(false);
  await page.keyboard.press('Escape'); await closed(page); await expect(spine(page, 'jotstak')).toBeFocused();
});

test('reduced motion: books open flat, at once, and no 3D is fetched', async ({ browser }) => {
  const page = await (await browser.newContext({ reducedMotion: 'reduce' })).newPage(); const got: string[] = []; page.on('request', (r) => got.push(r.url()));
  await page.goto('/?shelf'); await page.locator('#library').scrollIntoViewIfNeeded(); await page.waitForTimeout(1500);
  expect(got.filter((u) => /\.glb|scene\./.test(u))).toEqual([]);
  await spine(page, 'moonframe').click(); await expect(page.locator('#reader')).toHaveClass(/flat/); await expect(page.locator('#reader h2')).toHaveText('Moonframe');
});
test('headings, landmarks and names make sense to a screen reader', async ({ page }) => {
  await page.goto('/'); await expect(page.locator('h1')).toHaveCount(1); await expect(page.locator('h1')).toHaveText('It never was hard, it just took a bit of explaining.');
  await expect(page.getByRole('link', { name: 'Moonframe, My own product' })).toBeVisible(); await expect(page.getByRole('region', { name: 'Bookshelf' })).toBeVisible();
  expect(await page.getByRole('heading').allTextContents()).toEqual(['It never was hard, it just took a bit of explaining.', 'Works & Builds', 'Writing & Reads', "Something isn't working as it should?"]);
});
test('touch: one tap opens a book, with no hover first', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage(); await shelf(page, 'shelf=3d&sharp=0.3');
  await spine(page, 'moonframe').tap(); await opened(page, 'moonframe'); await expect(page.locator('#reader')).toHaveClass(/sheet/); await page.getByRole('button', { name: 'Put it back' }).tap(); await closed(page);
});
test('turning the phone while reading keeps the book', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage(); await shelf(page, 'shelf=flat');
  await spine(page, 'moonframe').tap(); await opened(page, 'moonframe'); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(400);
  expect((await state(page)).current).toBe('moonframe'); await expect(page.locator('#reader h2')).toBeVisible();
});
