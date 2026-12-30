import { expect, type Page } from '@playwright/test';
export const BOOKS = ['floorkraft', 'stock-investigation', 'moonframe', 'jotstak', 'social-analytics-tracker', 'logistics-operations-dashboard', 'invisible-infrastructure', 'how-i-think-about-data', 'palmridge-problem', 'how-i-got-here'];
export const PAGES = ['/', '/library/', '/writing/', '/about/', '/experience/', '/contact/', '/library/floorkraft/', '/library/stock-investigation/', '/library/moonframe/', '/library/jotstak/', '/library/social-analytics-tracker/', '/library/logistics-operations-dashboard/', '/writing/invisible-infrastructure/', '/writing/how-i-think-about-data/', '/404.html'];
export const spine = (p: Page, id: string) => p.locator(`.spine[data-book="${id}"]`);
export const state = (p: Page) => p.evaluate(() => (window as any).shelfTest.state);
/** Opens the home page with the 3D shelf running, and fails the test on any console error. */
export async function shelf(p: Page, query = 'shelf=3d&sharp=0.2') {
  const problems: string[] = [];
  p.on('pageerror', (e) => problems.push(String(e.stack))); p.on('console', (m) => m.type() === 'error' && problems.push(m.text())); p.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
  await p.goto(`/?${query}`); await p.evaluate(() => document.querySelector('#library')!.scrollIntoView({ behavior: 'instant' }));
  if (query.includes('3d')) await p.waitForFunction(() => (window as any).shelfTest?.scene, null, { timeout: 60_000 });
  return problems;
}
export const opened = (p: Page, id: string) => expect.poll(async () => { const s = await state(p); return s.current === id && !s.leaving && (s.shown === 'flat' || s.t === 1); }, { timeout: 60_000, intervals: [100] }).toBe(true);
export const closed = (p: Page) => expect.poll(async () => (await state(p)).current, { timeout: 60_000, intervals: [100] }).toBe(null);
/** Furthest any book is from its place on the shelf. */
export const strays = (p: Page) => p.evaluate(() => Math.max(...(window as any).shelfTest.scene.stats().rest.flatMap((b: any) => [b.x, b.y, b.z - b.hover * 0.2, b.turn, b.lean].map(Math.abs))));
