import { expect, test } from '@playwright/test';
import { BOOKS, PAGES, closed, opened, shelf, spine } from './help.ts';

test('every link and file on the site exists', async ({ request }) => {
  const seen = new Set<string>(), broken: string[] = [], todo = ['/', '/cases/', '/cv/'];
  while (todo.length) {
    const url = todo.pop()!; if (seen.has(url)) continue; seen.add(url);
    const r = await request.get(url); if (!r.ok()) { broken.push(`${r.status()} ${url}`); continue; }
    if (!/html/.test(r.headers()['content-type'] ?? '')) continue;
    for (const [, href] of (await r.text()).matchAll(/(?:href|src|srcset)="([^"#]+)[^"]*"/g)) for (const part of href.split(/,\s+/)) {
      const u = new URL(part.trim().split(' ')[0].replace(/&#38;|&amp;/g, '&'), new URL(url, 'http://localhost:4401')); if (u.origin === 'http://localhost:4401') todo.push(u.pathname);
    }
  }
  expect(broken).toEqual([]); for (const p of PAGES.filter((p) => p !== '/404.html')) expect([...seen]).toContain(p);
});
test('old addresses forward to the right place', async ({ page }) => {
  for (const [from, to] of Object.entries({ '/work/moonframe.html': '/library/moonframe/', '/work/powerbi.html': '/library/logistics-operations-dashboard/', '/work/analytics.html': '/library/social-analytics-tracker/', '/work/paas.html': '/writing/invisible-infrastructure/', '/work/data-pm.html': '/writing/how-i-think-about-data/', '/story/': '/about/' })) { await page.goto(from); await page.waitForURL(`**${to}*`); }
});
test('no console errors on any page', async ({ page }) => {
  const bad: string[] = []; page.on('pageerror', (e) => bad.push(String(e))); page.on('console', (m) => m.type() === 'error' && bad.push(`${page.url()} ${m.text()}`)); page.on('response', (r) => r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`));
  for (const p of PAGES.filter((p) => p !== '/404.html')) await page.goto(p, { waitUntil: 'networkidle' }); expect(bad).toEqual([]);
});
test('titles, descriptions, canonical addresses and structured data', async ({ page }) => {
  const titles = new Set<string>(), words = new Set<string>();
  for (const p of PAGES.filter((p) => p !== '/404.html')) {
    await page.goto(p); titles.add(await page.title()); const d = (await page.locator('meta[name=description]').getAttribute('content'))!; words.add(d); expect(d.length, p).toBeGreaterThan(50); expect(d.length, p).toBeLessThan(200);
    expect(await page.locator('link[rel=canonical]').getAttribute('href')).toBe(`https://semilore-james.github.io${p}`); await expect(page.locator('h1')).toHaveCount(1);
    for (const s of await page.locator('script[type="application/ld+json"]').allTextContents()) JSON.parse(s);
  }
  expect(titles.size).toBe(PAGES.length - 1); expect(words.size).toBe(PAGES.length - 1);
});
test('without JavaScript every book is still a link that works', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage(); await page.goto('/');
  for (const id of BOOKS) await expect(spine(page, id)).toBeVisible(); await page.locator('.still img').scrollIntoViewIfNeeded(); await spine(page, 'moonframe').click(); await expect(page).toHaveURL(/library\/moonframe/);
  await page.goto('/library/'); await expect(page.locator('.shelfmarks > li')).toHaveCount(8); await page.goto('/writing/'); await expect(page.locator('.list > li')).toHaveCount(4);
});
for (const what of ['scene', 'glb', 'webp']) test(`if the ${what} files fail to load, the shelf stays a picture and books still open`, async ({ page }) => {
  await page.route(new RegExp(what === 'scene' ? 'scene\\.' : `/3d/.*\\.${what}`), (r) => r.abort()); await page.goto('/?shelf=3d'); await page.locator('#library').scrollIntoViewIfNeeded(); await expect.poll(() => page.evaluate(() => (window as any).shelfTest.state.gaveUp), { timeout: 30_000 }).toBe(true);
  await expect(page.locator('.still img')).toBeVisible(); await spine(page, 'moonframe').click(); await opened(page, 'moonframe'); await page.keyboard.press('Escape'); await closed(page);
});
test('the 3D code waits until the shelf is near', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 }); const got: string[] = []; page.on('request', (r) => got.push(new URL(r.url()).pathname)); await page.goto('/library/', { waitUntil: 'networkidle' }); expect(got.filter((u) => /scene|glb/.test(u))).toEqual([]);
});
test('memory does not grow as books are opened and closed', async ({ page }) => {
  await shelf(page); const read = () => page.evaluate(() => { const s = (window as any).shelfTest.scene.stats(); return [s.geometries, s.textures, s.frames.length]; });
  const round = async (ids: string[]) => { for (const id of ids) { await page.evaluate((id) => { (document.querySelector(`[data-book="${id}"]`) as HTMLElement).click(); (window as any).shelfTest.scene.hurry(); }, id); await opened(page, id); await page.keyboard.press('Escape'); await page.evaluate(() => (window as any).shelfTest.scene.hurry()); await closed(page); } };
  const some = BOOKS.slice(2, 5); await round(some); const first = await read(); await round(some); await round(some); const last = await read(); expect(last.slice(0, 2)).toEqual(first.slice(0, 2));
});
test('nothing is drawn while nothing moves', async ({ page }) => {
  await shelf(page); await page.mouse.move(5, 5); await page.waitForTimeout(1200);
  const calls = await page.evaluate(async () => { let n = 0; const raf = window.requestAnimationFrame; window.requestAnimationFrame = (f) => { n++; return raf(f); }; await new Promise((r) => setTimeout(r, 1000)); window.requestAnimationFrame = raf; return n; }); expect(calls).toBe(0);
});
test('library filters and writing search', async ({ page }) => {
  await page.goto('/library/'); const shown = () => page.locator('.shelfmarks > li:visible').count();
  await page.getByLabel('Practice project').check({ force: true }); expect(await shown()).toBe(2); await page.reload(); expect(await shown()).toBe(2); await page.getByLabel('Technology').check({ force: true }); expect(await shown()).toBe(0); await expect(page.locator('.count')).toContainText('Nothing matches');
  await page.goto('/writing/'); await page.getByLabel('Search').fill('supabase'); await expect(page.locator('.list > li:visible')).toHaveCount(1); await page.getByLabel('Search').fill('zzzz'); await expect(page.locator('.list > li:visible')).toHaveCount(0); await page.getByLabel('Search').fill(''); await page.getByLabel('Category').selectOption('Data'); await expect(page.locator('.list > li:visible')).toHaveCount(1);
});
test('the contact form writes the right email and never pretends to send', async ({ page }) => {
  await page.goto('/contact/'); const form = page.locator('form.slip'); test.skip(!(await form.count()), 'built without CONTACT_EMAIL');
  await form.getByRole('button', { name: 'Write the email' }).click(); expect(await form.evaluate((f: HTMLFormElement) => f.checkValidity())).toBe(false);
  await form.getByLabel('Your name').fill('Ada & Co'); await form.getByLabel("What it's about").selectOption('Something else'); await form.getByLabel("What's happening?").fill('Two lines\nand 100% real?');
  const asked = page.waitForEvent('request', { predicate: (r) => r.url().startsWith('mailto:'), timeout: 3000 }).then((r) => r.url(), () => null);
  await form.getByRole('button', { name: 'Write the email' }).click(); const url = await asked; if (url) expect(decodeURIComponent(url.split('body=')[1])).toBe('Two lines\nand 100% real?\n\nAda & Co');
  await expect(form.getByRole('status')).toContainText("If it didn't, copy the text"); expect((await form.getByRole('status').textContent())!.toLowerCase()).not.toContain('sent.');
});
