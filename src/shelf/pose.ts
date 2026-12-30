/**
 * The whole journey of a book as a function of one number.
 *
 * t = 0 is a book on the shelf and t = 1 is a book open in front of the reader.
 * Nothing here remembers what happened before, so a book can stop, reverse or be
 * interrupted anywhere and still be in a valid position.
 */
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (x: number) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
/** Eased progress through the part of t between a and b. */
export const span = (t: number, a: number, b: number) => smooth((t - a) / (b - a));

export interface Size { w: number; h: number; d: number }
/** Where the open book should end up: centre of the spread, or of the closed cover. */
export interface Reading { x: number; y: number; z: number; closedX: number }

export interface Pose {
  /** Origin of the book: the hinge between spine and back board. */
  x: number; y: number; z: number;
  /** 90° = spine to the viewer, 0 = front cover to the viewer. */
  turn: number;
  tip: number;
  /** Spine rolling flat, front cover swinging, both in radians. */
  spine: number; cover: number;
  /** How far the pages have turned, 0–1. */
  pages: number;
  /** 0–1: how much the neighbours have settled into the gap. */
  settle: number;
  scrim: number;
  /** Text on the pages. */
  text: number;
}

export const CLEAR_AT = 0.24;

export function pose(t: number, hover: number, rest: { x: number; y: number; z: number }, s: Size, read: Reading): Pose {
  const out = span(t, 0, CLEAR_AT);
  const fly = span(t, 0.17, 0.56);
  const spin = span(t, 0.215, 0.54);
  const cover = span(t, 0.5, 0.88);
  const lie = span(t, 0.6, 0.93);
  const lift = hover * 0.2 * (1 - out);
  const clearZ = s.d + 0.5;                       // the back edge has passed the front rail
  const zOut = lerp(rest.z, clearZ, out) + lift;
  const x0 = rest.x, y0 = rest.y + s.h / 2;
  // Closed, the cover is centred. Open, the spine is.
  const x1 = lerp(read.closedX, read.x + s.w / 2, lie);
  const turn = (1 - spin) * (Math.PI / 2);
  return {
    x: lerp(x0, x1, fly),
    y: lerp(y0, read.y, fly) + Math.sin(Math.PI * fly) * 0.12,
    // Step back while the cover swings through, so it never looms at the reader
    z: lerp(zOut, read.z, fly) - Math.sin(Math.PI * clamp((t - 0.4) / 0.56)) ** 2 * 3.4,
    turn,
    tip: hover * 0.022 * (1 - out) - Math.sin(Math.PI * span(t, 0.2, 0.62)) * 0.07,
    spine: lie * (Math.PI / 2),
    cover: cover * Math.PI,
    pages: span(t, 0.56, 0.96),
    settle: span(t, 0.2, 0.4),
    scrim: span(t, 0.26, 0.56),
    text: span(t, 0.9, 1),
  };
}

export const LEAVES = 22;
export const COVER = 0.055;          // thickness of the boards
const SI = 1.37076;                  // ∫ sin(u)/u from 0 to π/2: turns a wanted height into a bend radius
const CI = 0.55680;                  // ∫ (1 − cos u)/u over the same range: width lost to the bend

const BEVEL = 0.07;
const leafWidth = (s: Size) => (s.w - 2 * COVER) / LEAVES;
const heightAt = (s: Size, f: number) => COVER + (f + 0.5) * leafWidth(s) - 0.045;
/** Where a leaf meets the spine, from the board. */
const along0 = (s: Size, f: number) => COVER + (f + 0.5) * leafWidth(s);

/** Side view of one leaf: points along its middle, from the spine outwards. */
export function leaf(i: number, p: Pose, s: Size, segments: number, out: Float32Array) {
  const block = s.w - 2 * COVER, tl = block / LEAVES, half = LEAVES / 2;
  const along = COVER + (i + 0.5) * tl;                     // position on the spine
  const c0 = Math.cos(p.spine), s0 = Math.sin(p.spine);
  const inner = 0.045;
  let x = -along * s0 + inner * c0, z = along * c0 + inner * s0;
  const left = i >= half;
  const fromCover = left ? LEAVES - 1 - i : i;              // 0 = the leaf against the board
  const height = COVER + (fromCover + 0.5) * tl - inner;
  const bend = Math.max(0.012, height / SI);
  // Leaves follow the cover one after another
  const turned = left ? span(p.pages, (fromCover / half) * 0.42, 0.58 + (fromCover / half) * 0.42) : 0;
  const rest = Math.min(turned * Math.PI, p.cover);
  const hollow = -1 + (2 * (i + 0.5)) / LEAVES;
  // As the spine rolls flat, the leaves slide until their edges almost line up, as they do in a rounded book
  const base = leafLength(s) - 0.045 * (1 - hollow * hollow);
  const slide = along0(s, fromCover) - along0(s, 0) + leafLength(s) - base - BEVEL * (fromCover / (half - 1)) + CI * ((heightAt(s, fromCover) - heightAt(s, 0)) / SI);
  const length = base + (p.spine / (Math.PI / 2)) * slide;
  const lag = Math.sin(rest) * (left ? 0.55 : 0);
  const ds = length / segments;
  for (let k = 0; k <= segments; k++) {
    const u = k / segments;
    const a = rest + (p.spine - rest) * Math.exp(-(u * length) / bend) - lag * u * u;
    out[k * 3] = x; out[k * 3 + 1] = z; out[k * 3 + 2] = a;
    x += Math.cos(a) * ds; z += Math.sin(a) * ds;
  }
  return tl;
}
export const leafLength = (s: Size) => s.d - 0.115;
export const pageHeight = (s: Size) => s.h - 0.14;

/** Flat extent of the two open pages, measured from the book's origin. */
export function openPages(s: Size) {
  const block = s.w - 2 * COVER, tl = block / LEAVES;
  const h = heightAt(s, LEAVES / 2 - 1);
  const reach = s.w / 2 - along0(s, 0) + leafLength(s) - BEVEL - CI * (heightAt(s, 0) / SI);
  return { top: 0.045 + h + tl / 2, centre: -s.w / 2, reach, gutter: (h / SI) * 2.1, height: pageHeight(s) };
}
