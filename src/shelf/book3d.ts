/** One hardback: boards on hinges, a spine, and pages that turn. */
import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, Mesh, MeshStandardMaterial, SRGBColorSpace, Texture,
} from 'three';
import type { Book } from './types.ts';
import type { Placed } from './layout.ts';
import { drawFront, drawSpine, type Art } from './covers.ts';
import { COVER, LEAVES, leaf, leafHeight, leafLength, pageHeight, type Pose, type Size } from './pose.ts';

/** Size of the hardback in book.glb. */
const BASE = { h: 2.4, d: 1.6, w: 0.6 };
export type Parts = Record<'front' | 'back' | 'front_joint' | 'back_joint' | 'spine' | 'pages' | 'headbands', BufferGeometry>;

/** Resize without stretching the rounded edges: move the far half of the vertices, leave the near half alone. */
function resize(src: BufferGeometry, s: Size, how: 'board' | 'joint' | 'spine' | 'pages' | 'band', flip = false) {
  const g = src.clone(), p = g.getAttribute('position') as BufferAttribute, dh = (s.h - BASE.h) / 2, dd = s.d - BASE.d;
  for (let i = 0; i < p.count; i++) {
    p.setY(i, p.getY(i) + Math.sign(p.getY(i)) * dh);
    if ((how === 'board' || how === 'pages') && p.getX(i) > BASE.d / 2) p.setX(i, p.getX(i) + dd);
    if (how === 'spine') p.setZ(i, p.getZ(i) * (s.w / BASE.w));
    if (how === 'pages' || how === 'band') p.setZ(i, p.getZ(i) * ((s.w - 2 * COVER) / (BASE.w - 2 * COVER)));
  }
  g.computeBoundingBox(); g.computeBoundingSphere();
  if (how === 'board' || how === 'spine') {        // artwork runs edge to edge
    const { min, max } = g.boundingBox!, uv = g.getAttribute('uv') as BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const u = how === 'spine' ? (p.getZ(i) - min.z) / (max.z - min.z) : (p.getX(i) - min.x) / (max.x - min.x);
      uv.setXY(i, flip ? 1 - u : u, 1 - (p.getY(i) - min.y) / (max.y - min.y));
    }
  }
  return g;
}

export interface Shared {
  parts: Parts; edges: Texture; band: Texture;
  /** Surface of each binding, as a normal map. */
  grain: Record<Book['design']['binding'], Texture | null>;
  /** Darkens a book according to how deep in the shelf each pixel is. */
  shade: (m: MeshStandardMaterial, glow?: { value: number }) => void;
}

const SEG = 18;
/** How each binding takes the light. */
const BINDING = { cloth: { roughness: 0.84, bump: 0.5, tile: 0.15 }, leather: { roughness: 0.52, bump: 0.5, tile: 0.38 }, printed: { roughness: 0.6, bump: 0, tile: 1 } } as const;
/** One repeat of the page-edge texture covers this much thickness. */
const SHEETS = 0.5;

export class Book3D {
  readonly group = new Group();
  readonly size: Size;
  hover = 0;
  private spineHinge = new Group();
  private frontHinge = new Group();
  private glow = { value: 0 };
  private cloth: MeshStandardMaterial;
  private front: MeshStandardMaterial;
  private block: Mesh;
  private paper: MeshStandardMaterial;
  private leaves?: Mesh<BufferGeometry, MeshStandardMaterial[]>;
  private junk: { dispose(): void }[] = [];
  private frontDrawn = false;
  private row = new Float32Array((SEG + 1) * 3);

