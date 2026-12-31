import { expect, test } from '@playwright/test';
import { BOOKS, closed, opened, shelf, spine, state, strays } from './help.ts';
test.use({ viewport: { width: 1100, height: 700 } });

for (const id of BOOKS) test(`${id} comes out, opens, reads and goes back`, async ({ page }) => {
  const problems = await shelf(page);
  await spine(page, id).click(); await opened(page, id);
  const dialog = page.locator('#reader');
  await expect(dialog).toBeVisible(); await expect(dialog.locator('h2')).toBeFocused();
  expect(Number(await page.locator('#reader .pages').evaluate((e) => getComputedStyle(e).opacity))).toBe(1);
  // text sits inside its page, the link to the full piece is on screen, nothing needs scrolling
  for (const side of await dialog.locator('.side').all()) expect(await side.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1);
  await expect(dialog.locator('.on a')).toBeInViewport({ ratio: 1 });
  expect(await dialog.locator('.on a').getAttribute('href')).toBe(await spine(page, id).getAttribute('href'));
  await page.keyboard.press('Escape'); await closed(page);
  await expect(dialog).toBeHidden(); await expect(spine(page, id)).toBeFocused();
  await page.mouse.move(5, 5); await page.evaluate(() => (document.activeElement as HTMLElement).blur()); await page.waitForTimeout(900);
  expect(await strays(page)).toBeLessThan(0.002);
  expect(problems).toEqual([]);
});

test('hovering moves one book a little, then puts it back', async ({ page }) => {
  await shelf(page);
  const hover = (id: string) => page.evaluate((id) => (window as any).shelfTest.scene.stats().rest.find((b: any) => b.id === id), id);
  await spine(page, 'jotstak').hover(); await expect.poll(async () => (await hover('jotstak')).hover).toBe(1);
  const b = await hover('jotstak'); expect(b.z).toBeGreaterThan(0.1); expect(b.z).toBeLessThan(0.3); expect((await hover('moonframe')).hover).toBe(0);
  expect(await spine(page, 'jotstak').evaluate((e) => getComputedStyle(e).cursor)).toBe('pointer');
  await page.mouse.move(5, 5); await expect.poll(async () => (await hover('jotstak')).hover).toBe(0); expect(await strays(page)).toBeLessThan(0.002);
});

test('rapid clicking opens one book, once', async ({ page }) => {
  const problems = await shelf(page); const box = (await spine(page, 'moonframe').boundingBox())!;
  for (let i = 0; i < 6; i++) await page.mouse.click(box.x + box.width / 2, box.y + 60, { delay: 5 });
  await page.waitForTimeout(1500); const s = await state(page); expect([null, 'moonframe']).toContain(s.current);
  if (s.current && !s.leaving) { await opened(page, 'moonframe'); await page.keyboard.press('Escape'); }
  await closed(page); await page.mouse.move(5, 5); await page.waitForTimeout(700); expect(await strays(page)).toBeLessThan(0.05); expect(problems).toEqual([]);
});

test('switching books: the first goes back before the second comes out', async ({ page }) => {
  const problems = await shelf(page);
  await spine(page, 'jotstak').click(); await opened(page, 'jotstak');
  await page.evaluate(() => { const w = window as any; w.seen = []; const tick = () => { const s = w.shelfTest.state; w.seen.push([s.current, s.t]); w.r = requestAnimationFrame(tick); }; tick(); });
  await page.getByRole('button', { name: /Next book/ }).click(); await opened(page, 'social-analytics-tracker');
  const seen: [string | null, number][] = await page.evaluate(() => { cancelAnimationFrame((window as any).r); return (window as any).seen; });
  const at = seen.findIndex(([c]) => c === 'social-analytics-tracker');
  expect(Math.min(...seen.slice(0, at).map(([, t]) => t))).toBeLessThan(0.08); expect(seen[at][1]).toBeLessThan(0.08);
  await expect(page.locator('#reader h2')).toHaveText('Social Analytics Tracker'); expect(problems).toEqual([]);
});

test('closing halfway through opening, and changing your mind again', async ({ page }) => {
  const problems = await shelf(page);
  const reach = (t: number, up = true) => page.waitForFunction(([t, up]) => { const n = (window as any).shelfTest.state.t; return up ? n > (t as number) : n < (t as number); }, [t, up] as const, { polling: 30 });
  await spine(page, 'floorkraft').click(); await reach(0.4); await page.keyboard.press('Escape'); await reach(0.35, false);
  await spine(page, 'floorkraft').click(); await opened(page, 'floorkraft');
  await page.keyboard.press('Escape'); await reach(0.6, false); await spine(page, 'how-i-got-here').click(); await opened(page, 'how-i-got-here');
  await page.getByRole('button', { name: 'Put it back' }).click(); await closed(page); expect(problems).toEqual([]);
});

