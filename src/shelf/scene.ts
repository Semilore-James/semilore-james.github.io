/** The 3D shelf: loading, light, camera, and one book at a time in the reader's hands. */
import { Texture,
  AmbientLight, CanvasTexture, Color, DirectionalLight, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, MirroredRepeatWrapping,
  NeutralToneMapping, NoColorSpace, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, RepeatWrapping, SRGBColorSpace, Scene,
  ShadowMaterial, SphereGeometry, BackSide, TextureLoader, WebGLRenderer, type Object3D,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { arrange, CAMERA, DEPTH, FRAME, railCentre, type Arrangement } from './layout.ts';
import type { Book, ShelfKind } from './types.ts';
import { Book3D, type Parts, type Shared } from './book3d.ts';
import { FACES } from './covers.ts';
import { clamp, CLEAR_AT, openPages, pose, type Reading } from './pose.ts';

export interface Rect { left: number; top: number; width: number; height: number }
export interface OpenPlan {
  /** Where the page (single) or the spread's spine (spread) should be, in viewport pixels. */
  cx: number; cy: number; pageHeight: number; mode: 'spread' | 'single';
}
/** Page rectangles in viewport pixels, for the text layer. */
export interface Pages { left: Rect; right: Rect }

const TIERS = { works: 'WORKS & BUILDS', writing: 'WRITING & READS' } as const;
export const OPENING = 2.2, CLOSING = 1.5;       // seconds

const breathe = () => new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

export async function createShelf(opts: { canvas: HTMLCanvasElement; kind: ShelfKind; books: Book[]; base: string; onLost?: () => void }) {
  const { canvas, kind, books, base } = opts;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const junk: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => (junk.push(x), x);

  // ── load
  const gltf = new GLTFLoader(), images = new TextureLoader();
  const url = (f: string) => `${base}3d/${f}`;
  const [shelfFile, bookFile, propFile, wood, woodN, ao, weave] = await Promise.all([
    gltf.loadAsync(url(`shelf-${kind}.glb`)), gltf.loadAsync(url('book.glb')), gltf.loadAsync(url('props.glb')),
    images.loadAsync(url('walnut-color.webp')), images.loadAsync(url('walnut-normal.webp')), images.loadAsync(url(`shelf-${kind}-ao.webp`)),
    images.loadAsync(url('cloth-normal.webp')), Promise.all(FACES.map((f) => document.fonts.load(f, 'Aa&'))),
  ]).catch((e) => { renderer.dispose(); throw e; });
  for (const t of [wood, woodN, ao, weave]) { t.flipY = false; t.wrapS = t.wrapT = t === weave ? RepeatWrapping : MirroredRepeatWrapping; t.anisotropy = anisotropy; keep(t); }
  wood.colorSpace = SRGBColorSpace; ao.channel = 1; ao.colorSpace = NoColorSpace;

  const scene = new Scene(), frame = FRAME[kind];
  const camera = new PerspectiveCamera((2 * Math.atan(frame.h / 2 / CAMERA) * 180) / Math.PI, frame.w / frame.h, 0.5, 40);
  camera.position.set(0, frame.cy, CAMERA); scene.add(camera);

  // ── light: a tall window high on the left, a warm room, and one lamp for shadows
  {
    const room = new Scene(), panel = (c: string, k: number, w: number, h: number, x: number, y: number, z: number) => {
      const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k) })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    };
    room.add(new Mesh(new SphereGeometry(20, 24, 12), new MeshBasicMaterial({ color: '#6b645b', side: BackSide })));
    panel('#fffaf2', 9, 7, 9, -8, 7, 8); panel('#ffeed8', 3, 5, 5, 10, 3, 7); panel('#cfd8e6', 1.6, 14, 4, 0, 12, 0);
    const pm = new PMREMGenerator(renderer), rt = pm.fromScene(room, 0.05); scene.environment = rt.texture; scene.environmentIntensity = 0.62;
    keep(rt); pm.dispose(); room.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); o.material.dispose(); } });
  }
  scene.add(new AmbientLight('#fff6ea', 0.25));
  const lamp = new DirectionalLight('#fff4e4', 2.35); lamp.position.set(-5.2, frame.cy + 7.2, 13); lamp.target.position.set(0, frame.cy, -0.8);
  lamp.castShadow = true; lamp.shadow.mapSize.setScalar(kind === 'wide' ? 2048 : 1024); lamp.shadow.radius = 5; lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 0.025;
  const reach = frame.w / 2 + 1.2; Object.assign(lamp.shadow.camera, { left: -reach, right: reach, top: 5.4, bottom: -5.4, near: 3, far: 24 });
  scene.add(lamp, lamp.target);

  /** Books and objects sit in the shadow of the shelf, more so the deeper they are. */
  const shade: Shared['shade'] = (m, glow) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.uGlow = glow ?? { value: 0 };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform float uGlow;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          #ifdef USE_METALNESSMAP
            float stamped = texture2D(metalnessMap, vMetalnessMapUv).g;
            roughnessFactor = mix(roughnessFactor, .42, stamped * step(.01, metalness));
            totalEmissiveRadiance += stamped * uGlow * mix(vec3(1., .74, .38), diffuseColor.rgb, .45) * .55;
          #endif`)
        .replace('#include <opaque_fragment>', 'outgoingLight *= mix(1., .30, smoothstep(.12, 1.9, -vAt.z));\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'shelf';
  };

  // ── shelf
  const shelf = new Group(); scene.add(shelf);
  shelfFile.scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const m = keep(new MeshStandardMaterial({ map: wood, normalMap: woodN, aoMap: ao, aoMapIntensity: 1, roughness: 0.56, envMapIntensity: 1.1 }));
    m.color.setRGB(0.98, 0.96, 0.98); m.normalScale.set(0.7, 0.7);
    // Let the baked shadow quieten the lamp a little too
    m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.directDiffuse *= mix(.45, 1., ambientOcclusion);'); };
    const mesh = new Mesh(o.geometry, m); mesh.castShadow = mesh.receiveShadow = true; shelf.add(mesh); keep(o.geometry);
  });
  // Gilt lettering on the front rails
  for (const tier of ['works', 'writing'] as const) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const x = c.getContext('2d')!;
    x.font = '600 62px "Besley Variable", serif'; if ('letterSpacing' in x) (x as unknown as { letterSpacing: string }).letterSpacing = '9px';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = 'rgba(20,8,2,.75)'; x.fillText(TIERS[tier], 514, 47); x.fillStyle = '#E2BC74'; x.fillText(TIERS[tier], 514, 50);
    const t = keep(new CanvasTexture(c)); t.colorSpace = SRGBColorSpace; t.anisotropy = anisotropy;
    const mesh = new Mesh(keep(new PlaneGeometry(3.05, 0.286)), keep(new MeshStandardMaterial({ map: t, transparent: true, metalness: 0.35, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 })));
    mesh.position.set(0, railCentre(tier), -0.012); mesh.receiveShadow = true; scene.add(mesh);
  }
  // The wall behind only shows as the shadow it catches
  const wall = new Mesh(keep(new PlaneGeometry(40, 24)), keep(new ShadowMaterial({ color: '#3b2614', opacity: 0.26 })));
  wall.position.set(0, frame.cy, -DEPTH - 0.02); wall.receiveShadow = true; scene.add(wall);

  // ── soft shadow where things touch the board
  const blot = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; x.filter = 'blur(9px)'; x.fillStyle = '#000'; x.fillRect(24, 24, 80, 80);
    return keep(new CanvasTexture(c));
  })();
  const contact = (x: number, y: number, z: number, w: number, d: number, k: number) => {
    const m = new Mesh(keep(new PlaneGeometry(w * 1.6, d * 1.6)), keep(new MeshBasicMaterial({ map: blot, transparent: true, opacity: k, depthWrite: false })));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.004, z); scene.add(m); return m;
  };

  // ── books
  const parts = {} as Parts;
  for (const name of ['front', 'back', 'front_joint', 'back_joint', 'spine', 'pages'] as const) {
    const node = bookFile.scene.getObjectByName(name)!; const found: Mesh[] = [];
    node.traverse((o) => { if (o instanceof Mesh) found.push(o); });
    const outside = found.find((m) => (m.material as MeshStandardMaterial).name !== 'endpaper')!, inside = found.find((m) => (m.material as MeshStandardMaterial).name === 'endpaper');
    parts[name] = outside.geometry; if (inside) parts[name].userData.inside = inside.geometry;
    found.forEach((m) => keep(m.geometry));
  }
  const edges = (() => {        // the fine lines of a page block seen from the side
    const c = document.createElement('canvas'); c.width = 256; c.height = 8; const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 8);
    for (let i = 0; i < 256; i++) { x.fillStyle = `rgba(74,52,28,${0.05 + 0.32 * Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1)})`; x.fillRect(i, 0, 1, 8); }
    const t = keep(new CanvasTexture(c)); t.colorSpace = SRGBColorSpace; t.anisotropy = anisotropy; t.wrapS = RepeatWrapping; return t;
  })();
  const plan: Arrangement = arrange(books, kind);
  const shared: Shared = { parts, weave, edges, shade };
  const all: { b: Book3D; blot: Mesh }[] = [];
  for (const p of plan.books) {                    // one at a time, so the page can still scroll and answer
    const b = new Book3D(books.find((x) => x.id === p.id)!, p, shared, anisotropy);
    scene.add(b.group); all.push({ b, blot: contact(p.x + p.w / 2, p.y, p.z - p.d / 2, p.w, p.d, 0.5) }); await breathe();
  }
  const byId = new Map(all.map((e, i) => [e.b.book.id, i]));

  // ── objects
  for (const p of plan.props) {
    const src = propFile.scene.getObjectByName(p.id)!, g = new Group(); src.position.set(0, 0, 0); g.add(src);
    g.position.set(p.x, p.y, p.z); g.rotation.y = p.turn; g.scale.setScalar(p.scale); scene.add(g);
    g.traverse((o: Object3D) => { if (o instanceof Mesh) { o.castShadow = o.receiveShadow = true; shade(o.material as MeshStandardMaterial); keep(o.geometry); keep(o.material as MeshStandardMaterial); } });
    const f = { helicopter: [1.1, 0.6], vase: [0.62, 0.62], bookend: [0.9, 0.85] }[p.id];
    contact(p.x + (p.id === 'bookend' ? 0.43 : 0), p.y, p.id === 'bookend' ? p.z - 0.42 : p.z, f[0], f[1], 0.45);
  }

  // ── the veil that quietens the room while a book is open, and the shadow under the book
  const veil = new Mesh(keep(new PlaneGeometry(60, 40)), keep(new MeshBasicMaterial({ color: '#EFEBE0', transparent: true, opacity: 0, depthWrite: false, toneMapped: false })));
  veil.position.set(0, frame.cy, 0.3); veil.visible = false; veil.renderOrder = 5; scene.add(veil);
  const under = new Mesh(keep(new PlaneGeometry(1, 1)), keep(new MeshBasicMaterial({ map: blot, color: '#4a2f14', transparent: true, opacity: 0, depthWrite: false, toneMapped: false })));
  under.visible = false; under.renderOrder = 6; scene.add(under);

  // Send pictures and shaders to the graphics chip in small pieces, before anything is shown
  const pictures = new Set<Texture>();
  scene.traverse((o) => { if (o instanceof Mesh) for (const m of [o.material].flat()) for (const v of Object.values(m)) if (v instanceof Texture && !(v as { isRenderTargetTexture?: boolean }).isRenderTargetTexture) pictures.add(v); });
  for (const t of pictures) { renderer.initTexture(t); await breathe(); }
  await renderer.compileAsync(scene, camera);

  // ── camera: the frame's perspective never changes, whatever part of the page the canvas covers
  let frameBox: Rect = { left: 0, top: 0, width: 1, height: 1 }, canvasBox: Rect = frameBox, ratio = 1;
  function fit(canvasRect: Rect, frameRect: Rect, dpr: number) {
    frameBox = frameRect; canvasBox = canvasRect; ratio = dpr;
    renderer.setPixelRatio(dpr); renderer.setSize(canvasRect.width, canvasRect.height, false);
    camera.setViewOffset(frameRect.width, frameRect.height, canvasRect.left - frameRect.left, canvasRect.top - frameRect.top, canvasRect.width, canvasRect.height);
    invalidate();
  }

  // ── motion
  let active = -1, t = 0, speed = 0, want = 0, read: Reading = { x: 0, y: 0, z: 9, closedX: 0 }, hovered = -1;
  let raf = 0, last = 0, dirty = true, dead = false, instant = false;
  let onProgress: (t: number, text: number) => void = () => {}, onRest: () => void = () => {};
  const frames: number[] = [];

  function place() {
    const settle = active >= 0 ? pose(t, 0, all[active].b.rest, all[active].b.size, read).settle : 0;
    all.forEach(({ b, blot: s }, i) => {
      const g = b.group, r = b.rest;
      if (i === active && t > 0) {
        const p = pose(t, b.hover, r, b.size, read); b.apply(p, t);
        (s.material as MeshBasicMaterial).opacity = 0.5 * (1 - clamp(t / CLEAR_AT)); s.visible = t < CLEAR_AT;
        (veil.material as MeshBasicMaterial).opacity = p.scrim * 0.93; veil.visible = p.scrim > 0.001;
        const o = openPages(b.size), spread = p.spine / (Math.PI / 2), w = (o.reach + 0.12) * (1 + spread);
        under.visible = p.scrim > 0.01; (under.material as MeshBasicMaterial).opacity = 0.3 * p.scrim;
        under.scale.set(w * 1.62, b.size.h * 1.64, 1);
        under.position.set(p.x + (spread ? (o.centre + (1 - spread) * (o.reach / 2 - o.centre)) : b.size.d / 2), p.y - 0.07, p.z - 0.12);
        return;
      }
      b.apply(pose(0, b.hover, r, b.size, read), 0); s.visible = true; (s.material as MeshBasicMaterial).opacity = 0.5;
      // Neighbours relax into the gap
      let lean = 0;
      if (active >= 0 && all[active].b.rest.y === r.y) { if (i === active - 1) lean = -1; else if (i === active + 1) lean = 1; }
      if (lean && settle > 0) {
        const a = lean * 0.021 * settle, px = lean < 0 ? r.w : 0;        // pivots on the foot nearest the gap
        const cx = -px, cy = r.h / 2;                                    // from the pivot to the book's origin
        g.position.x = r.x + px + cx * Math.cos(a) - cy * Math.sin(a); g.position.y = r.y + cx * Math.sin(a) + cy * Math.cos(a); g.rotation.z = a;
        g.rotation.order = 'ZYX';
      } else g.rotation.order = 'XYZ';
    });
    if (active < 0 || t === 0) veil.visible = under.visible = false;
  }

  function step(now: number) {
    raf = 0; if (dead) return;
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.016); if (last && active >= 0) frames.push(now - last); last = now;
    let moving = false;
    all.forEach(({ b }, i) => {
      const to = i === hovered && active < 0 ? 1 : i === active ? b.hover * 0.9 : 0;
      if (Math.abs(b.hover - to) > 0.002) { b.hover += (to - b.hover) * (1 - Math.exp(-dt * 11)); moving = true; } else b.hover = to;
    });
    if (active >= 0 && t !== want) {
      const dir = want ? 1 : -1; speed += (dir - speed) * (1 - Math.exp(-dt * 14));      // eases through a change of mind
      t = instant ? want : clamp(t + (speed * dt) / (dir > 0 ? OPENING : CLOSING)); moving = true;
      if (want === 1 && t > 0.9995) t = 1; if (want === 0 && t < 0.0005) t = 0;
    }
    if (moving || dirty) {
      dirty = false; place();
      if (active < 0 || t < 0.6 || t === want) renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
      if (active >= 0) onProgress(t, pose(t, 0, all[active].b.rest, all[active].b.size, read).text);
      if (active >= 0 && t === want) {
        speed = 0;
        if (t === 0) { active = -1; const f = onRest; onRest = () => {}; f(); invalidate(); }
      }
    }
    if (moving || dirty) raf = requestAnimationFrame(step); else last = 0;
  }
  function invalidate() { dirty = true; if (!raf && !dead) raf = requestAnimationFrame(step); }

  /** Where to hold the book so that its pages land on the wanted pixels. */
  function aim(b: Book3D, o: OpenPlan): Pages {
    const pages = openPages(b.size), s = o.pageHeight / pages.height, s0 = frameBox.height / frame.h;
    const top = CAMERA * (1 - s0 / s), fx = frameBox.left + frameBox.width / 2, fy = frameBox.top + frameBox.height / 2;
    const cx = (o.cx - fx) / s, cy = frame.cy - (o.cy - fy) / s;
    const spine = o.mode === 'spread' ? cx : cx - pages.reach / 2;
    read = { x: spine, y: cy, z: top - pages.top, closedX: cx - b.size.d / 2 };
    const w = pages.reach * s, at = fx + spine * s, y = o.cy - o.pageHeight / 2;
    return { left: { left: at - w, top: y, width: w, height: o.pageHeight }, right: { left: at, top: y, width: w, height: o.pageHeight } };
  }

  const lost = (e: Event) => { e.preventDefault(); opts.onLost?.(); };
  canvas.addEventListener('webglcontextlost', lost);

  return {
    fit, kind, dropped: plan.dropped,
    /** Draw straight away, so moving the canvas never shows an empty frame. */
    draw() { place(); renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); },
    has: (id: string) => byId.has(id),
    hover(id: string | null) {
      const i = id == null ? -1 : byId.get(id) ?? -1; if (i === hovered) return; hovered = i;
      if (i >= 0) setTimeout(() => { if (hovered === i) all[i].b.prepare(); }, 60);
      invalidate();
    },
    open(id: string, o: OpenPlan, progress: (t: number, text: number) => void, still = false): Pages {
      active = byId.get(id)!; want = 1; instant = still; onProgress = progress; frames.length = 0; all[active].b.prepare();
      const p = aim(all[active].b, o); invalidate(); return p;
    },
    reaim(o: OpenPlan): Pages | null { if (active < 0) return null; const p = aim(all[active].b, o); invalidate(); return p; },
    close(done: () => void) { if (active < 0) return done(); want = 0; instant = false; onRest = done; invalidate(); },
    /** Finish the current movement at once: for devices that cannot keep up. */
    hurry() { instant = true; invalidate(); },
    get t() { return t; },
    /** For tests and the poster: draw now, at a chosen point. */
    seek(id: string | null, at: number) { active = id == null ? -1 : byId.get(id)!; t = want = at; place(); renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); },
    stats: () => ({ frames: [...frames], calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, dpr: ratio, canvas: canvasBox,
      rest: all.map(({ b }) => ({ id: b.book.id, x: b.group.position.x - b.rest.x, y: b.group.position.y - b.rest.y - b.rest.h / 2, z: b.group.position.z - b.rest.z, turn: b.group.rotation.y - Math.PI / 2, lean: b.group.rotation.z, hover: b.hover })) }),
    dispose() {
      dead = true; cancelAnimationFrame(raf); canvas.removeEventListener('webglcontextlost', lost);
      all.forEach(({ b }) => b.dispose()); junk.forEach((j) => j.dispose()); renderer.dispose();
    },
  };
}
export type ShelfScene = Awaited<ReturnType<typeof createShelf>>;
