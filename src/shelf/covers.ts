/**
 * Cover and spine artwork, drawn to canvas from each book's settings.
 *
 * Everything is measured in millimetres. Each drawing goes to two canvases: the colour,
 * and a mask of what is stamped in foil. The mask makes foil shine and warms it on hover.
 */
import type { Book } from './types.ts';

type Ctx = CanvasRenderingContext2D;
export interface Art { color: HTMLCanvasElement; foil: HTMLCanvasElement }

const SERIF = '"Libre Baskerville Variable", "Libre Baskerville", Georgia, serif';
const SANS = '"Hanken Grotesk Variable", "Hanken Grotesk", Arial, sans-serif';
const MONO = '"Space Mono", "Courier New", monospace';
const TALL = 'Anton, Impact, "Arial Narrow", sans-serif';
export const FACES = [`600 20px ${SERIF}`, `italic 500 20px ${SERIF}`, `700 20px ${SANS}`, `400 20px ${MONO}`, `400 20px ${TALL}`];

function random(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
}

class Pen {
  readonly color: Ctx; readonly mask: Ctx;
  constructor(readonly W: number, readonly H: number, scale: number, readonly b: Book) {
    const make = () => {
      const c = document.createElement('canvas');
      c.width = Math.round(W * scale); c.height = Math.round(H * scale);
      const x = c.getContext('2d')!;
      x.scale(c.width / W, c.height / H);
      return x;
    };
    this.color = make(); this.mask = make();
    this.mask.fillStyle = '#000'; this.mask.fillRect(0, 0, W, H);
  }
  /** Stamped in foil: on the colour and the mask. */
  foil(draw: (c: Ctx) => void, tint = this.b.design.foil) {
    // Pressed into the surface: a shadow under the upper edge, a glint along the lower one
    for (const [d, edge] of [[-0.28, 'rgba(0,0,0,.42)'], [0.26, 'rgba(255,244,222,.2)']] as const) { this.color.save(); this.color.translate(d * 0.6, d); this.run(this.color, edge, draw); this.color.restore(); }
    this.run(this.color, tint, draw); this.run(this.mask, '#fff', draw); }
  /** Printed. Covers any foil beneath it. */
  ink(tint: string, draw: (c: Ctx) => void) { this.run(this.color, tint, draw); this.run(this.mask, '#000', draw); }
  private run(c: Ctx, tint: string, draw: (c: Ctx) => void) {
    c.save(); c.fillStyle = c.strokeStyle = tint; c.lineWidth = 0.6; c.lineCap = 'butt'; c.lineJoin = 'miter'; draw(c); c.restore();
  }
  /** The cloth itself, with a little unevenness and rubbed edges. */
  cloth(spine: boolean) {
    const { W, H } = this, c = this.color, r = random(this.b.id + spine);
    c.fillStyle = this.b.design.cloth; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) {
      const x = r() * W, y = r() * H, s = 12 + r() * 46, g = c.createRadialGradient(x, y, 0, x, y, s), up = r() > 0.5;
      g.addColorStop(0, up ? 'rgba(255,240,215,.05)' : 'rgba(0,0,0,.06)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
    if (spine) {
      const g = c.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, 'rgba(0,0,0,.34)'); g.addColorStop(0.16, 'rgba(0,0,0,0)'); g.addColorStop(0.84, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.34)');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
  }
  rub() {
    const { W, H } = this, c = this.color, r = random('rub' + this.b.id);
    for (let i = 0; i < 90; i++) {
      const top = r() > 0.5, x = r() * W, y = top ? r() * 1.6 : H - r() * 1.6;
      c.fillStyle = `rgba(255,240,215,${0.05 + r() * 0.1})`; c.fillRect(x, y, 0.4 + r() * 2.4, 0.3 + r() * 0.5);
    }
  }
}

interface Type { face: string; weight?: string; track?: number; lead?: number }
const font = (t: Type, size: number) => `${t.weight ?? '600'} ${size}px ${t.face}`;

function setType(c: Ctx, t: Type, size: number) {
  c.font = font(t, size);
  if ('letterSpacing' in c) (c as Ctx & { letterSpacing: string }).letterSpacing = `${(t.track ?? 0) * size}px`;
}
/** Largest size at which every line fits the given box. */
function fit(c: Ctx, lines: string[], t: Type, w: number, h: number) {
  setType(c, t, 10);
  const wide = Math.max(...lines.map((l) => c.measureText(l).width));
  return Math.min((w / wide) * 10, h / (lines.length * (t.lead ?? 1.12)));
}
function text(c: Ctx, lines: string[], t: Type, x: number, y: number, size: number, align: CanvasTextAlign = 'left') {
  setType(c, t, size); c.textAlign = align; c.textBaseline = 'alphabetic';
  lines.forEach((l, i) => c.fillText(l, x, y + i * size * (t.lead ?? 1.12)));
}
/** Title running down the spine, centred across it, filling the space between two heights. */
function down(c: Ctx, W: number, lines: string[], t: Type, y0: number, y1: number, across = 0.62, align: 'start' | 'middle' = 'middle', max = 99) {
  const size = Math.min(max, fit(c, lines, t, y1 - y0, W * across));
  const lead = size * (t.lead ?? 1.12);
  c.save(); c.translate(W / 2, align === 'middle' ? (y0 + y1) / 2 : y0); c.rotate(Math.PI / 2);
  setType(c, t, size); c.textAlign = align === 'middle' ? 'center' : 'left'; c.textBaseline = 'alphabetic';
  const cap = size * 0.71, block = cap + lead * (lines.length - 1);
  lines.forEach((l, i) => c.fillText(l, 0, -block / 2 + cap + i * lead));
  c.restore();
}
const line = (c: Ctx, x0: number, y0: number, x1: number, y1: number, w = 0.6) => { c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
const disc = (c: Ctx, x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const ring = (c: Ctx, x: number, y: number, r: number, w = 0.7) => { c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); };
const author = (c: Ctx, W: number, H: number, t: Type = { face: SANS, weight: '600', track: 0.12 }) => text(c, ['SEMILORE ATOLAGBE'], t, W / 2, H - 13, 4.4, 'center');

// ───────────────────────── one drawing per book
type Draw = { spine: (p: Pen) => void; front: (p: Pen) => void };

/** Herringbone floor */
function herringbone(c: Ctx, x: number, y: number, w: number, h: number, s: number, lw: number) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.lineWidth = lw;
  const L = s * 4, q = Math.SQRT1_2;
  const block = (ox: number, oy: number, bw: number, bh: number) => {
    const pts = [[ox, oy], [ox + bw, oy], [ox + bw, oy + bh], [ox, oy + bh]].map(([a, b]) => [x + w / 2 + (a - b) * q, y + (a + b) * q]);
    if (pts.every((p) => p[1] < y) || pts.every((p) => p[1] > y + h) || pts.every((p) => p[0] < x) || pts.every((p) => p[0] > x + w)) return;
    c.beginPath(); pts.forEach(([a, b], k) => (k ? c.lineTo(a, b) : c.moveTo(a, b))); c.closePath(); c.stroke();
  };
  for (let i = -70; i < 90; i++) for (let j = -8; j < 9; j++) { block(i * s + j * 2 * L, i * s, L, s); block(i * s + j * 2 * L, (i + 1) * s, s, L); }
  c.restore();
}
const floor: Draw = {
  spine(p) {
    const { W, H } = p;
    p.foil((c) => {
      herringbone(c, 0, 14, W, 38, 4.4, 0.6); herringbone(c, 0, H - 40, W, 22, 4.4, 0.6);
      for (const y of [11.5, 54.5, H - 42.5, H - 15.5]) line(c, 0, y, W, y, 1);
      down(c, W, p.b.design.spine.map((s) => s.toUpperCase()), { face: SERIF, weight: '700', track: 0.05 }, 64, H - 52, 0.6);
    });
  },
  front(p) {
    const { W, H } = p;
    p.foil((c) => {
      herringbone(c, 12, 12, W - 24, H * 0.56, 7.4, 0.7);
      c.lineWidth = 1.1; c.strokeRect(12, 12, W - 24, H - 24); line(c, 12, 12 + H * 0.56, W - 12, 12 + H * 0.56, 1.1);
      text(c, ['Floorkraft'], { face: SERIF, weight: '600' }, 21, H * 0.56 + 40, fit(c, ['Floorkraft'], { face: SERIF, weight: '600' }, W - 44, 40));
      text(c, ['How three branches came', 'to work the same way'], { face: SERIF, weight: 'italic 400', lead: 1.35 }, 21.5, H * 0.56 + 54, 7);
      text(c, ['SEMILORE ATOLAGBE'], { face: SANS, weight: '600', track: 0.12 }, 21.5, H - 20, 4.2);
    });
  },
};

/** A pasted label and a stock card where the last row does not agree */
const tally = (c: Ctx, n: number, x: number, y: number, h: number, seed: number) => {
  c.lineWidth = h * 0.09; c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const g = Math.floor(i / 5), k = i % 5, j = Math.sin(i * 7 + seed) * h * 0.05, gx = x + g * h * 1.15;
    c.beginPath();
    if (k < 4) { c.moveTo(gx + k * h * 0.2 + j, y + j); c.lineTo(gx + k * h * 0.2 - j, y + h + j); }
    else { c.moveTo(gx - h * 0.12, y + h * 0.78); c.lineTo(gx + h * 0.74, y + h * 0.2); }
    c.stroke();
  }
};
const ledger: Draw = {
  spine(p) {
    const { W, H } = p, y0 = 26, y1 = H - 62;
    p.foil((c) => { for (const y of [10, 13, H - 13, H - 10]) line(c, 0, y, W, y, 0.9); });
    p.ink('#E8DDC4', (c) => { c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 6; c.fillRect(W * 0.1, y0, W * 0.8, y1 - y0); });
    p.ink('#5E1F2B', (c) => { c.lineWidth = 0.7; c.strokeRect(W * 0.1 + 2, y0 + 2, W * 0.8 - 4, y1 - y0 - 4); });
    p.color.save(); p.color.fillStyle = '#2B1A16'; down(p.color, W, p.b.design.spine, { face: MONO, weight: '400', track: -0.02 }, y0 + 9, y1 - 9, 0.52); p.color.restore();
    p.mask.save(); p.mask.fillStyle = '#777'; down(p.mask, W, p.b.design.spine, { face: MONO, weight: '400', track: -0.02 }, y0 + 9, y1 - 9, 0.52); p.mask.restore();
    p.foil((c) => tally(c, 5, W / 2 - 6.4, H - 44, 17, 1));
  },
  front(p) {
    const { W, H } = p, x = 20, y = 24, w = W - 40, h = H - 76;
    p.foil((c) => { c.lineWidth = 0.9; c.strokeRect(9, 9, W - 18, H - 18); author(c, W, H - 6); });
    p.ink('#EAE0C8', (c) => { c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 14; c.shadowOffsetY = 5; c.fillRect(x, y, w, h); });
    p.ink('#2B1A16', (c) => {
      const t: Type = { face: MONO, weight: '400', track: -0.03, lead: 1.08 };
      text(c, ['Stock', 'Investigation'], t, x + 9, y + 21, fit(c, ['Stock', 'Investigation'], t, w - 18, 60));
      const top = y + 50, row = (h - 62) / 5, mid = x + w * 0.52;
      text(c, ['On paper'], { face: MONO, weight: '400' }, x + 9, top, 5); text(c, ['On the floor'], { face: MONO, weight: '400' }, mid + 5, top, 5);
      c.globalAlpha = 0.55; line(c, x + 9, top + 3.5, x + w - 9, top + 3.5, 0.7); line(c, mid, top - 5, mid, y + h - 9, 0.5);
      for (let i = 1; i < 5; i++) line(c, x + 9, top + 3.5 + i * row, x + w - 9, top + 3.5 + i * row, 0.3);
      c.globalAlpha = 1;
      [[9, 9], [12, 12], [7, 7], [14, 14], [13, 8]].forEach(([a, b], i) => { tally(c, a, x + 11, top + 8 + i * row, row * 0.55, i); tally(c, b, mid + 7, top + 8 + i * row, row * 0.55, i + 4); });
    });
    p.ink('#A5281F', (c) => {
      const top = y + 50, row = (h - 62) / 5; c.lineWidth = 1.3; c.beginPath();
      c.ellipse(x + w * 0.70, top + 3.5 + 4.5 * row, w * 0.2, row * 0.52, -0.06, 0.25, 6.7); c.stroke();
    });
  },
};

