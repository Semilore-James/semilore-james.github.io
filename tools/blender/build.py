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
ONLY = [a for a in sys.argv[1:] if not a.startswith('-') and a in ('wood', 'cloth', 'shelf', 'book', 'props')]


def want(n):
    return not ONLY or n in ONLY


# Shelf dimensions. src/shelf/layout.ts holds the same numbers; keep them equal.
BOARD, SIDE, CLEAR, DEPTH, PLINTH = 0.42, 0.36, 2.95, 2.3, 0.34
SHELVES = {'wide': 7.4, 'narrow': 4.5}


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


def box(name, x0, x1, y0, y1, z0, z1, bev=0.02):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co.x = x0 if v.co.x < 0 else x1
        v.co.y = y0 if v.co.y < 0 else y1
        v.co.z = z0 if v.co.z < 0 else z1
    o = mesh_object(name, bm)
    if bev:
        bevel(o, bev)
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
    mul = node('ShaderNodeMath', operation='MULTIPLY'); mul.inputs[1].default_value = 26
    frac = node('ShaderNodeMath', operation='PINGPONG'); frac.inputs[1].default_value = 1
    L.new(field.outputs[0], mul.inputs[0]); L.new(mul.outputs[0], frac.inputs[0])
    # Fine fibres
    m3 = node('ShaderNodeMapping'); m3.inputs['Scale'].default_value = (.55, 22, 1)
    fibre = node('ShaderNodeTexNoise', Scale=2.0, Detail=6.0, Roughness=.62)
    L.new(tc.outputs['Object'], m3.inputs[0]); L.new(m3.outputs[0], fibre.inputs['Vector'])
    # Pores: short dark dashes
    m4 = node('ShaderNodeMapping'); m4.inputs['Scale'].default_value = (1.6, 46, 1)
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
    v = mix(frac.outputs[0], fibre.outputs[0], .55)
    v = mix(v, wander.outputs[0], .38)
    ramp = node('ShaderNodeValToRGB')
    cr = ramp.color_ramp
    cr.elements[0].position, cr.elements[1].position = .26, .74
    cr.elements[0].color = (.050, .024, .012, 1)
    cr.elements[1].color = (.265, .140, .070, 1)
    e = cr.elements.new(.50); e.color = (.135, .066, .032, 1)
    L.new(v, ramp.inputs[0])
    dark = N.new('ShaderNodeMix'); dark.data_type = 'RGBA'; dark.blend_type = 'MULTIPLY'
    dark.inputs[0].default_value = .5
    L.new(ramp.outputs[0], dark.inputs[6]); L.new(pr.outputs[0], dark.inputs[7])
    L.new(dark.outputs[2], bsdf.inputs['Base Color'])
    bump = node('ShaderNodeBump', Strength=.35, Distance=.02)
    L.new(mix(fibre.outputs[0], pr.outputs[0], .5), bump.inputs['Height'])
    L.new(bump.outputs[0], bsdf.inputs['Normal'])


def make_wood():
    s = reset()
    res = (1024, 512) if FAST else (2048, 1024)
    bake_plane(s, 'walnut', 8, 4, walnut, [('DIFFUSE', 'w_c.png', 'sRGB'), ('NORMAL', 'w_n.png', 'Non-Color')], res)
    save('walnut')
    webp(TMP + '/w_c.png', 'walnut-color.webp', 78)
    webp(TMP + '/w_n.png', 'walnut-normal.webp', 70, (1024, 512))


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
        add(box('side', a, b, 0, DEPTH, 0, z[2], .022), True)
    for i, zz in enumerate(z[:2]):            # shelves: a deep board behind a thicker front rail
        add(box('board', -hw, hw, .10, DEPTH, zz + BOARD - .26, zz + BOARD, .012))
        add(box('rail', -hw + .002, hw - .002, .015, .115, zz, zz + BOARD + .001, .02))
    add(box('top', -hw - SIDE - .13, hw + SIDE + .13, -.13, DEPTH + .02, z[2] + .16, top, .03))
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
        o = box(name, groove, BW, -CV / 2, CV / 2, -BH / 2, BH / 2, .016)
        o.data.materials.append(cl); o.data.materials.append(en)
        inner = 1 if name == 'front' else -1
        for p in o.data.polygons:
            if p.normal.y * inner > .9: p.material_index = 1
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
    pt, ph, seg = BT - 2 * CV, BH - .14, 10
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
            uv[li].uv = (c.y / pt + .5, c.z / ph + .5) if abs(p.normal.x) > .5 else (c.y / pt + .5, c.x / BW)
    obs.append(o)
    for o in obs:                             # pose for the .blend: a closed book
        if o.name.startswith('front'): o.location.y = -(BT - CV) / 2
        if o.name.startswith('back'): o.location.y = (BT - CV) / 2
    save('book')
    for o in obs: o.location = (0, 0, 0)
    export('book', obs)


