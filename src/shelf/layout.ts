/**
 * Where everything stands, and where it lands on screen.
 *
 * Pure numbers: no DOM and no WebGL. Astro uses this at build time to place the
 * links over the books, and the 3D scene uses the same functions at run time, so
 * the two can never disagree.
 *
 * 1 unit = 10 cm. x runs right, y up, z towards the viewer. The front of the shelf is z = 0.
 */
import type { Book, ShelfKind } from './types.ts';

// These match tools/blender/build.py
export const BOARD = 0.42, SIDE = 0.36, CLEAR = 2.95, DEPTH = 2.3, PLINTH = 0.34;
export const INTERIOR: Record<ShelfKind, number> = { wide: 6.8, narrow: 4.5 };

/** The part of the world the frame shows at z = 0. The frame never changes shape. */
export const FRAME: Record<ShelfKind, { w: number; h: number; cy: number }> = {
  wide: { w: 8.4, h: 7.95, cy: 3.975 },
  narrow: { w: 5.1, h: 7.95, cy: 3.975 },
};
/**
 * The reader stands: the eye is above the shelf, so the tops of the books and their pages show.
 * The lens is shifted, not tilted, so everything upright stays upright. CAMERA is the distance from the front.
 */
export const CAMERA = 15, EYE = 8.7;

export const tierFloor = (tier: Book['tier']) => (tier === 'writing' ? PLINTH + BOARD : PLINTH + 2 * BOARD + CLEAR);
export const railCentre = (tier: Book['tier']) => tierFloor(tier) - BOARD / 2;

export interface Placed {
  id: string;
  /** Left edge, floor and front of the spine. */
  x: number; y: number; z: number;
  w: number; h: number; d: number;
}
export interface PlacedProp { id: 'helicopter'; x: number; y: number; z: number; scale: number; turn: number }
export interface Arrangement { books: Placed[]; props: PlacedProp[]; dropped: string[] }

const GAP = 0.022;
const SETBACK = [0.13, 0.2, 0.15, 0.24, 0.17, 0.12, 0.21];
const MIN_THICKNESS = 0.42;

/** Books of one tier side by side from x. Thins them if they do not fit; drops the last ones only if that is not enough. */
function row(books: Book[], tier: Book['tier'], x: number, room: number) {
  const natural = books.map((b) => b.design.thickness / 10);
  const list = [...books];
  let k = 1;
  const width = () => list.reduce((s, _, i) => s + Math.max(MIN_THICKNESS, natural[i] * k) + GAP, 0);
  while (width() > room && k > 0.3) k -= 0.02;
  const dropped: string[] = [];
  while (width() > room && list.length) dropped.unshift(list.pop()!.id);
  const placed = list.map((b, i) => {
    const w = k === 1 ? natural[i] : Math.max(MIN_THICKNESS, natural[i] * k);
    const p: Placed = { id: b.id, x, y: tierFloor(tier), z: -SETBACK[i % SETBACK.length], w, h: b.design.height / 10, d: b.design.depth / 10 };
    x += w + GAP;
    return p;
  });
  return { placed, end: x, dropped };
}

export function arrange(books: Book[], kind: ShelfKind): Arrangement {
  const half = INTERIOR[kind] / 2;
  const up = books.filter((b) => b.tier === 'works');
  const low = books.filter((b) => b.tier === 'writing');
    const props: PlacedProp[] = [];

  const inset = kind === 'wide' ? 0.34 : 0.1;
  const a = row(up, 'works', -half + inset, INTERIOR[kind] - inset - 0.06);

  // The lower row ends against the right-hand side, so nothing else is needed to hold it up
  const lowRoom = INTERIOR[kind] - 0.12;
  const wide0 = row(low, 'writing', 0, lowRoom).end;
  const start = kind === 'wide' ? half - 0.3 - wide0 : -half + 0.1;
  const b = row(low, 'writing', start, lowRoom);
  // The one object on the shelf belongs to "How I Got Here". It leaves when the books need the room
  if (start + half > 2.3) props.push({ id: 'helicopter', x: (start - half) / 2 - 0.08, y: tierFloor('writing'), z: -1, scale: 0.86, turn: -0.42 });

  return { books: [...a.placed, ...b.placed], props, dropped: [...a.dropped, ...b.dropped] };
}

/** World point to a position in the frame, as fractions from the top left. */
export function project(kind: ShelfKind, x: number, y: number, z: number): [number, number] {
  const f = FRAME[kind], k = CAMERA / (CAMERA - z);
  return [(x * k) / f.w + 0.5, 0.5 - (EYE + (y - EYE) * k - f.cy) / f.h];
}

/** The link that covers a spine: percentages of the frame. */
export function hitBox(kind: ShelfKind, p: Placed) {
  const [l, t] = project(kind, p.x, p.y + p.h, p.z);
  const [r, b] = project(kind, p.x + p.w, p.y, p.z);
  const pct = (n: number) => +(n * 100).toFixed(3);
  return { left: pct(l), top: pct(t), width: pct(r - l), height: pct(b - t) };
}

/** The still picture of the shelf reaches this far past the frame on each side, to include its shadow. */
export const PICTURE_PAD: Record<ShelfKind, number> = { wide: 0.08, narrow: 0 };