/** Phases of the moon, one of them framed */
function moon(c: Ctx, x: number, y: number, r: number, phase: number) {
  c.beginPath(); c.arc(x, y, r, -Math.PI / 2, Math.PI / 2);
  c.ellipse(x, y, Math.abs(phase) * r, r, 0, Math.PI / 2, -Math.PI / 2, phase < 0); c.fill();
}
const moons: Draw = {
  spine(p) {
    const { W, H } = p, r = Math.min(9, W * 0.135);
    p.foil((c) => {
      [-0.72, -0.05, 0.6].forEach((f, i) => moon(c, W / 2, 21 + i * r * 2.5, r, -f));
      down(c, W, p.b.design.spine, { face: SERIF, weight: '500', track: 0.01 }, 21 + r * 7.6, H - 26 - r * 2, 0.62);
      c.lineWidth = 1; c.strokeRect(W / 2 - r, H - 14 - r * 2, r * 2, r * 2);
    });
  },
  front(p) {
    const { W, H } = p, g = (W - 40) / 4;
    p.foil((c) => {
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const k = j * 4 + i, x = 20 + g * (i + 0.5), y = 24 + g * (j + 0.5), r = g * 0.33;
        if (k < 8) moon(c, x, y, r, -(-1 + (k / 7) * 2)); else { c.save(); c.translate(x, y); c.rotate(Math.PI); moon(c, 0, 0, r, -(1 - ((k - 8) / 7) * 2)); c.restore(); }
        if (k === 7) { c.lineWidth = 1.2; c.strokeRect(x - g * 0.45, y - g * 0.45, g * 0.9, g * 0.9); }
      }
      const y = 24 + g * 4 + 30;
      text(c, ['Moonframe'], { face: SERIF, weight: '500' }, 21, y, fit(c, ['Moonframe'], { face: SERIF, weight: '500' }, W - 42, 50));
      text(c, ['One record for stock, orders,', 'deliveries and money'], { face: SERIF, weight: 'italic 400', lead: 1.35 }, 21.5, y + 15, 6.4);
      text(c, ['SEMILORE ATOLAGBE'], { face: SANS, weight: '600', track: 0.12 }, 21.5, H - 16, 4.2);
    });
  },
};