  constructor(readonly book: Book, readonly rest: Placed, private shared: Shared, private anisotropy: number) {
    const s = (this.size = { w: rest.w, h: rest.h, d: rest.d }), { parts } = shared, d = book.design, look = BINDING[d.binding], grain = shared.grain[d.binding];
    const grainFor = (w: number, h: number) => { if (!grain) return null; const t = grain.clone(); t.repeat.set(w / look.tile, h / look.tile); this.junk.push(t); return t; };
    const make = (w: number, h: number, extra: Partial<MeshStandardMaterial> = {}) => {
      const m = new MeshStandardMaterial({ roughness: look.roughness, normalMap: grainFor(w, h), ...extra } as object);
      m.normalScale.setScalar(look.bump); this.junk.push(m); return m;
    };
    this.cloth = make(s.d, s.h, { color: new Color(d.cloth) }); shared.shade(this.cloth);
    const end = new MeshStandardMaterial({ color: d.endpaper, roughness: 0.92 }); shared.shade(end);
    this.front = make(s.d, s.h, { color: new Color(d.cloth) }); shared.shade(this.front, this.glow);
    const spine = make(s.w, s.h); this.paint(spine, drawSpine(book, s.w, s.h, 3.3)); shared.shade(spine, this.glow);
    const sheets = shared.edges.clone(); sheets.repeat.x = (s.w - 2 * COVER) / SHEETS;
    const paper = this.paper = new MeshStandardMaterial({ color: d.paper, map: sheets, bumpMap: sheets, bumpScale: 0.5, roughness: 0.96 }); shared.shade(paper);
    const silk = new MeshStandardMaterial({ color: d.foil, map: shared.band, roughness: 0.6 }); shared.shade(silk);
    this.junk.push(end, paper, sheets, silk);

    const mesh = (g: BufferGeometry, m: MeshStandardMaterial | MeshStandardMaterial[]) => {
      const o = new Mesh(g, m); o.castShadow = o.receiveShadow = true; this.junk.push(g); return o;
    };
    // Board geometry comes in two groups, cloth outside and endpaper inside, split into two meshes by the exporter
    const inner = (g: BufferGeometry) => (g.userData.inside as BufferGeometry);
    const back = new Group(), frontBoard = new Group();
    back.add(mesh(resize(parts.back, s, 'board', true), this.cloth), mesh(resize(inner(parts.back), s, 'board', true), end), mesh(resize(parts.back_joint, s, 'joint'), this.cloth));
    frontBoard.add(mesh(resize(parts.front, s, 'board'), this.front), mesh(resize(inner(parts.front), s, 'board'), end), mesh(resize(parts.front_joint, s, 'joint'), this.cloth));
    back.position.z = COVER / 2; frontBoard.position.z = -COVER / 2;
    const spineMesh = mesh(resize(parts.spine, s, 'spine'), spine); spineMesh.position.z = s.w / 2;
    const bands = mesh(resize(parts.headbands, s, 'band'), silk); bands.position.z = s.w / 2;
    this.block = mesh(resize(parts.pages, s, 'pages'), paper); this.block.position.z = s.w / 2;
    this.frontHinge.position.z = s.w; this.frontHinge.add(frontBoard);
    this.spineHinge.add(spineMesh, bands, this.frontHinge);
    this.group.add(back, this.spineHinge, this.block);
  }

  private paint(m: MeshStandardMaterial, art: Art) {
    for (const [slot, canvas] of [['map', art.color], ['metalnessMap', art.foil]] as const) {
      const t = new CanvasTexture(canvas); t.flipY = false; t.anisotropy = this.anisotropy;
      if (slot === 'map') t.colorSpace = SRGBColorSpace;
      m[slot] = t; this.junk.push(t);
    }
    m.color.set('#fff');
    const f = new Color(this.book.design.foil);           // pale foil is metal, dark foil is ink
    m.metalness = 0.3 * f.r + 0.6 * f.g + 0.1 * f.b > 0.12 ? 0.42 : 0;
    m.needsUpdate = true;
  }

  /** The front cover is only drawn when someone reaches for the book. */
  prepare() {
    if (this.frontDrawn) return;
    this.frontDrawn = true;
    this.paint(this.front, drawFront(this.book, this.size.d - 0.1, this.size.h, 4.6));
  }

  apply(p: Pose, t: number) {
    this.group.position.set(p.x, p.y, p.z);
    this.group.rotation.set(p.tip, p.turn, 0, 'XYZ');
    this.spineHinge.rotation.y = -p.spine;
    this.frontHinge.rotation.y = -(p.cover - p.spine);
    this.glow.value = this.hover * (1 - Math.min(1, t * 5));
    const open = t > 0.12;
    if (open) { this.prepare(); this.buildLeaves(); this.bendLeaves(p); }
    if (this.leaves) this.leaves.visible = open;
    this.block.visible = !open;
  }

