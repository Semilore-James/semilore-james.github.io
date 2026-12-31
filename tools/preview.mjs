/** Pictures of the last build, for looking at a change before it goes live: npm run build && node tools/preview.mjs */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { chromium } from '@playwright/test';

// Astro runs one preview server at a time, so use the one that is there, or start it
const port = 4401, at = `http://localhost:${port}/`, up = () => fetch(at).then((r) => r.ok, () => false);
if (!(await up())) {
  const server = spawn('npx', ['astro', 'preview', '--port', String(port)], { stdio: 'ignore', detached: true, env: { ...process.env, ASTRO_PREVIEW_BACKGROUND: '0' } });
  process.on('exit', () => { try { process.kill(-server.pid); } catch { /* already gone */ } });
  for (let i = 0; !(await up()); i++) { if (i > 80) throw new Error('The preview server did not start'); await new Promise((r) => setTimeout(r, 250)); }
}

fs.mkdirSync('preview', { recursive: true });
const system = '/opt/pw-browsers/chromium';
const browser = await chromium.launch({ executablePath: fs.existsSync(system) ? system : undefined });
const shoot = async (name, viewport, phone, book) => {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2, isMobile: phone, hasTouch: phone });
  await page.goto(`${at}?shelf=3d&sharp=2`, { waitUntil: 'networkidle' }); await page.screenshot({ path: `preview/${name}-1-first-screen.png` });
  await page.evaluate(() => document.querySelector('#library').scrollIntoView({ behavior: 'instant' }));
  await page.waitForFunction(() => window.shelfTest?.scene, null, { timeout: 60_000 }); await page.waitForTimeout(1500); await page.screenshot({ path: `preview/${name}-2-shelf.png` });
  await page.evaluate((id) => { document.querySelector(`[data-book="${id}"]`).click(); window.shelfTest.scene.hurry(); }, book);
  await page.waitForFunction(() => window.shelfTest.state.t === 1, null, { timeout: 60_000 }); await page.waitForTimeout(600); await page.screenshot({ path: `preview/${name}-3-open-book.png` });
  await page.close();
};
await Promise.all([shoot('desktop', { width: 1440, height: 900 }, false, 'moonframe'), shoot('phone', { width: 390, height: 844 }, true, 'floorkraft')]);
await browser.close(); console.log(fs.readdirSync('preview').join('\n')); process.exit();