/** Notes: ragged lines of writing */
const notes: Draw = {
  spine(p) {
    const { W, H } = p;
    p.ink('#EFE4C9', (c) => c.fillRect(0, H - 54, W, 34));
    p.foil((c) => {
      [0.62, 0.44, 0.56, 0.3].forEach((f, i) => c.fillRect(W * 0.18, H - 47 + i * 6, W * f, 1.7));
      down(c, W, p.b.design.spine, { face: SANS, weight: '800', track: -0.035 }, 16, H - 66, 0.62);
    });
  },
  front(p) {
    const { W, H } = p, r = random('jot');
    p.foil((c) => {
      const t: Type = { face: SANS, weight: '800', track: -0.045 };
      text(c, ['Jotstak'], t, 13, 50, fit(c, ['Jotstak'], t, W - 28, 60));
      text(c, ['Notes, kept like code'], { face: SANS, weight: '500' }, 15, 64, 7);
    });
    p.ink('#EFE4C9', (c) => c.fillRect(0, 84, W, H - 122));
    p.foil((c) => {
      for (let y = 98, i = 0; y < H - 52; y += 9.5, i++) {
        let x = 15 + [0, 0, 9, 9, 18, 9, 0, 0, 9, 0][i % 10];
        const end = W - 18 - r() * 60;
        while (x < end) { const w = 5 + r() * 19; c.fillRect(x, y, Math.min(w, end - x), 2.5); x += w + 3; }
      }
      text(c, ['SEMILORE ATOLAGBE'], { face: SANS, weight: '700', track: 0.1 }, 15, H - 16, 4.4);
    });
  },
};

