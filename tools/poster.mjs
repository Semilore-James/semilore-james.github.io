/**
 * Takes the still pictures from the real scene, so they always match it:
 *   public/shelf/wide.webp, narrow.webp   shown while the 3D shelf loads, and where it cannot run
 *   public/covers/<id>.webp               front covers for the Library and case studies
 *   public/og-image.jpg                   share image
 * Run it after adding, removing or redesigning a book:  npm run poster
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { chromium } from '@playwright/test';

const port = 4466, at = `http://localhost:${port}/`;
const server = spawn('npx', ['astro', 'dev', '--port', String(port), '--force'], { stdio: 'ignore', detached: true, env: { ...process.env, ASTRO_DEV_BACKGROUND: '0' } });
const stop = () => { try { process.kill(-server.pid); } catch { /* already gone */ } };
process.on('exit', stop);
for (let i = 0; ; i++) { try { if ((await fetch(at)).ok) break; } catch { /* not yet */ } if (i > 80) throw new Error('The dev server did not start'); await new Promise((r) => setTimeout(r, 250)); }

fs.mkdirSync('public/shelf', { recursive: true }); fs.mkdirSync('public/covers', { recursive: true });
const system = process.env.CHROMIUM_PATH || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const browser = await chromium.launch({ executablePath: system });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
await page.goto(`${at}?shelf=flat`, { waitUntil: 'networkidle' });
const save = (file, url) => { fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); console.log(file, `${(fs.statSync(file).size / 1024).toFixed(0)} KB`); };

for (const kind of ['wide', 'narrow']) {
  for (const [size, dpr] of [['', 2], ['-small', kind === 'wide' ? 1.3 : 1.5]]) save(`public/shelf/${kind}${size}.webp`, await page.evaluate(async ([kind, dpr]) => {
    const { createShelf } = await import('/src/shelf/scene.ts'), { FRAME, PICTURE_PAD } = await import('/src/shelf/layout.ts');
    const h = 795, w = h * FRAME[kind].w / FRAME[kind].h, pad = w * PICTURE_PAD[kind], canvas = document.createElement('canvas');
    const s = await createShelf({ canvas, kind, books: window.shelfTest.books, base: '/' });
    s.fit({ left: 0, top: 0, width: w + pad * 2, height: h }, { left: pad, top: 0, width: w, height: h }, dpr);
    s.seek(null, 0); const url = canvas.toDataURL('image/webp', 0.84); s.dispose(); return url;
  }, [kind, dpr]));
}
for (const id of await page.evaluate(() => window.shelfTest.books.map((b) => b.id))) {
  save(`public/covers/${id}.webp`, await page.evaluate(async (id) => {
    const { drawFront, FACES } = await import('/src/shelf/covers.ts'); await Promise.all(FACES.map((f) => document.fonts.load(f, 'Aa&')));
    const b = window.shelfTest.books.find((x) => x.id === id), art = drawFront(b, b.design.depth / 10 - 0.1, b.design.height / 10, 6).color;
    const c = document.createElement('canvas'); c.width = 420; c.height = 640; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(art, 0, 0, 420, 640);
    const g = x.createLinearGradient(0, 0, 420, 0); [[0, 'rgba(0,0,0,.30)'], [0.018, 'rgba(255,240,220,.16)'], [0.04, 'rgba(0,0,0,.26)'], [0.062, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.10)']].forEach(([o, k]) => g.addColorStop(o, k)); x.fillStyle = g; x.fillRect(0, 0, 420, 640);
    return c.toDataURL('image/webp', 0.82);
  }, id));
}
await page.setViewportSize({ width: 1200, height: 630 });
const shelf = `data:image/webp;base64,${fs.readFileSync('public/shelf/wide.webp').toString('base64')}`;
await page.evaluate((shelf) => {
  document.body.innerHTML = `<div style="position:fixed;inset:0;background:#efebe0;overflow:hidden"><img src="${shelf}" style="position:absolute;left:590px;top:42px;height:760px;max-width:none">
    <p style="position:absolute;left:64px;top:92px;width:560px;font:500 65px/1.03 'Besley Variable';letter-spacing:-.03em;color:#25221d">It never was hard, it just took a bit of explaining.</p>
    <p style="position:absolute;left:66px;bottom:62px;font:600 25px/1.45 'Besley Variable';color:#25221d">Semilore Atolagbe<br><span style="font:500 20px 'Hanken Grotesk Variable';color:#5b5447">Business operations, systems and technology</span></p></div>`;
}, shelf);
await page.waitForTimeout(400);
await page.screenshot({ path: 'public/og-image.jpg', type: 'jpeg', quality: 86 });
await browser.close(); stop();

// Stamp the pictures with the design they were taken of (src/data/library.ts makes the same stamp)
fs.copyFileSync('.astro/shelf-stamp', 'public/shelf/stamp.txt');
process.exit();
