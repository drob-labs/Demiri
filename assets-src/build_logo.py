"""
Builds a 3D rooftop billboard of the Demiri logo: free-standing letters (transparent background) on a steel raceway frame with legs, braces and flood lights.
Origin = centre of the base (sits on the roof ridge), sign faces +Z in three.js. Exports public/assets/logo3d.glb.
Run: "C:\\Program Files\\Blender Foundation\\Blender 5.2\\blender.exe" -b --python assets-src/build_logo.py
"""
import bpy, os, math
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'logo-hi.png')
OUT = os.path.join(HERE, '..', 'public', 'assets', 'logo3d.glb')

LOGO_W = 6.8          # metres across (billboard)
CLEAR = 0.9          # leg height under the sign
LETTER_DEPTH = 0.20   # relief depth
STANDOFF = 0.14

bpy.ops.wm.read_factory_settings(use_empty=True)
col = bpy.data.collections.new('Logo'); bpy.context.scene.collection.children.link(col)

img = bpy.data.images.load(SRC)
w, h = img.size
px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)   # row 0 = bottom
a = px[..., 3] > 0.5
r, g, b = px[..., 0], px[..., 1], px[..., 2]
blue = a & (b > r + 0.15)
grey = a & (np.abs(r - b) < 0.10) & (r > 0.35)
print('mask px', blue.sum(), grey.sum(), 'size', w, h)

def boundary_loops(mask):
    hh, ww = mask.shape
    P = np.pad(mask, 1)
    edges = {}
    def add(p, q): edges.setdefault(p, []).append(q)
    ys, xs = np.nonzero(mask)
    for j, i in zip(ys.tolist(), xs.tolist()):
        if not P[j, i + 1]:         # below empty
            add((i, j), (i + 1, j))
        if not P[j + 1, i + 2]:     # right empty
            add((i + 1, j), (i + 1, j + 1))
        if not P[j + 2, i + 1]:     # above empty
            add((i + 1, j + 1), (i, j + 1))
        if not P[j + 1, i]:         # left empty
            add((i, j + 1), (i, j))
    loops = []
    while edges:
        start = next(iter(edges))
        loop = [start]
        cur = start
        while True:
            outs = edges[cur]
            nxt = outs.pop()
            if not outs: del edges[cur]
            if nxt == start: break
            loop.append(nxt)
            cur = nxt
            if cur not in edges: break
        if len(loop) > 3: loops.append(loop)
    return loops

def rdp(pts, eps):
    if len(pts) < 3: return pts
    p0, p1 = np.array(pts[0], float), np.array(pts[-1], float)
    d = p1 - p0
    n = np.hypot(*d)
    arr = np.array(pts, float)
    if n == 0: dist = np.hypot(*(arr - p0).T)
    else: dist = np.abs(d[0] * (arr[:, 1] - p0[1]) - d[1] * (arr[:, 0] - p0[0])) / n
    i = int(np.argmax(dist))
    if dist[i] > eps:
        return rdp(pts[:i + 1], eps)[:-1] + rdp(pts[i:], eps)
    return [pts[0], pts[-1]]

def simplify_loop(loop, eps=1.3):
    # closed loop: split at farthest point from start
    arr = np.array(loop, float)
    k = int(np.argmax(np.hypot(*(arr - arr[0]).T)))
    a1 = rdp(loop[:k + 1], eps)
    a2 = rdp(loop[k:] + [loop[0]], eps)
    return a1[:-1] + a2[:-1]

def area(l):
    x = np.array([p[0] for p in l]); y = np.array([p[1] for p in l])
    return 0.5 * abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))

S = LOGO_W / w
H = h * S
YC = CLEAR + H / 2                      # logo centre height above the base

import bmesh
from mathutils import Matrix, Vector

def mat(name, c, rough, metal, emit=None, strength=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*c, 1)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if emit:
        bsdf.inputs['Emission Color'].default_value = (*emit, 1)
        bsdf.inputs['Emission Strength'].default_value = strength
    return m

BLUE = mat('LogoBlue', (0.012, 0.074, 0.38), 0.35, 0.15)   # ~ #1c4da6
GREY = mat('LogoGrey', (0.37, 0.37, 0.37), 0.4, 0.2)       # ~ #a3a3a3
STEEL = mat('BillboardSteel', (0.05, 0.055, 0.06), 0.5, 0.8)