/** Which hour, which day: circles sized by response */
const pulse: Draw = {
  spine(p) {
    const { W, H } = p;
    p.foil((c) => {
      const s = W * 0.2;
      [0.34, 0.62, 0.9, 0.5, 0.75, 0.3].forEach((f, i) => { disc(c, W / 2 - s * 0.9, H - 20 - i * s * 1.25, s * 0.5 * f); disc(c, W / 2 + s * 0.9, H - 20 - i * s * 1.25, s * 0.5 * (1.15 - f)); });
      down(c, W, p.b.design.spine, { face: SANS, weight: '700', track: -0.01, lead: 1.05 }, 16, H - 36 - s * 7.2, 0.6);
    });
  },
  front(p) {
    const { W, H } = p, n = 7, g = (W - 32) / n, r = random('pulse3');
    p.foil((c) => {
      for (let j = 0; j < 7; j++) for (let i = 0; i < n; i++) {
        const near = Math.exp(-((i - 4) ** 2 + (j - 4) ** 2) / 5), f = 0.1 + r() * 0.22 + near * 0.68;
        disc(c, 16 + g * (i + 0.5), 18 + g * (j + 0.5), g * 0.47 * Math.min(1, f));
      }
      const t: Type = { face: SANS, weight: '700', track: -0.025, lead: 1.02 }, L = ['Social Analytics', 'Tracker'];
      text(c, L, t, 17, 18 + g * 7 + 22, fit(c, L, t, W - 34, 46));
      text(c, ['SEMILORE ATOLAGBE'], { face: SANS, weight: '600', track: 0.12 }, 17.5, H - 14, 4.2);
    });
  },
};

