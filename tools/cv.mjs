/** Prints the CV page to a PDF. Set CONTACT_EMAIL first, then: npm run build && npm run cv */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from '@playwright/test';
const types = { '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { const p = path.join('dist', q.url.endsWith('/') ? `${q.url}index.html` : q.url); if (!fs.existsSync(p)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }).end(fs.readFileSync(p)); }).listen(4477);
const system = process.env.CHROMIUM_PATH || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const browser = await chromium.launch({ executablePath: system }), page = await browser.newPage();
await page.goto('http://localhost:4477/cv/', { waitUntil: 'networkidle' });
const hasAddress = await page.locator('.to a[href^="mailto:"]').count();
const out = 'public/Semilore_Atolagbe_CV.pdf';
if (!hasAddress && !process.argv.includes('--without-email')) { console.error('CONTACT_EMAIL was not set for this build, so the CV would have no email address. Nothing was written. Add --without-email if that is what you want.'); process.exitCode = 1; }
else { await page.pdf({ path: out, preferCSSPageSize: true, printBackground: true, tagged: true }); console.log("wrote", out); }
await browser.close(); server.close();