def link(o):
    for c in o.users_collection: c.objects.unlink(o)
    col.objects.link(o)

def make(mask, name, material):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    cu.extrude = LETTER_DEPTH / 2
    n = 0
    for lp in boundary_loops(mask):
        s = simplify_loop(lp)
        if len(s) < 3 or area(s) < 25: continue
        sp = cu.splines.new('POLY'); sp.points.add(len(s) - 1); sp.use_cyclic_u = True
        for pt, (x, y) in zip(sp.points, s):
            pt.co = ((x - w / 2) * S, (y - h / 2) * S, 0, 1)
        n += 1
    ob = bpy.data.objects.new(name, cu); col.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
    bpy.ops.object.convert(target='MESH')
    ob = bpy.context.active_object
    z0 = STANDOFF + LETTER_DEPTH / 2
    # logo plane (x, y, depth z) -> Blender (x, -(z+z0), y+YC)   [faces -Y = +Z in three.js]
    ob.data.transform(Matrix(((1, 0, 0, 0), (0, 0, -1, -z0), (0, 1, 0, YC), (0, 0, 0, 1))))
    ob.data.materials.append(material)
    for p in ob.data.polygons: p.use_smooth = False
    print(name, 'loops', n)
    return ob

def box(name, cx, cy, cz, sx, sy, sz, material):
    """three.js-style centre/size -> Blender (x, -z, y)"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(cx, -cz, cy))
    o = bpy.context.active_object; o.name = name
    o.scale = (sx, sz, sy)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(material); link(o); return o

def strut(name, p1, p2, r, material):
    """cylinder between two three.js-space points"""
    a = Vector((p1[0], -p1[2], p1[1])); b = Vector((p2[0], -p2[2], p2[1]))
    d = b - a
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d.length, location=(a + b) / 2, vertices=10)
    o = bpy.context.active_object; o.name = name
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    o.data.materials.append(material); link(o); return o

parts = [make(blue, 'LogoBlue', BLUE), make(grey, 'LogoGrey', GREY)]

# ---- steel raceway frame behind the letters ----
Wf = LOGO_W + 0.3
top, bot = CLEAR, CLEAR + H
for i, y in enumerate((top + 0.32, YC, bot - 0.32)):
    parts.append(box(f'Rail{i}', 0, y, 0, Wf, 0.10, 0.08, STEEL))
for i, x in enumerate((-Wf / 2 + 0.05, Wf / 2 - 0.05)):
    parts.append(box(f'SideRail{i}', x, YC, 0, 0.10, H + 0.05, 0.08, STEEL))
# standoff pins from rails to letters
for i, (x, y) in enumerate([(-2.6, top + 0.32), (2.6, top + 0.32), (0, top + 0.32), (-2.6, YC), (2.6, YC), (0, YC), (-2.6, bot - 0.32), (2.6, bot - 0.32), (0, bot - 0.32)]):
    parts.append(strut(f'Pin{i}', (x, y, 0.0), (x, y, STANDOFF + 0.02), 0.025, STEEL))

# ---- legs, base plates, A-frame braces to the roof slopes ----
for i, x in enumerate((-2.6, 2.6)):
    parts.append(box(f'Leg{i}', x, (CLEAR + 0.32) / 2, 0, 0.14, CLEAR + 0.32, 0.14, STEEL))
    parts.append(box(f'Base{i}', x, 0.02, 0, 0.6, 0.04, 0.6, STEEL))
    for sgn, nm in ((1, 'F'), (-1, 'B')):
        parts.append(strut(f'Brace{nm}{i}', (x, CLEAR * 0.75, 0.0), (x, -0.62, sgn * 1.1), 0.06, STEEL))
        parts.append(box(f'Foot{nm}{i}', x, -0.62, sgn * 1.1, 0.4, 0.05, 0.4, STEEL))


bpy.ops.object.select_all(action='DESELECT')
for o in col.objects: o.select_set(True)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_cameras=False, export_lights=False)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'logo3d.blend'))
print('EXPORTED', OUT, 'sign height', round(H, 2))
