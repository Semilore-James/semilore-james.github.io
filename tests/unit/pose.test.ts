import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pose, leaf, openPages, LEAVES, COVER } from '../../src/shelf/pose.ts';
import { arrange, hitBox, INTERIOR, CLEAR, DEPTH } from '../../src/shelf/layout.ts';
import type { Book } from '../../src/shelf/types.ts';

const size = { w: 0.7, h: 2.4, d: 1.6 };
const rest = { x: 1, y: 0.76, z: -0.15 };
const read = { x: 0, y: 3.7, z: 11, closedX: -0.8, eye: 4 };
const book = (id: string, tier: Book['tier'], thickness = 6.5): Book => ({
  id, tier, title: id, label: '', href: '/', design: { cover: 'plain', binding: 'cloth', cloth: '#000', foil: '#fff', paper: '#fff', endpaper: '#fff', height: 24, depth: 16, thickness, spine: [id] },
});

test('a book at t = 0 is exactly where it rests', () => {
  const p = pose(0, 0, rest, size, read);
  assert.deepEqual([p.x, p.z, p.turn, p.cover, p.spine, p.scrim, p.settle], [1, -0.15, Math.PI / 2, 0, 0, 0, 0]);
});

test('a book does not start turning, and neighbours do not move, until it has left the shelf', () => {
  for (let t = 0; t <= 1; t += 0.002) {
    const p = pose(t, 0, rest, size, read);
    const back = p.z - size.d;
    if (back < 0) {
      assert.ok(Math.PI / 2 - p.turn < 0.02, `turning inside the shelf at t=${t.toFixed(3)}`);
      assert.ok(p.settle < 0.02, `neighbours closing in at t=${t.toFixed(3)}`);
    }
  }
});

test('motion is continuous', () => {
  let prev = pose(0, 0, rest, size, read);
  for (let t = 0.001; t <= 1; t += 0.001) {
    const p = pose(t, 0, rest, size, read);
    for (const k of Object.keys(p) as (keyof typeof p)[]) assert.ok(Math.abs(p[k] - prev[k]) < 0.09, `${k} jumps at ${t}`);
    prev = p;
  }
});

test('leaves never cross each other or the boards', () => {
  const seg = 24, a = new Float32Array(75), b = new Float32Array(75);
  const p = pose(1, 0, rest, size, read);
  for (let i = 0; i < LEAVES / 2 - 1; i++) {
    leaf(i, p, size, seg, a); leaf(i + 1, p, size, seg, b);
    assert.ok(b[seg * 3 + 1] > a[seg * 3 + 1], `leaf ${i + 1} sinks into leaf ${i}`);
    assert.ok(a[seg * 3 + 1] > COVER, `leaf ${i} sinks into the board`);
  }
});

test('the open spread is level and symmetrical, so text can sit on it', () => {
  const p = pose(1, 0, rest, size, read), seg = 60, o = openPages(size);
  const r = new Float32Array(183), l = new Float32Array(183);
  leaf(LEAVES / 2 - 1, p, size, seg, r); leaf(LEAVES / 2, p, size, seg, l);
  assert.ok(Math.abs(r[seg * 3 + 1] - l[seg * 3 + 1]) < 0.02);
  assert.ok(Math.abs((r[seg * 3] + l[seg * 3]) / 2 - o.centre) < 0.02);
  assert.ok(Math.abs(r[seg * 3] - o.centre - o.reach) < 0.03);
});

test('every book fits its shelf, stands clear of its neighbours, and has a tappable link', () => {
  const books = [...'abcdef'].map((i) => book(i, 'works')).concat([...'ghij'].map((i) => book(i, 'writing')));
  for (const kind of ['wide', 'narrow'] as const) {
    const a = arrange(books, kind);
    assert.equal(a.dropped.length, 0);
    for (const b of a.books) {
      assert.ok(b.x >= -INTERIOR[kind] / 2 && b.x + b.w <= INTERIOR[kind] / 2);
      assert.ok(b.h < CLEAR && b.d - b.z < DEPTH);
      const box = hitBox(kind, b);
      const px = (box.width / 100) * (kind === 'narrow' ? 360 : 860);
      assert.ok(px >= 40, `${b.id} is only ${px.toFixed(0)}px wide on ${kind}`);
    }
    for (const tier of [a.books.slice(0, 6), a.books.slice(6)])
      tier.slice(1).forEach((b, i) => assert.ok(b.x >= tier[i].x + tier[i].w));
  }
});

test('a crowded shelf thins its books first, and only then leaves some for the Library page', () => {
  const nine = arrange([...'abcdefghi'].map((i) => book(i, 'works')), 'narrow');
  assert.equal(nine.dropped.length, 0);
  const many = arrange([...'abcdefghijklmnop'].map((i) => book(i, 'works')), 'narrow');
  assert.ok(many.dropped.length > 0 && many.books.length >= 9);
});
