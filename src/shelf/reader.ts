/**
 * Joins the shelf to the page: which book is wanted, how it is shown, and how it goes back.
 *
 * The 3D scene is an extra. Every book is a real link first. With JavaScript it opens in a
 * dialog. With WebGL, motion allowed and a capable device, it comes off the shelf.
 */
import { FRAME, PICTURE_PAD } from './layout.ts';
import { openPages } from './pose.ts';
import type { Book, ShelfKind } from './types.ts';
import type { OpenPlan, Pages, Rect, ShelfScene } from './scene.ts';

const $ = <T extends Element>(s: string, from: ParentNode = document) => from.querySelector<T>(s)!;
const section = $<HTMLElement>('#library'), frame = $<HTMLElement>('.frame', section), dialog = $<HTMLDialogElement>('#reader'), pagesBox = $<HTMLElement>('.pages', dialog);
let canvas = $<HTMLCanvasElement>('canvas', section);
const books: Book[] = JSON.parse($('#shelf-books').textContent!);
const links = new Map([...section.querySelectorAll<HTMLAnchorElement>('.spine')].map((a) => [a.dataset.book!, a]));
const small = matchMedia('(max-width: 47.99rem)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
// For testing: ?shelf=3d or ?shelf=flat, and &sharp=0.3 to draw fewer pixels
const asked = new URLSearchParams(location.search), force = asked.get('shelf');

let scene: ShelfScene | null = null, loading = false, gaveUp = false, sharp = (force && Number(asked.get('sharp'))) || 2, slow = 0;
const kind = (): ShelfKind => (small.matches ? 'narrow' : 'wide');
const box = (e: Element): Rect => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; };

// ───────────────────────── is 3D worth starting here?
function capable() {
  if (force === 'flat' || gaveUp) return false;
  if (calm.matches) return false;
  if (force === '3d') return true;
  const n = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string }; deviceMemory?: number };
  if (n.connection?.saveData || /2g/.test(n.connection?.effectiveType ?? '') || (n.deviceMemory ?? 8) < 2) return false;
  try { if (sessionStorage.getItem('shelf') === 'flat') return false; } catch { /* storage may be blocked */ }
  // Without a graphics chip the browser draws in software, and the shelf would crawl. Not every browser admits it when asked
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!gl) return false;
  const info = gl.getExtension('WEBGL_debug_renderer_info'), chip = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(chip);
}
function giveUp() {
  gaveUp = true; section.classList.remove('live'); canvas.classList.remove('held');
  if (current && shown === '3d') finish();
  scene?.dispose(); scene = null;
}
async function start() {
  if (scene || loading || !capable()) return;
  loading = true;
  try {
    const { createShelf } = await import('./scene.ts');
    const at = kind(), made = await createShelf({ canvas, kind: at, books, base: import.meta.env.BASE_URL, onLost: giveUp });
    if (at !== kind()) { made.dispose(); freshCanvas(); loading = false; return start(); }
    scene = made; rest(); section.classList.add('live');
  } catch (e) { console.warn('The shelf stays a picture:', e); gaveUp = true; }
  loading = false;
}
/** A disposed WebGL canvas cannot be used again. */
function freshCanvas() { const c = canvas.cloneNode() as HTMLCanvasElement; c.classList.remove('held'); canvas.replaceWith(c); canvas = c; }

const dpr = (r: Rect) => Math.min(devicePixelRatio, sharp, Math.sqrt(5.2e6 / (r.width * r.height)));
function rest() { if (!scene) return; canvas.classList.remove('held'); const r = box(section); scene.fit(r, box(frame), dpr(r)); scene.draw(); }
function hold() { if (!scene) return; canvas.classList.add('held'); const r = box(canvas); scene.fit(r, box(frame), dpr(r)); scene.draw(); }

// ───────────────────────── opening and closing
let current: Book | null = null, next: Book | null = null, shown: '3d' | 'flat' = 'flat', leaving = false, openedAt = 0, movedAt = 0, entry = false, ignorePop = false, enterLater = false;