/** Delivery routes out of one depot */
const NODES = [[0.5, 0.42], [0.2, 0.16], [0.78, 0.12], [0.9, 0.4], [0.72, 0.74], [0.32, 0.84], [0.1, 0.58], [0.34, 0.34], [0.64, 0.28], [0.52, 0.66]];
const ROADS = [[0, 7, 1], [0, 8, 2], [0, 3], [0, 9, 4], [9, 5], [0, 6]];
const routes: Draw = {
  spine(p) {
    const { W, H } = p;
    p.foil((c) => {
      const x = W / 2; line(c, x, 0, x, 30, 1.6); ring(c, x, 36, 6, 1.6); disc(c, x, 36, 2.4);
      down(c, W, p.b.design.spine, { face: SANS, weight: '600', track: -0.01, lead: 1.08 }, 50, H - 60, 0.6);
    });
    p.ink('#EDE6D4', (c) => c.fillRect(0, H - 50, W, 36));
    p.foil((c) => down(c, W, ['PRACTICE'], { face: SANS, weight: '700', track: 0.08 }, H - 47, H - 17, 0.3));
  },
  front(p) {
    const { W, H } = p, bh = H * 0.56, X = (i: number) => 14 + NODES[i][0] * (W - 28), Y = (i: number) => 14 + NODES[i][1] * bh;
    p.foil((c) => {
      for (const r of ROADS) { c.lineWidth = 1.7; c.lineJoin = 'round'; c.beginPath(); r.forEach((n, i) => (i ? c.lineTo(X(n), Y(n)) : c.moveTo(X(n), Y(n)))); c.stroke(); }
    });
    p.ink(p.b.design.cloth, (c) => NODES.forEach((_, i) => disc(c, X(i), Y(i), i ? 5 : 9)));
    p.foil((c) => {
      NODES.forEach((_, i) => { ring(c, X(i), Y(i), i ? 3.6 : 7, 1.6); if (!i) disc(c, X(i), Y(i), 3); });
      const t: Type = { face: SANS, weight: '600', track: -0.02, lead: 1.05 }, L = ['Logistics', 'Operations', 'Dashboard'];
      text(c, L, t, 15, bh + 40, fit(c, L, t, W - 60, 58));
      text(c, ['SEMILORE ATOLAGBE'], { face: SANS, weight: '600', track: 0.12 }, 15.5, H - 12, 4.2);
    });
    p.ink('#EDE6D4', (c) => c.fillRect(W - 50, bh + 25, 50, 12));
    p.foil((c) => text(c, ['PRACTICE PROJECT'], { face: SANS, weight: '700', track: 0.05 }, W - 46, bh + 32.6, 4.3));
  },
};