# ───────────────────────── objects
def lathe(name, prof, seg=44):
    P = [np.array(p) for p in [prof[0]] + prof + [prof[-1]]]      # smooth curve through the profile
    prof = [tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
            for a, b, c, d in zip(P, P[1:], P[2:], P[3:]) for t in (0, .5)] + [prof[-1]]
    prof = [(max(r, .0001), z) for r, z in prof]
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)] for r, z in prof]
    for a, b in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bm.faces.new(list(reversed(rings[0])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = mesh_object(name, bm)
    activate(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
    return o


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
    red, cream, steel = material('red_enamel', (142, 62, 48), .42), material('cream_enamel', (226, 214, 186), .42), material('steel', (150, 148, 142), .34, .9)
    glass, brass = material('dark_glass', (34, 44, 50), .12), material('brass', (188, 152, 92), .32, .9)
    glaze, dry = material('glaze', (58, 84, 92), .28), material('dry_stem', (142, 112, 72), .9)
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
    # Vase with a few dry stems
    vase = lathe('v', [(.0001, 0), (.27, 0), (.29, .03), (.40, .30), (.445, .55), (.40, .80), (.24, 1.02), (.165, 1.16), (.16, 1.28), (.205, 1.36), (.185, 1.365), (.14, 1.28), (.14, 1.1)])
    vs = [(vase, glaze)]
    random.seed(3)
    for i in range(6):
        a = i * 1.05 + .3; lean = .14 + .09 * (i % 3); h = 2.15 + .12 * (i % 3) - .09 * (i % 2)
        ex, ey = math.cos(a) * lean * 2.0, math.sin(a) * lean * 1.3
        vs.append((tube('stem', [(0, 0, 1.0), (ex * .35, ey * .35, 1.55), (ex, ey, h)], .010, 3), dry))
        for k in range(7):
            t = k / 7
            p = (ex * (1 - .14 * t) + .035 * math.cos(k * 2.4), ey * (1 - .14 * t) + .035 * math.sin(k * 2.4), h - .42 * t)
            vs.append((ball('seed', p, (.026, .026, .046), 6), dry))
    vase = join('vase', *zip(*vs))
    # Brass bookend: an open quarter arch on a foot
    bm = bmesh.new()
    ts = np.linspace(0, math.pi / 2, 24)
    arc = lambda r, h, x0, z0: [(x0 + r * math.sin(t), z0 + h * math.cos(t)) for t in ts]
    outer, inner = [(0, 0)] + arc(.92, 1.32, 0, 0), [(.11, .11)] + arc(.70, 1.08, .11, .11)
    V = [[[bm.verts.new((x, y, z)) for x, z in ring] for ring in (outer, inner)] for y in (0, .62)]
    n = len(outer)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((V[0][0][i], V[0][0][j], V[0][1][j], V[0][1][i])); bm.faces.new((V[1][0][j], V[1][0][i], V[1][1][i], V[1][1][j]))
        bm.faces.new((V[0][0][j], V[0][0][i], V[1][0][i], V[1][0][j])); bm.faces.new((V[0][1][i], V[0][1][j], V[1][1][j], V[1][1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    be = mesh_object('b', bm); bevel(be, .014, 2, 40)
    be = join('bookend', [be], [brass])
    # Spread them out for the .blend, then export at the origin
    vase.location.x, be.location.x = 2.4, 3.6
    save('props')
    vase.location.x = be.location.x = 0
    export('props', [heli, vase, be])


if want('wood'): make_wood()
if want('cloth'): make_cloth()
if want('shelf'):
    for k, w in SHELVES.items(): make_shelf(k, w)
if want('book'): make_book()
if want('props'): make_props()
print('done:', {f: os.path.getsize(os.path.join(OUT, f)) for f in sorted(os.listdir(OUT))})