/** Two pages if they would be comfortable to read, otherwise one full sheet. */
function plan(b: Book): { sheet: boolean; at: OpenPlan } {
  const W = document.documentElement.clientWidth, H = innerHeight, d = b.design, o = openPages({ w: d.thickness / 10, h: d.height / 10, d: d.depth / 10 }), shape = o.height / o.reach;
  const h = Math.min((H - 118) * 0.985, (W * 0.445) * shape, 860), w = h / shape;
  if (w >= 335 && h >= 520) return { sheet: false, at: { mode: 'spread', cx: W / 2, cy: (H - 62) / 2, pageHeight: h } };
  return { sheet: true, at: W < H ? { mode: 'single', cx: W / 2, cy: H / 2, pageHeight: Math.min(H * 0.86, W * 0.94 * shape) } : { mode: 'spread', cx: W / 2, cy: H / 2, pageHeight: H * 0.92 } };
}
/** On a short page the picture gives way, and the first two parts move across to the left. */
function share(short: boolean) {
  const [left, right] = pagesBox.querySelectorAll<HTMLElement>('.side'), list = right?.querySelector('dl'), figure = left?.querySelector<HTMLElement>('figure, .with');
  if (!list || !figure || short === !!left.querySelector('dl')) return;
  figure.hidden = short;
  if (short) { const dl = document.createElement('dl'); dl.append(...[...list.children].slice(0, 2)); left.append(dl); }
  else { const dl = left.querySelector('dl')!; list.prepend(...dl.children); dl.remove(); }
}
function lay(p: Pages, b: Book) {
  const [left, right] = pagesBox.querySelectorAll<HTMLElement>('.side'), h = p.left.height, inner = Math.max(p.left.width * 0.125, 40), outer = p.left.width * 0.095;
  for (const [el, r, pad] of [[left, p.left, `${h * 0.062}px ${inner}px ${h * 0.05}px ${outer}px`], [right, p.right, `${h * 0.062}px ${outer}px ${h * 0.05}px ${inner}px`]] as const)
    Object.assign(el.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, padding: pad });
  const over = () => [left, right].some((e) => e.scrollHeight > e.clientHeight + 1);
  for (const short of [false, true]) {
    share(short); let size = Math.min(18.5, Math.max(14.5, p.left.width * 0.034));
    do pagesBox.style.fontSize = `${size}px`; while (over() && (size -= 0.25) >= 14);
    if (!over()) break;
  }
  dialog.style.setProperty('--cloth', b.design.cloth);
}
function flatPages(b: Book): Pages {
  const { at } = plan(b), w = Math.min(at.pageHeight * 0.74, innerWidth * 0.44), y = at.cy - at.pageHeight / 2;
  return { left: { left: at.cx - w, top: y, width: w, height: at.pageHeight }, right: { left: at.cx, top: y, width: w, height: at.pageHeight } };
}
function fill(b: Book) {
  pagesBox.replaceChildren($<HTMLTemplateElement>(`template[data-text="${b.id}"]`).content.cloneNode(true)); pagesBox.scrollTop = 0;
  const i = books.indexOf(b);
  for (const btn of dialog.querySelectorAll<HTMLButtonElement>('[data-go]')) { const to = books[(i + Number(btn.dataset.go) + books.length) % books.length]; btn.setAttribute('aria-label', `${Number(btn.dataset.go) > 0 ? 'Next' : 'Previous'} book: ${to.title}`); }
}
function showFlat(b: Book) {
  shown = 'flat'; const { sheet } = plan(b);
  dialog.classList.add('flat'); dialog.classList.toggle('sheet', sheet); pagesBox.removeAttribute('style');
  if (sheet) { share(false); pagesBox.querySelectorAll('.side').forEach((s) => s.removeAttribute('style')); return; }
  const p = flatPages(b), O = p.left; Object.assign(pagesBox.style, { left: `${O.left}px`, top: `${O.top}px`, width: `${O.width * 2}px`, height: `${O.height}px` });
  set({ left: { ...p.left, left: 0, top: 0 }, right: { ...p.right, left: O.width, top: 0 } }, b);
}
/** Page text is set in faces the rest of the home page does not use, so measure again once they arrive. */
let laid: [Pages, Book] | null = null;
const loadFaces = () => Promise.all(["400 16px 'Literata Variable'", "700 16px 'Hanken Grotesk Variable'"].map((f) => document.fonts.load(f, 'Aa')));
let faces: Promise<unknown> | null = null;
function set(p: Pages, b: Book) { laid = [p, b]; lay(p, b); void (faces ??= loadFaces()).then(() => { if (laid?.[0] === p && current === b) lay(p, b); }); }
function progress(t: number, text: number) {
  pagesBox.style.opacity = String(text);
  if (leaving && t < 0.86 && dialog.open) dialog.close();
  if (!leaving && t === 1) judge();
  if (!force && t > 0 && t < 1 && performance.now() - movedAt > 4500) scene?.hurry();
}
function open(b: Book) {
  if (current && current !== b) { next = b; if (!leaving) close(true); return; }
  if (current === b && !leaving) return;
  const again = current === b;
  current = b; next = null; leaving = false; openedAt = movedAt = performance.now();
  if (!again) { links.get(b.id)?.focus({ preventScroll: true }); fill(b); }
  if (!dialog.open) dialog.showModal();
  document.documentElement.classList.add('reading');
  enter();
  if (scene?.has(b.id) && !calm.matches) {
    shown = '3d'; dialog.classList.remove('flat'); if (!again) { pagesBox.removeAttribute('style'); hold(); }
    const { sheet, at } = plan(b); dialog.classList.toggle('sheet', sheet); scene.hover(null);
    const p = scene.open(b.id, at, progress); if (!sheet) set(p, b);
  } else showFlat(b);
}
function finish() {                                            // back on the shelf
  if (dialog.open) dialog.close();
  const wasNext = next; current = null; leaving = false; next = null; pagesBox.replaceChildren(); dialog.classList.remove('flat', 'sheet');
  if (wasNext) return open(wasNext);
  document.documentElement.classList.remove('reading'); rest();
  leave();
}
/**
 * An open book adds one step to the browser's history, so Back closes it. Going back takes a moment, and a
 * new step must not be added until it is done, or the next Back would leave the site.
 */