  private buildLeaves() {
    if (this.leaves) return;
    const per = (SEG + 1) * 8 + 4, n = per * LEAVES, g = new BufferGeometry();
    for (const [k, w] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]] as const) g.setAttribute(k, new BufferAttribute(new Float32Array(n * w), w));
    const face: number[] = [], edge: number[] = [], row = (SEG + 1) * 2;
    const quad = (to: number[], a: number, b: number, c: number, d: number) => to.push(a, b, c, c, b, d);
    for (let i = 0; i < LEAVES; i++) {
      const o = i * per;
      for (let k = 0; k < SEG; k++) {
        quad(face, o + k * 2, o + k * 2 + 2, o + k * 2 + 1, o + k * 2 + 3);                                 // upper side
        quad(face, o + row + k * 2 + 2, o + row + k * 2, o + row + k * 2 + 3, o + row + k * 2 + 1);         // under side
        quad(edge, o + row * 3 + k * 2, o + row * 3 + k * 2 + 2, o + row * 3 + k * 2 + 1, o + row * 3 + k * 2 + 3); // head
        quad(edge, o + row * 2 + k * 2 + 2, o + row * 2 + k * 2, o + row * 2 + k * 2 + 3, o + row * 2 + k * 2 + 1); // tail
      }
      quad(edge, o + row * 4, o + row * 4 + 1, o + row * 4 + 2, o + row * 4 + 3);                            // fore-edge
    }
    g.setIndex([...face, ...edge]); g.addGroup(0, face.length, 0); g.addGroup(face.length, edge.length, 1);
    const d = this.book.design;
    const pageColor = new Color(d.paper).multiply(new Color(0.955, 1.0, 1.13));   // cancels the warmth of the lamp
    const page = new MeshStandardMaterial({ color: pageColor, roughness: 0.96, vertexColors: true });
    const side = this.paper.clone(); side.vertexColors = true; this.shared.shade(side);       // the same edges as the closed book
    // The edges are drawn apart from the faces: leaves this thin would speckle their own edges with shadow
    const none = new MeshStandardMaterial({ visible: false });
    this.leaves = new Mesh(g, [page, none]); this.leaves.castShadow = this.leaves.receiveShadow = true; this.leaves.frustumCulled = false;
    const edges = new Mesh(g, [none, side]); edges.frustumCulled = false; this.leaves.add(edges); this.junk.push(none);
    this.junk.push(g, page, side); this.group.add(this.leaves);
  }

  private bendLeaves(p: Pose) {
    const g = this.leaves!.geometry, P = g.attributes.position.array as Float32Array, N = g.attributes.normal.array as Float32Array,
      U = g.attributes.uv.array as Float32Array, C = g.attributes.color.array as Float32Array;
    const H = pageHeight(this.size) / 2, L = leafLength(this.size), r = this.row, flat = p.spine / (Math.PI / 2);
    let v = 0;
    const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, a: number, b: number, c: number) => {
      P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z; N[v * 3] = nx; N[v * 3 + 1] = ny; N[v * 3 + 2] = nz;
      U[v * 2] = a; U[v * 2 + 1] = b; C[v * 3] = c; C[v * 3 + 1] = c * (1 - (1 - c) * 0.10); C[v * 3 + 2] = c * (1 - (1 - c) * 0.24); v++;
    };
    for (let i = 0; i < LEAVES; i++) {
      const t = leaf(i, p, this.size, SEG, r) / 2, hh = H * leafHeight(this.size, Math.min(i, LEAVES - 1 - i), flat);
      const u0 = i / LEAVES, u1 = (i + 1) / LEAVES;
            // Under the open page only the outer edge of each leaf shows. A slightly different tone per leaf draws those edges
      const under = i !== LEAVES / 2 && i !== LEAVES / 2 - 1, tone = under ? 0.93 - (i % 2) * 0.13 - 0.1 * Math.abs((Math.sin((i + 1) * 78.233) * 43758.5453) % 1) : 1;
      // Close to the spine the leaves are pressed together. Easing the lower ones back a hair keeps them from showing through the open page
      const back = under ? 0.016 * flat : 0, away = i < LEAVES / 2 ? 1 : -1;
      const at = (k: number, side: number) => { const a = r[k * 3 + 2], q = back * Math.exp(-((k / SEG) * L) / 0.3); return [r[k * 3] - Math.sin(a) * t * side + away * q, r[k * 3 + 1] + Math.cos(a) * t * side - q, a] as const; };
      const dark = (k: number) => (1 - (1 - tone) * flat * Math.min(1, k / SEG / 0.4)) * (1 - 0.5 * flat * Math.exp(-((k / SEG) * L) / 0.16));
      for (const side of [1, -1]) for (let k = 0; k <= SEG; k++) {
        const [x, z, a] = at(k, side), c = dark(k);
        put(x, -hh, z, -Math.sin(a) * side, 0, Math.cos(a) * side, 0, 0, c); put(x, hh, z, -Math.sin(a) * side, 0, Math.cos(a) * side, 0, 1, c);
      }
      for (const y of [1, -1]) for (let k = 0; k <= SEG; k++) {
        const lo = at(k, -1), hi = at(k, 1), c = dark(k);
        put(lo[0], y * hh, lo[1], 0, y, 0, u0, k / SEG, c); put(hi[0], y * hh, hi[1], 0, y, 0, u1, k / SEG, c);
      }
      const lo = at(SEG, -1), hi = at(SEG, 1), a = r[SEG * 3 + 2];
      for (const [q, u] of [[lo, u0], [hi, u1]] as const) for (const y of [-1, 1]) put(q[0], y * hh, q[1], Math.cos(a), 0, Math.sin(a), u, (y + 1) / 2, 1);
    }
    for (const k of ['position', 'normal', 'uv', 'color']) g.attributes[k].needsUpdate = true;
  }

  dispose() { this.junk.forEach((j) => j.dispose()); this.group.removeFromParent(); }
}
