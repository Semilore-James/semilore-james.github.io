"""Builds every 3D asset for the bookshelf.

    pip install bpy pillow numpy        # Blender 5.x as a Python module
    python tools/blender/build.py       # add --fast for quick, rough bakes

Blender can also run it:  blender -b -P tools/blender/build.py

1 unit = 10 cm. The front face of the shelf is y = 0 and the back is y > 0.
The glTF exporter turns that into y-up, with the front at z = 0.

Writes   tools/blender/*.blend     editable sources
         public/3d/*.glb           geometry
         public/3d/*.webp          baked textures
"""
import bpy, bmesh, math, os, random, sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'public', '3d'))
TMP = os.path.join(HERE, '.bake')
os.makedirs(OUT, exist_ok=True)
os.makedirs(TMP, exist_ok=True)
FAST = '--fast' in sys.argv
ONLY = [a for a in sys.argv[1:] if not a.startswith('-') and a in ('wood', 'cloth', 'surface', 'shelf', 'book', 'props')]


def want(n):
    return not ONLY or n in ONLY


# Shelf dimensions. src/shelf/layout.ts holds the same numbers; keep them equal.
BOARD, SIDE, CLEAR, DEPTH, PLINTH = 0.42, 0.36, 2.95, 2.3, 0.34
SHELVES = {'wide': 6.8, 'narrow': 4.5}


# ───────────────────────── helpers
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.world = bpy.data.worlds.new('World')
    return s


def activate(*obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]


def mesh_object(name, bm):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o


def bevel(o, width, segments=2, angle=30):
    m = o.modifiers.new('bevel', 'BEVEL')
    m.width, m.segments, m.limit_method, m.angle_limit = width, segments, 'ANGLE', math.radians(angle)
    m.harden_normals = True
    activate(o)
    bpy.ops.object.shade_smooth()
    bpy.ops.object.modifier_apply(modifier=m.name)


def box(name, x0, x1, y0, y1, z0, z1, bev=0.02, segments=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co.x = x0 if v.co.x < 0 else x1
        v.co.y = y0 if v.co.y < 0 else y1
        v.co.z = z0 if v.co.z < 0 else z1
    o = mesh_object(name, bm)
    if bev:
        bevel(o, bev, segments)
    return o


def material(name, color, rough=0.6, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[(c / 255) ** 2.2 for c in color], 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    return m


def save(name):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, name + '.blend'), compress=True)


def export(name, objects, materials='EXPORT'):
    activate(*objects)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB', use_selection=True,
                              export_yup=True, export_apply=True, export_materials=materials,
                              export_tangents=False, export_animations=False)


def webp(src, dst, quality=82, size=None, gray=False):
    im = Image.open(src)
    im = im.convert('L').convert('RGB') if gray else im.convert('RGB')
    if size:
        im = im.resize(size, Image.LANCZOS)
    im.save(os.path.join(OUT, dst), quality=quality, method=6)


def bake_plane(scene, name, w, h, build, passes, res, samples=1):
    """Bake a procedural material from a flat plank to image files."""
    bpy.ops.mesh.primitive_plane_add(size=1)
    o = bpy.context.object
    o.scale = (w, h, 1)
    bpy.ops.object.transform_apply(scale=True)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    o.data.materials.append(m)
    build(m.node_tree)
    scene.cycles.samples = samples
    for kind, file, colorspace in passes:
        img = bpy.data.images.new(name + kind, *res)
        img.colorspace_settings.name = colorspace
        n = m.node_tree.nodes.new('ShaderNodeTexImage')
        n.image = img
        m.node_tree.nodes.active = n
        activate(o)
        if kind == 'DIFFUSE':
            bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, margin=0)
        else:
            bpy.ops.object.bake(type=kind, margin=0)
        img.filepath_raw = os.path.join(TMP, file)
        img.file_format = 'PNG'
        img.save()
        m.node_tree.nodes.remove(n)
    return o