function enter() { if (entry) return; entry = true; if (ignorePop) enterLater = true; else history.pushState({ reading: true }, ''); }
function leave() {
  if (!entry) return; entry = false;
  if (enterLater) { enterLater = false; return; }
  if (history.state?.reading) { ignorePop = true; history.back(); }
}
function close(keepEntry = false) {
  if (!current || leaving) { if (!keepEntry) next = null; return; }
  if (!keepEntry) next = null;
  leaving = true;
  if (shown === 'flat' || !scene) return finish();
  movedAt = performance.now(); scene.close(finish);
}
/** If the first book felt slow, spend less on the next one. */
function judge() {
  if (!scene || force === '3d') return;
  const f = scene.stats().frames.sort((a, b) => a - b), middle = f[f.length >> 1] ?? 0;
  if (f.length < 8 || middle < 38) return;
  if (sharp > 1) { sharp = 1; return; }
  if (++slow > 1) { try { sessionStorage.setItem('shelf', 'flat'); } catch { /* fine */ } gaveUp = true; }
}

// ───────────────────────── listening
for (const [id, a] of links) {
  const b = books.find((x) => x.id === id)!;
  a.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return; e.preventDefault(); open(b); });
  a.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') scene?.hover(id); });
  a.addEventListener('pointerleave', () => scene?.hover(null));
  a.addEventListener('focus', () => { if (a.matches(':focus-visible')) scene?.hover(id); });
  a.addEventListener('blur', () => scene?.hover(null));
}
dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
dialog.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); close(); }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') go(e.key === 'ArrowRight' ? 1 : -1);
});
const go = (by: number) => { if (current) open(books[(books.indexOf(current) + by + books.length) % books.length]); };
dialog.addEventListener('click', (e) => {
  const t = e.target as Element, btn = t.closest('button');
  if (btn?.dataset.go) return go(Number(btn.dataset.go));
  if (btn) return close();
  // Outside the book. The delay keeps a double-click from closing what it just opened
  if (t === dialog && performance.now() - openedAt > 450) close();
});
addEventListener('popstate', () => { if (ignorePop) { ignorePop = false; if (enterLater) { enterLater = false; history.pushState({ reading: true }, ''); } return; } if (current) { entry = false; close(); } });
if (history.state?.reading) history.replaceState(null, '');

let sized = 0;
const onSize = () => { cancelAnimationFrame(sized); sized = requestAnimationFrame(() => {
  if (scene && scene.kind !== kind()) { const reopen = current; if (reopen) finish(); scene.dispose(); scene = null; section.classList.remove('live'); freshCanvas(); void start(); return; }
  if (current && shown === 'flat') return showFlat(current);
  if (current && scene) { hold(); const { sheet, at } = plan(current); dialog.classList.toggle('sheet', sheet); const p = scene.reaim(at); if (sheet) { share(false); pagesBox.removeAttribute('style'); pagesBox.style.opacity = '1'; pagesBox.querySelectorAll('.side').forEach((s) => s.removeAttribute('style')); } else if (p) set(p, current); return; }
  rest();
}); };
new ResizeObserver(onSize).observe(section); addEventListener('resize', onSize);
calm.addEventListener('change', () => { if (!calm.matches) void start(); });

// Fetch the 3D version only once the page has settled and the shelf is close
const near = new IntersectionObserver(([e]) => {
  if (!e.isIntersecting) return; near.disconnect();
  if (!force && !interested) { waiting = true; return; }
  begin();
}, { rootMargin: '60% 0px' });
near.observe(section);
// …and the visitor has shown a sign of life. Until then the picture does the job
const SIGNS = ['scroll', 'pointermove', 'pointerdown', 'keydown'] as const;
let interested = false, waiting = false;
const sign = () => { interested = true; SIGNS.forEach((s) => removeEventListener(s, sign)); if (waiting) begin(); };
SIGNS.forEach((s) => addEventListener(s, sign, { passive: true }));
function begin() {
  faces ??= loadFaces();
  const later = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 200));
  const go = () => later(() => void start(), { timeout: 2500 });
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
}

if (force) Object.assign(window, { shelfTest: { get scene() { return scene; }, get state() { return { current: current?.id ?? null, next: next?.id ?? null, leaving, shown, t: scene?.t ?? null, gaveUp }; }, books, PICTURE_PAD, FRAME, lose: () => canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext() } });