/** What is under the ground */
const pipes: Draw = {
  spine(p) {
    const { W, H } = p;
    p.foil((c) => {
      line(c, 0, 22, W, 22, 1.1);
      const w = 1.5, x = [0.24, 0.5, 0.76].map((f) => f * W);
      line(c, x[0], 22, x[0], 40, w); line(c, x[1], 22, x[1], 33, w); line(c, x[2], 22, x[2], 36, w);
      [[x[0], 41], [x[1], 34], [x[2], 37]].forEach(([a, b]) => c.fillRect(a - 2.6, b, 5.2, 2.6));
      down(c, W, p.b.design.spine, { face: SERIF, weight: '500', lead: 1.16 }, 54, H - 26, 0.6);
      line(c, 0, H - 14, W, H - 14, 1.1);
    });
  },
  front(p) {
    const { W, H } = p, g = H * 0.33;
    p.foil((c) => {
      line(c, 0, g, W, g, 1.2);
      c.lineWidth = 0.9; c.strokeRect(W * 0.40, g - 26, W * 0.2, 26); c.beginPath(); c.moveTo(W * 0.37, g - 26); c.lineTo(W * 0.5, g - 41); c.lineTo(W * 0.63, g - 26); c.closePath(); c.stroke();
      c.strokeRect(W * 0.475, g - 13, W * 0.05, 13);
      const run = (pts: number[][], w: number) => { c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x * W, y) : c.moveTo(x * W, y))); c.stroke(); };
      run([[0.5, g], [0.5, g + 15], [0.17, g + 15], [0.17, H]], 3.2);
      run([[0.55, g], [0.55, g + 23], [0.86, g + 23], [0.86, g + 40], [1, g + 40]], 2);
      run([[0.45, g], [0.45, g + 8], [0, g + 8]], 1.3);
      run([[0.6, g], [0.6, g + 8], [1, g + 8]], 1.3);
      [[0.17, g + 34], [0.86, g + 31], [0.5, g + 9]].forEach(([x, y]) => c.fillRect(x * W - 4.4, y, 8.8, 3.4));
      const t: Type = { face: SERIF, weight: '500', lead: 1.16 }, L = ['The Invisible', 'Infrastructure', 'Nobody', 'Talks About'];
      text(c, L, t, W * 0.25, g + 64, fit(c, L, t, W * 0.68, 78));
      text(c, ['SEMILORE ATOLAGBE'], { face: SANS, weight: '600', track: 0.12 }, W * 0.255, H - 14, 4.2);
    });
  },
};

/** A field of points, some of which mean something */
const PATH = [[1, 9], [2, 8], [3, 8], [4, 6], [5, 5], [6, 5], [7, 3], [8, 2]];
const points: Draw = {
  spine(p) {
    const { W, H } = p;
    p.foil((c) => {
      const n = 5, g = (W * 0.72) / (n - 1), x0 = W * 0.14;
      for (let j = 0; j < 5; j++) for (let i = 0; i < n; i++) disc(c, x0 + i * g, 16 + j * g, i === 4 - j ? g * 0.33 : g * 0.09);
      down(c, W, p.b.design.spine, { face: SERIF, weight: '600', lead: 1.16 }, 16 + g * 5.2, H - 18, 0.56);
    });
  },
  front(p) {
    const { W, H } = p, n = 10, g = (W - 34) / (n - 1);
    p.foil((c) => {
      for (let j = 0; j < 11; j++) for (let i = 0; i < n; i++) disc(c, 17 + i * g, 20 + j * g, PATH.some(([a, b]) => a === i && b === j) ? 3 : 0.8);
      c.lineWidth = 0.9; c.beginPath(); PATH.forEach(([i, j], k) => (k ? c.lineTo(17 + i * g, 20 + j * g) : c.moveTo(17 + i * g, 20 + j * g))); c.stroke();
      const t: Type = { face: SERIF, weight: '600', lead: 1.14 }, L = ['How I Think', 'About Data'];
      text(c, L, t, 16, 20 + g * 10 + 28, fit(c, L, t, W - 40, 44));
      text(c, ['SEMILORE ATOLAGBE'], { face: SANS, weight: '600', track: 0.12 }, 16.5, H - 12, 4.2);
    });
  },
};