# ───────────────────────── walnut
def walnut(nt):
    N, L = nt.nodes, nt.links
    bsdf = N['Principled BSDF']

    def node(t, **kw):
        n = N.new(t)
        for k, v in kw.items():
            if k in n.inputs:
                n.inputs[k].default_value = v
            else:
                setattr(n, k, v)
        return n
    tc = node('ShaderNodeTexCoord')
    # Slow wander of the grain
    m1 = node('ShaderNodeMapping'); m1.inputs['Scale'].default_value = (.22, 1.0, 1)
    wander = node('ShaderNodeTexNoise', Scale=1.1, Detail=2.0)
    L.new(tc.outputs['Object'], m1.inputs[0]); L.new(m1.outputs[0], wander.inputs['Vector'])
    # Growth rings: contour lines through a stretched noise field give cathedral figure
    m2 = node('ShaderNodeMapping'); m2.inputs['Scale'].default_value = (.10, .95, 1)
    field = node('ShaderNodeTexNoise', Scale=1.0, Detail=1.2, Distortion=.35)
    L.new(tc.outputs['Object'], m2.inputs[0]); L.new(m2.outputs[0], field.inputs['Vector'])
    mul = node('ShaderNodeMath', operation='MULTIPLY'); mul.inputs[1].default_value = 34
    frac = node('ShaderNodeMath', operation='PINGPONG'); frac.inputs[1].default_value = 1
    L.new(field.outputs[0], mul.inputs[0]); L.new(mul.outputs[0], frac.inputs[0])
    # Fine fibres
    m3 = node('ShaderNodeMapping'); m3.inputs['Scale'].default_value = (.42, 30, 1)
    fibre = node('ShaderNodeTexNoise', Scale=2.4, Detail=9.0, Roughness=.68)
    L.new(tc.outputs['Object'], m3.inputs[0]); L.new(m3.outputs[0], fibre.inputs['Vector'])
    # Pores: short dark dashes
    m4 = node('ShaderNodeMapping'); m4.inputs['Scale'].default_value = (1.9, 60, 1)
    pore = node('ShaderNodeTexNoise', Scale=2.2, Detail=1.0)
    L.new(tc.outputs['Object'], m4.inputs[0]); L.new(m4.outputs[0], pore.inputs['Vector'])
    pr = node('ShaderNodeValToRGB')
    pr.color_ramp.elements[0].position, pr.color_ramp.elements[1].position = .30, .42
    L.new(pore.outputs[0], pr.inputs[0])

    def mix(a, b, f):
        n = N.new('ShaderNodeMix'); n.data_type = 'FLOAT'
        n.inputs[0].default_value = f
        L.new(a, n.inputs[2]); L.new(b, n.inputs[3])
        return n.outputs[0]
    v = mix(frac.outputs[0], fibre.outputs[0], .74)
    v = mix(v, wander.outputs[0], .30)
    ramp = node('ShaderNodeValToRGB')
    cr = ramp.color_ramp
    cr.elements[0].position, cr.elements[1].position = .26, .74
    cr.elements[0].color = (.058, .030, .017, 1)
    cr.elements[1].color = (.250, .142, .080, 1)
    e = cr.elements.new(.50); e.color = (.138, .072, .039, 1)
    L.new(v, ramp.inputs[0])
    dark = N.new('ShaderNodeMix'); dark.data_type = 'RGBA'; dark.blend_type = 'MULTIPLY'
    dark.inputs[0].default_value = .62
    L.new(ramp.outputs[0], dark.inputs[6]); L.new(pr.outputs[0], dark.inputs[7])
    L.new(dark.outputs[2], bsdf.inputs['Base Color'])
    bump = node('ShaderNodeBump', Strength=.5, Distance=.02)
    L.new(mix(fibre.outputs[0], pr.outputs[0], .5), bump.inputs['Height'])
    L.new(bump.outputs[0], bsdf.inputs['Normal'])


def make_wood():
    s = reset()
    res = (1024, 512) if FAST else (2048, 1024)
    bake_plane(s, 'walnut', 8, 4, walnut, [('DIFFUSE', 'w_c.png', 'sRGB'), ('NORMAL', 'w_n.png', 'Non-Color')], res)
    save('walnut')
    webp(TMP + '/w_c.png', 'walnut-color.webp', 78)
    webp(TMP + '/w_n.png', 'walnut-normal.webp', 62, (1024, 512))