test('a click outside, the browser back button and the arrow keys all work', async ({ page }) => {
  await shelf(page);
  await spine(page, 'moonframe').click(); await opened(page, 'moonframe'); await page.mouse.click(8, 350); await closed(page);
  await spine(page, 'moonframe').click(); await opened(page, 'moonframe'); await page.goBack(); await closed(page); expect(page.url()).toContain('shelf=3d');
  await spine(page, 'moonframe').click(); await opened(page, 'moonframe'); await page.keyboard.press('ArrowRight'); await opened(page, 'jotstak');
  await page.locator('#reader .on a').click(); await expect(page).toHaveURL(/library\/jotstak/); await expect(page.locator('h1')).toHaveText('Jotstak');
  await page.goBack(); await expect(page.locator('#reader')).toBeHidden();
});

for (const kind of ['flat', '3d&sharp=0.2']) test(`a modified click still opens the page as a link (shelf=${kind})`, async ({ page, context }) => {
  await shelf(page, `shelf=${kind}`);
  await page.evaluate(() => window.addEventListener('click', (e) => { (window as any).taken = e.defaultPrevented; }));
  const [tab] = await Promise.all([context.waitForEvent('page'), spine(page, 'jotstak').click({ modifiers: ['ControlOrMeta'] })]);
  expect(await page.evaluate(() => (window as any).taken), 'the site leaves the click to the browser').toBe(false); expect((await state(page)).current).toBe(null); await expect(page).toHaveURL(/shelf=/);
  // Without a graphics chip the 3D shelf can keep a second tab waiting, so only the flat one checks what arrives
  if (kind === 'flat') { await tab.waitForURL(/library\/jotstak/); await expect(tab.locator('h1')).toHaveText('Jotstak'); }
});

test('losing the graphics context falls back to the picture, and books still open', async ({ page }) => {
  await shelf(page); await page.evaluate(() => (window as any).shelfTest.lose()); await expect(page.locator('#library')).not.toHaveClass(/live/);
  await spine(page, 'moonframe').click(); await opened(page, 'moonframe'); await expect(page.locator('#reader')).toHaveClass(/flat/); await page.keyboard.press('Escape'); await closed(page);
});

test('losing it while a book is open does not trap the reader', async ({ page }) => {
  await shelf(page); await spine(page, 'moonframe').click(); await opened(page, 'moonframe'); await page.evaluate(() => (window as any).shelfTest.lose());
  await closed(page); await expect(page.locator('#reader')).toBeHidden(); expect(await page.evaluate(() => document.documentElement.className)).not.toContain('reading');
});

for (const mode of ['shelf=flat', 'shelf=3d&sharp=0.2']) test(`closing one book and opening another in the same instant never leaves the page (${mode})`, async ({ page }) => {
  await page.goto('/about/'); await shelf(page, mode); const at = page.url();
  await page.evaluate(async () => {
    const w = window as any, wait = (ms: number) => new Promise((r) => setTimeout(r, ms)), tap = (id: string) => (document.querySelector(`[data-book="${id}"]`) as HTMLElement).click();
    const rest = async (want: string | null) => { for (let i = 0; i < 600 && (w.shelfTest.state.current !== want || (want && w.shelfTest.state.shown === '3d' && w.shelfTest.state.t < 1)); i++) { w.shelfTest.scene?.hurry(); await wait(10); } };
    for (const pause of [0, 1, 5, 20]) for (const id of ['jotstak', 'moonframe', 'floorkraft']) {
      tap(id); await rest(id); (document.querySelector('[data-close]') as HTMLElement).click(); await rest(null); if (pause) await wait(pause);
    }
  });
  await page.waitForTimeout(500); expect(page.url()).toBe(at); expect((await state(page)).current).toBe(null);
  // One book left open: the back button closes it, and a second press leaves
  await spine(page, 'moonframe').click(); await opened(page, 'moonframe'); await page.goBack(); await closed(page); expect(page.url()).toBe(at); await page.waitForTimeout(300); await page.goBack(); await expect(page).toHaveURL(/about/);
});