/** A paperback mystery on a ridge */
function palm(c: Ctx, x: number, y: number, s: number) {
  c.lineWidth = s * 0.07; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * 0.06, y - s * 0.5, x + s * 0.18, y - s); c.stroke();
  for (const a of [-2.9, -2.35, -1.75, -1.15, -0.55, 0.02]) {
    c.lineWidth = s * 0.085; c.beginPath(); const tx = x + s * 0.18, ty = y - s;
    c.moveTo(tx, ty); c.quadraticCurveTo(tx + Math.cos(a) * s * 0.36, ty + Math.sin(a) * s * 0.36, tx + Math.cos(a) * s * 0.6, ty + Math.sin(a) * s * 0.28 + s * 0.2); c.stroke();
  }
}
const pulp: Draw = {
  spine(p) {
    const { W, H } = p;
    p.ink('#94402D', (c) => c.fillRect(0, H - 58, W, 46));
    p.ink('#E9DFC6', (c) => { palm(c, W * 0.38, H - 18, 24); });
    p.foil((c) => down(c, W, p.b.design.spine.map((s) => s.toUpperCase()), { face: TALL, weight: '400', track: 0.015, lead: 1.1 }, 15, H - 68, 0.6));
  },
  front(p) {
    const { W, H } = p, y = H * 0.42;
    p.foil((c) => {
      const t: Type = { face: TALL, weight: '400', track: 0.005, lead: 1.1 }, L = ['THE', 'PALMRIDGE', 'PROBLEM'];
      let at = 18; for (const l of L.slice(1)) { const s = fit(c, [l], t, W - 28, 60); at += s * 0.86; text(c, [l], t, 14, at, s); at += 6; }
      text(c, ['The'], { face: SERIF, weight: 'italic 500' }, 14.5, 14.5, 8);
    });
    p.ink('#94402D', (c) => c.fillRect(0, y + 10, W, H));
    p.ink('#E3B25C', (c) => disc(c, W * 0.62, y + 58, 28));
    p.ink('#2C2F1E', (c) => {
      c.beginPath(); c.moveTo(0, H * 0.80); c.quadraticCurveTo(W * 0.3, H * 0.66, W * 0.55, H * 0.75); c.quadraticCurveTo(W * 0.8, H * 0.83, W, H * 0.72); c.lineTo(W, H); c.lineTo(0, H); c.fill();
      palm(c, W * 0.22, H * 0.74, 50); palm(c, W * 0.40, H * 0.74, 34); palm(c, W * 0.86, H * 0.80, 42);
    });
    p.ink('#E9DFC6', (c) => { text(c, ['A simulated case file'], { face: SERIF, weight: 'italic 500' }, 14, H - 21, 7); text(c, ['SEMILORE ATOLAGBE'], { face: SANS, weight: '600', track: 0.12 }, 14.5, H - 11, 4.2); });
  },
};