# ───────────────────────── book cloth
def cloth(nt):
    N, L = nt.nodes, nt.links
    tc = N.new('ShaderNodeTexCoord')
    sep = N.new('ShaderNodeSeparateXYZ')
    L.new(tc.outputs['UV'], sep.inputs[0])

    def m(op, a, b=None):
        n = N.new('ShaderNodeMath'); n.operation = op
        for i, x in enumerate((a, b)):
            if x is None: continue
            if isinstance(x, (int, float)): n.inputs[i].default_value = x
            else: L.new(x, n.inputs[i])
        return n.outputs[0]
    k = 32 * math.pi                      # 16 threads each way per tile, so it repeats cleanly
    u, v = m('MULTIPLY', sep.outputs[0], k), m('MULTIPLY', sep.outputs[1], k)
    su, sv = m('SINE', u), m('SINE', v)
    warp, weft = m('ABSOLUTE', su), m('ABSOLUTE', sv)
    over = m('GREATER_THAN', m('MULTIPLY', m('SINE', m('MULTIPLY', u, .5)), m('SINE', m('MULTIPLY', v, .5))), 0)
    h = m('ADD', m('MULTIPLY', warp, m('ADD', m('MULTIPLY', over, .6), .4)),
          m('MULTIPLY', weft, m('SUBTRACT', 1.0, m('MULTIPLY', over, .6))))
    b = N.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .8; b.inputs['Distance'].default_value = .012
    L.new(h, b.inputs['Height'])
    L.new(b.outputs[0], N['Principled BSDF'].inputs['Normal'])


def make_cloth():
    s = reset()
    bake_plane(s, 'cloth', 1, 1, cloth, [('NORMAL', 'c_n.png', 'Non-Color')], (512, 512), 4)
    save('cloth')
    webp(TMP + '/c_n.png', 'cloth-normal.webp', 80, (256, 256))


# ───────────────────────── leather grain and the edges of the pages
def make_surface():
    rng = np.random.default_rng(11)
    # Leather: pebbles between fine creases. Distances wrap round, so the tile repeats without a seam
    n = 256
    pts = np.concatenate([rng.random((620, 2))])
    yy, xx = np.mgrid[0:n, 0:n] / n
    near = np.full((2, n, n), 9.0)
    for px, py in pts:
        dx, dy = np.abs(xx - px), np.abs(yy - py)
        d = np.hypot(np.minimum(dx, 1 - dx), np.minimum(dy, 1 - dy) * 1.25)
        near[1] = np.where(d < near[0], near[0], np.minimum(near[1], d)); near[0] = np.minimum(near[0], d)
    h = np.clip((near[1] - near[0]) * 34, 0, 1) ** .6
    gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .9, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .9
    k = 1 / np.sqrt(gx * gx + gy * gy + 1)
    nm = np.stack([-gx * k, gy * k, k], -1) * .5 + .5
    Image.fromarray((nm * 255).astype('uint8')).save(os.path.join(OUT, 'leather-normal.webp'), quality=82, method=6)

    # Page edges: across the image is the thickness of the book (5 cm), down it is the length of a sheet.
    # Single sheets blur together from a distance, so there are three sizes of line: sheets, folded gatherings, and slow drift.
    W, H = 1024, 256
    x = np.arange(W)
    sheets, at = np.zeros(W), 0
    while at < W:                             # one sheet: a pale edge and a thin gap, never quite the same width
        w = int(rng.integers(4, 8)); tone = rng.normal(0, .035)
        sheets[at:at + w] += tone; sheets[at:at + 1] -= rng.uniform(.05, .15); at += w
    folds = np.zeros(W)
    for i in range(13):                       # gatherings
        c = (i + .5) * W / 13 + rng.normal(0, 8)
        folds -= rng.uniform(.10, .20) * np.exp(-(((x - c + W / 2) % W - W / 2) / rng.uniform(4, 7)) ** 2)
    drift = sum(rng.normal(0, .016) * np.sin(2 * np.pi * (k * x / W + rng.random())) for k in (1, 2, 3, 5))
    profile = 1 + sheets + folds + drift
    rows = []
    phase = rng.random(4)
    for j in range(H):                        # sheets are not perfectly straight
        v = j / H
        shift = 2.2 * np.sin(2 * np.pi * (v + phase[0])) + 1.1 * np.sin(2 * np.pi * (3 * v + phase[1])) + .5 * np.sin(2 * np.pi * (7 * v + phase[2]))
        rows.append(np.interp((x + shift) % W, np.arange(W + 1), np.append(profile, profile[0])))
    img = np.array(rows) + rng.normal(0, .012, (H, W))
    img = np.clip(img * .93, 0, 1)[..., None] * np.array([1, .985, .955])
    Image.fromarray((img * 255).astype('uint8')).save(os.path.join(OUT, 'page-edges.webp'), quality=84, method=6)