/** Leather, raised bands, and a machine that has not left the ground */
function helicopter(c: Ctx, x: number, y: number, s: number) {
  c.lineWidth = s * 0.018; c.lineJoin = c.lineCap = 'round';
  const L = (pts: number[][]) => { c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(x + a * s, y + b * s) : c.moveTo(x + a * s, y + b * s))); c.stroke(); };
  c.beginPath(); c.ellipse(x, y, s * 0.24, s * 0.16, 0, 0, 7); c.stroke();
  c.beginPath(); c.arc(x - s * 0.06, y, s * 0.155, Math.PI * 0.62, Math.PI * 1.55); c.stroke();
  L([[0.21, -0.07], [0.72, -0.15], [0.80, -0.30], [0.85, -0.30], [0.83, -0.10], [0.2, 0.07]]);
  L([[0, -0.16], [0, -0.25]]); L([[-0.62, -0.25], [0.62, -0.25]]);
  L([[-0.1, 0.15], [-0.14, 0.26]]); L([[0.12, 0.14], [0.15, 0.26]]); L([[-0.32, 0.22], [-0.26, 0.26], [0.3, 0.26]]);
  c.beginPath(); c.arc(x + s * 0.84, y - s * 0.2, s * 0.09, 0, 7); c.stroke();
}
const memoir: Draw = {
  spine(p) {
    const { W, H } = p, bands = [30, 62, H - 62, H - 30];
    for (const y of bands) {
      const g = p.color.createLinearGradient(0, y - 5, 0, y + 6);
      g.addColorStop(0, 'rgba(255,225,180,0)'); g.addColorStop(0.3, 'rgba(255,225,180,.30)'); g.addColorStop(0.55, 'rgba(0,0,0,0)'); g.addColorStop(0.8, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      p.color.fillStyle = g; p.color.fillRect(0, y - 5, W, 11);
    }
    p.foil((c) => {
      for (const y of bands) { line(c, 0, y - 6.5, W, y - 6.5, 0.5); line(c, 0, y + 7, W, y + 7, 0.5); }
      helicopter(c, W * 0.44, 48, W * 0.6);
      down(c, W, p.b.design.spine, { face: SERIF, weight: 'italic 500', lead: 1.1 }, 76, H - 76, 0.5);
    });
  },
  front(p) {
    const { W, H } = p;
    p.foil((c) => {
      c.lineWidth = 0.6; c.strokeRect(10, 10, W - 20, H - 20); c.lineWidth = 1.2; c.strokeRect(13, 13, W - 26, H - 26);
      helicopter(c, W * 0.45, H * 0.36, W * 0.56);
      line(c, 28, H * 0.36 + W * 0.56 * 0.27, W - 28, H * 0.36 + W * 0.56 * 0.27, 0.6);
      const t: Type = { face: SERIF, weight: 'italic 500', lead: 1.12 }, L = ['How I Got Here'];
      text(c, L, t, W / 2, H * 0.66, fit(c, L, t, W - 56, 40), 'center'); author(c, W, H - 14);
    });
  },
};

/** For any new book that does not have its own drawing yet. */
const plain: Draw = {
  spine(p) {
    const { W, H } = p;
    p.foil((c) => {
      for (const y of [13, 17, H - 17, H - 13]) line(c, 0, y, W, y, 0.8);
      down(c, W, p.b.design.spine, { face: SERIF, weight: '600' }, 28, H - 28, 0.58);
    });
  },
  front(p) {
    const { W, H } = p, words = p.b.title.split(' '), L: string[] = [];
    for (const w of words) { const last = L[L.length - 1]; if (last && (last + ' ' + w).length < 15) L[L.length - 1] = last + ' ' + w; else L.push(w); }
    p.foil((c) => {
      c.lineWidth = 1; c.strokeRect(12, 12, W - 24, H - 24);
      const t: Type = { face: SERIF, weight: '600', lead: 1.16 };
      text(c, L, t, 22, H * 0.3, fit(c, L, t, W - 44, H * 0.45)); author(c, W, H - 10);
    });
  },
};

export const COVERS: Record<string, Draw> = { floor, ledger, moons, notes, pulse, routes, pipes, points, pulp, memoir, plain };

export function drawSpine(b: Book, w: number, h: number, scale: number): Art {
  const p = new Pen(w * 100, h * 100, scale, b);
  p.cloth(true); (COVERS[b.design.cover] ?? plain).spine(p); p.rub();
  return { color: p.color.canvas, foil: p.mask.canvas };
}
export function drawFront(b: Book, w: number, h: number, scale: number): Art {
  const p = new Pen(w * 100, h * 100, scale, b);
  p.cloth(false); (COVERS[b.design.cover] ?? plain).front(p); p.rub();
  return { color: p.color.canvas, foil: p.mask.canvas };
}