# ───────────────────────── shelf
def grain_uv(o, vertical=False):
    """World-scale UVs, grain along the board, each board cut from a different part of the plank."""
    me = o.data
    uv = me.uv_layers.new(name='UVMap').data
    ou, ov = random.random(), random.random()
    dims = o.dimensions
    long = 2 if vertical else int(np.argmax(dims))
    for p in me.polygons:
        n = p.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            if ax == long:                    # end grain: squeeze it so it reads as tight rings
                a, b = [i for i in range(3) if i != ax]
                uv[li].uv = (ou + c[a] / 40, ov + c[b] / 4)
            else:
                other = [i for i in range(3) if i not in (ax, long)][0]
                uv[li].uv = (ou + c[long] / 8, ov + (c[other] + c[ax]) / 4)


def make_shelf(kind, W):
    random.seed(7)
    s = reset()
    hw = W / 2
    z = [PLINTH, PLINTH + BOARD + CLEAR, PLINTH + 2 * (BOARD + CLEAR)]
    parts = []

    def add(o, vertical=False):
        grain_uv(o, vertical)
        parts.append(o)
    top = z[2] + BOARD
    for sx in (-1, 1):
        a, b = sorted((sx * hw, sx * (hw + SIDE)))
        add(box('side', a, b, 0, DEPTH, 0, z[2], .026, 3), True)
    for i, zz in enumerate(z[:2]):            # shelves: a deep board behind a thicker front rail
        add(box('board', -hw, hw, .10, DEPTH, zz + BOARD - .26, zz + BOARD, .012))
        add(box('rail', -hw + .002, hw - .002, .015, .115, zz, zz + BOARD + .001, .024, 3))
    add(box('top', -hw - SIDE - .13, hw + SIDE + .13, -.13, DEPTH + .02, z[2] + .16, top, .036, 4))
    add(box('cornice', -hw - SIDE - .05, hw + SIDE + .05, -.05, DEPTH, z[2], z[2] + .165, .025))
    add(box('plinth', -hw, hw, .09, .2, 0, PLINTH + .01, .012))
    planks = round(W / 1.02)
    pw = W / planks
    for i in range(planks):                   # back: tongue-and-groove planks, so the joints catch light
        add(box('plank', -hw + i * pw + .004, -hw + (i + 1) * pw - .004, DEPTH - .10, DEPTH - .02, .1, z[2] + .05, .022), True)
    add(box('backing', -hw - .05, hw + .05, DEPTH - .035, DEPTH, .1, z[2] + .05, 0), True)
    activate(*parts)
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = 'shelf'
    # Second UV set for the baked shadow
    lm = o.data.uv_layers.new(name='Shadow')
    o.data.uv_layers.active = lm
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.004)
    bpy.ops.object.mode_set(mode='OBJECT')
    wood = bpy.data.materials.new('walnut'); wood.use_nodes = True
    o.data.materials.clear(); o.data.materials.append(wood)
    size = 512 if FAST else 1024
    img = bpy.data.images.new('ao', size, size); img.colorspace_settings.name = 'Non-Color'
    n = wood.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img
    wood.node_tree.nodes.active = n
    s.world.light_settings.distance = 3.2
    s.cycles.samples = 24 if FAST else 256
    activate(o)
    bpy.ops.object.bake(type='AO', margin=6)
    img.filepath_raw = f'{TMP}/ao_{kind}.png'; img.file_format = 'PNG'; img.save()
    webp(img.filepath_raw, f'shelf-{kind}-ao.webp', 80, gray=True)
    # Leave the wood showing in the .blend
    nt = wood.node_tree
    c = nt.nodes.new('ShaderNodeTexImage')
    if os.path.exists(TMP + '/w_c.png'):
        c.image = bpy.data.images.load(TMP + '/w_c.png'); c.image.pack()
        u = nt.nodes.new('ShaderNodeUVMap'); u.uv_map = 'UVMap'
        nt.links.new(u.outputs[0], c.inputs[0])
        nt.links.new(c.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
    img.pack()
    o.data.uv_layers.active_index = 0
    save('shelf-' + kind)
    export('shelf-' + kind, [o], 'NONE')


# ───────────────────────── hardback
# Modelled lying in reading position: spine on the left at x = 0, front cover towards the
# viewer (-y). Each part sits on its own hinge so the site only has to rotate it.
BH, BW, BT, CV = 2.4, 1.6, .6, .055


def planar_uv(o, u, v, facing):
    """Outer face 0–1; every other face maps to a strip of plain cloth at the edge."""
    me = o.data
    uv = me.uv_layers.new(name='UVMap').data
    co = np.array([vv.co for vv in me.vertices])
    lo, hi = co.min(0), co.max(0)
    for p in me.polygons:
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            a = (c[u[0]] - lo[u[0]]) / (hi[u[0]] - lo[u[0]])
            uv[li].uv = (a if u[1] > 0 else 1 - a, (c[v] - lo[v]) / (hi[v] - lo[v]))


def make_book():
    reset()
    cl, pp, en = material('cloth', (60, 80, 70), .85), material('paper', (238, 230, 212), .9), material('endpaper', (214, 202, 178), .9)
    obs = []
    groove = .10
    for name in ('front', 'back'):            # boards: hinge groove by the spine, softened edges
        o = box(name, groove, BW, -CV / 2, CV / 2, -BH / 2, BH / 2, .018, 3)
        o.data.materials.append(cl); o.data.materials.append(en)
        # The endpaper stops short of the edge, where the cover material is turned in
        inner = 1 if name == 'front' else -1
        bm = bmesh.new(); bm.from_mesh(o.data)
        face = max((f for f in bm.faces if f.normal.y * inner > .9), key=lambda f: f.calc_area())
        bmesh.ops.inset_region(bm, faces=[face], thickness=.042, depth=-.004)
        face.material_index = 1
        bm.to_mesh(o.data); bm.free()
        planar_uv(o, (0, 1 if name == 'front' else -1), 2, None)
        obs.append(o)
        # cloth joint, a shallow valley between the board and the spine
        bm = bmesh.new()
        seg = 8
        side = -1 if name == 'front' else 1
        rows = []
        for i in range(seg + 1):
            t = i / seg
            x = t * (groove + .012)
            dip = -math.sin(math.pi * t) * .022
            rows.append([bm.verts.new((x, side * (CV / 2 - .003 + dip) - off * side, zz)) for off in (0, .022) for zz in (-BH / 2 + .004, BH / 2 - .004)])
        for a, b in zip(rows, rows[1:]):
            bm.faces.new((a[0], b[0], b[1], a[1])); bm.faces.new((a[2], a[3], b[3], b[2]))
            bm.faces.new((a[1], b[1], b[3], a[3])); bm.faces.new((a[0], a[2], b[2], b[0]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        j = mesh_object(name + '_joint', bm)
        activate(j); bpy.ops.object.shade_smooth()
        j.data.materials.append(cl)
        planar_uv(j, (0, 1), 2, None)
        obs.append(j)
    # Rounded spine, thickness along y, bulging to -x
    bm = bmesh.new()
    seg, rise, th = 20, .075, .05
    prof = []
    for i in range(seg + 1):
        a = -1 + 2 * i / seg
        prof.append((-rise * (1 - a * a) ** .75, a * BT / 2))
    cap = [(-.0, 0.0), (.018, .006), (.03, .02)]   # head and tail turned in, like a real headcap
    zs = [(-BH / 2 + z, x) for x, z in cap] + [(BH / 2 - z, x) for x, z in reversed(cap)]
    zs = [(-BH / 2, .022), (-BH / 2 + .006, .008), (-BH / 2 + .022, 0), (BH / 2 - .022, 0), (BH / 2 - .006, .008), (BH / 2, .022)]
    outer = [[bm.verts.new((x + inset, y, zz)) for x, y in prof] for zz, inset in zs]
    inner = [[bm.verts.new((x + th, y, zz)) for x, y in prof] for zz in (-BH / 2, BH / 2)]
    for r0, r1 in zip(outer, outer[1:]):
        for i in range(seg): bm.faces.new((r0[i], r1[i], r1[i + 1], r0[i + 1]))
    for i in range(seg):
        bm.faces.new((inner[0][i], inner[0][i + 1], inner[1][i + 1], inner[1][i]))
        bm.faces.new((outer[0][i], outer[0][i + 1], inner[0][i + 1], inner[0][i]))
        bm.faces.new((outer[-1][i + 1], outer[-1][i], inner[1][i], inner[1][i + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = mesh_object('spine', bm)
    activate(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(80))
    o.data.materials.append(cl)
    planar_uv(o, (1, -1), 2, None)
    obs.append(o)
    # Page block with a hollowed fore-edge, used while the book is on the shelf
    bm = bmesh.new()
    pt, ph, seg = BT - 2 * CV, BH - .10, 14
    rows = []
    for i in range(seg + 1):
        a = -1 + 2 * i / seg
        rows.append([(.02 - .055 * (1 - a * a), a * pt / 2), (BW - .075 - .045 * (1 - a * a), a * pt / 2)])
    V = [[bm.verts.new((x, y, zz)) for x, y in r for zz in (-ph / 2, ph / 2)] for r in rows]
    for a, b in zip(V, V[1:]):
        bm.faces.new((a[0], a[1], b[1], b[0])); bm.faces.new((a[2], b[2], b[3], a[3]))
        bm.faces.new((a[1], a[3], b[3], b[1])); bm.faces.new((a[0], b[0], b[2], a[2]))
    bm.faces.new((V[0][0], V[0][2], V[0][3], V[0][1])); bm.faces.new((V[-1][0], V[-1][1], V[-1][3], V[-1][2]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = mesh_object('pages', bm)
    o.data.materials.append(pp)
    me = o.data; uv = me.uv_layers.new(name='UVMap').data
    for p in me.polygons:
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            uv[li].uv = (.5 - c.y / pt, c.z / ph + .5) if abs(p.normal.x) > .5 else (.5 - c.y / pt, c.x / BW)
    obs.append(o)
    # Headbands: the small striped rolls at the top and bottom of the spine
    bm = bmesh.new()
    seg, ring, rr = 12, 6, .021
    for end in (-1, 1):
        rows = []
        for i in range(seg + 1):
            a = -1 + 2 * i / seg
            x, y, zz = .012 - .055 * (1 - a * a), a * pt / 2, end * (ph / 2 + .004)
            rows.append([bm.verts.new((x + rr * math.cos(k * 2 * math.pi / ring), y, zz + rr * math.sin(k * 2 * math.pi / ring))) for k in range(ring)])
        for a, b in zip(rows, rows[1:]):
            for k in range(ring): bm.faces.new((a[k], b[k], b[(k + 1) % ring], a[(k + 1) % ring]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = mesh_object('headbands', bm)
    activate(o); bpy.ops.object.shade_smooth()
    o.data.materials.append(pp)
    me = o.data; uv = me.uv_layers.new(name='UVMap').data
    for l in me.loops: uv[l.index].uv = (me.vertices[l.vertex_index].co.y / .03, .5)
    obs.append(o)
    for o in obs:                             # pose for the .blend: a closed book
        if o.name.startswith('front'): o.location.y = -(BT - CV) / 2
        if o.name.startswith('back'): o.location.y = (BT - CV) / 2
    save('book')
    for o in obs: o.location = (0, 0, 0)
    export('book', obs)


# ───────────────────────── objects
def tube(name, pts, r, res=6):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 2; c.use_fill_caps = True
    c.resolution_u = res
    sp = c.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for p, q in zip(sp.bezier_points, pts):
        p.co = q; p.handle_left_type = p.handle_right_type = 'AUTO'
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o)
    activate(o); bpy.ops.object.convert(target='MESH'); bpy.ops.object.shade_smooth()
    return bpy.context.object


def ball(name, loc, scale, seg=26):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=loc)
    o = bpy.context.object; o.name = name; o.scale = scale
    bpy.ops.object.transform_apply(location=True, scale=True); bpy.ops.object.shade_smooth()
    return o


def cyl(name, loc, r, h, rot=(0, 0, 0), seg=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=h, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True)
    bevel(o, min(r, h) * .18)
    return o


def join(name, obs, mats):
    for o, m in zip(obs, mats):
        o.data.materials.clear(); o.data.materials.append(m)
    activate(*obs); bpy.ops.object.join()
    o = bpy.context.object; o.name = name
    return o


def make_props():
    reset()
    red, cream, steel = material('red_enamel', (150, 78, 72), .6), material('cream_enamel', (226, 214, 186), .42), material('steel', (150, 148, 142), .34, .9)
    glass = material('dark_glass', (34, 40, 38), .2)
    # Toy helicopter, nose to the left (-x)
    hx = [
        (ball('body', (0, 0, .56), (.50, .30, .32)), red),
        (ball('nose', (-.24, 0, .58), (.335, .272, .262)), glass),
        (box('belly', -.30, .34, -.17, .17, .25, .36, .04), cream),
        (tube('boom', [(.30, 0, .64), (.8, 0, .70), (1.32, 0, .78)], .062), red),
        (box('fin', 1.24, 1.42, -.018, .018, .66, 1.10, .015), cream),
        (box('tailplane', 1.05, 1.20, -.22, .22, .735, .76, .01), cream),
        (cyl('mast', (0, 0, .95), .035, .24), steel),
        (cyl('hub', (0, 0, 1.075), .085, .05), steel),
        (cyl('tail_hub', (1.33, -.05, .90), .03, .07, (math.pi / 2, 0, 0)), steel),
    ]
    blade = lambda n, a, l, w, c: (n, a, l, w, c)
    for i, a in enumerate((18, 108, 198, 288)):
        b = box('blade', .05, .98, -.045, .045, 1.075, 1.095, .008)
        b.rotation_euler.z = math.radians(a); activate(b); bpy.ops.object.transform_apply(rotation=True)
        hx.append((b, cream))
    for a in (30, 120):
        b = box('tail_blade', -.17, .17, -.006, .006, -.018, .018, .004)
        b.rotation_euler.y = math.radians(a); b.location = (1.33, -.09, .90)
        activate(b); bpy.ops.object.transform_apply(rotation=True, location=True); hx.append((b, steel))
    for y in (-.25, .25):
        hx.append((tube('skid', [(-.52, y, .10), (-.42, y, .03), (0, y, .03), (.46, y, .03)], .026), steel))
        for x in (-.20, .24):
            hx.append((tube('strut', [(x, y * .6, .28), (x, y * .92, .15), (x, y, .035)], .018, 4), steel))
    heli = join('helicopter', *zip(*hx))
    save('props')
    export('props', [heli])


if want('wood'): make_wood()
if want('cloth'): make_cloth()
if want('surface'): make_surface()
if want('shelf'):
    for k, w in SHELVES.items(): make_shelf(k, w)
if want('book'): make_book()
if want('props'): make_props()
print('done:', {f: os.path.getsize(os.path.join(OUT, f)) for f in sorted(os.listdir(OUT))})
