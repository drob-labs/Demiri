"""
City surroundings for the Demiri hero house -> public/assets/city.glb
 - lawn, 2 side roads (x = +-14, running along z), 1 cross street behind the house (z = -12), sidewalks, lane markings
 - city blocks with window textures (dim lit windows, no bright lights), trees, street lamps
Coordinates are written in three.js terms (x right, y up, z toward viewer) and converted to Blender (x, -z, y).
Run: "C:\\Program Files\\Blender Foundation\\Blender 5.2\\blender.exe" -b --python assets-src/build_city.py
"""
import bpy, bmesh, os, math, random
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'public', 'assets', 'city.glb')
random.seed(11); np.random.seed(11)
bpy.ops.wm.read_factory_settings(use_empty=True)
col = bpy.data.collections.new('City'); bpy.context.scene.collection.children.link(col)

# ---------------- textures ----------------
TILE_W, TILE_H = 12.0, 12.8       # metres covered by one 4x4-window tile
def make_tiles():
    N = 256; cell = N // 4
    rng = np.random.RandomState(5)
    lit = rng.rand(4, 4) < 0.28
    emis = np.zeros((N, N, 4), np.float32); emis[..., 3] = 1
    tints = [(0.20, 0.21, 0.23), (0.17, 0.18, 0.20), (0.22, 0.20, 0.19), (0.14, 0.16, 0.19)]
    albs = [np.zeros((N, N, 4), np.float32) for _ in tints]
    for k, t in enumerate(tints):
        albs[k][..., :3] = t; albs[k][..., 3] = 1
    for r in range(4):
        for c in range(4):
            y0, y1 = r * cell + 18, (r + 1) * cell - 16
            x0, x1 = c * cell + 14, (c + 1) * cell - 14
            for k in range(4): albs[k][y0:y1, x0:x1, :3] = (0.015, 0.02, 0.03)
            if lit[r, c]:
                tone = np.array([1.0, 0.72 + 0.1 * rng.rand(), 0.40 + 0.2 * rng.rand()])
                emis[y0:y1, x0:x1, :3] = tone
    paths = []
    for name, arr in [(f'facade_albedo{k}', albs[k]) for k in range(4)] + [('facade_emissive', emis)]:
        p = os.path.join(HERE, name + '.png')
        im = bpy.data.images.new(name, N, N, alpha=False)
        im.pixels = arr.ravel().tolist()
        im.filepath_raw = p; im.file_format = 'PNG'; im.save()
        paths.append(p)
    return paths

paths = make_tiles()
emis_img = bpy.data.images.load(paths[-1])

def pbr(name, color, rough=0.9, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return m

def facade_mat(k):
    m = bpy.data.materials.new(f'Facade{k}'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.85
    t1 = nt.nodes.new('ShaderNodeTexImage'); t1.image = bpy.data.images.load(paths[k]); t1.interpolation = 'Closest'
    t2 = nt.nodes.new('ShaderNodeTexImage'); t2.image = emis_img; t2.interpolation = 'Closest'
    nt.links.new(t1.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(t2.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 0.45
    return m

FAC = [facade_mat(k) for k in range(4)]
M = {
    'lawn': pbr('Lawn', (0.03, 0.05, 0.032), 1.0),
    'asphalt': pbr('Asphalt', (0.022, 0.024, 0.027), 0.85),
    'walk': pbr('Sidewalk', (0.13, 0.13, 0.135), 0.9),
    'mark': pbr('LaneMark', (0.55, 0.55, 0.5), 0.8),
    'leaf': pbr('Foliage', (0.02, 0.055, 0.03), 1.0),
    'trunk': pbr('Trunk', (0.05, 0.035, 0.025), 1.0),
    'pole': pbr('LampPole', (0.05, 0.055, 0.06), 0.5, 0.7),
    'roofbox': pbr('RoofBox', (0.06, 0.06, 0.065), 0.9),
}
groups = {k: [] for k in list(M.keys()) + ['fac0', 'fac1', 'fac2', 'fac3']}

def link(o, key):
    for c in o.users_collection: c.objects.unlink(o)
    col.objects.link(o); groups[key].append(o)

def box(key, x0, x1, y0, y1, z0, z1):
    """three.js extents -> Blender box"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x = (x0 + x1) / 2 + v.co.x * (x1 - x0)
        v.co.y = -((z0 + z1) / 2) + v.co.y * (z1 - z0)
        v.co.z = (y0 + y1) / 2 + v.co.z * (y1 - y0)
    me = bpy.data.meshes.new(key); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(key, me); link(o, key)
    me.materials.append(M[key]); return o

def building(cx, cz, w, d, floors, variant):
    H = floors * 3.2
    key = f'fac{variant}'
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x = cx + v.co.x * w; v.co.y = -cz + v.co.y * d; v.co.z = H / 2 + v.co.z * H
    me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free()
    uv = me.uv_layers.new(name='UVMap')
    for poly in me.polygons:
        n = poly.normal
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            if abs(n.z) > 0.5: uv.data[li].uv = (0.02, 0.02)
            elif abs(n.x) > 0.5: uv.data[li].uv = (co.y / TILE_W, co.z / TILE_H)
            else: uv.data[li].uv = (co.x / TILE_W, co.z / TILE_H)
    o = bpy.data.objects.new('Building', me); link(o, key)
    me.materials.append(FAC[variant])
    if random.random() < 0.6:   # rooftop unit
        rw, rd = w * 0.35, d * 0.3
        box('roofbox', cx - w * 0.15, cx - w * 0.15 + rw, H, H + 1.6, cz - d * 0.1, cz - d * 0.1 + rd)

# ---------------- ground, roads ----------------
RX = 14.0            # side road centre x
RW = 7.0             # road width
CZ = -12.0           # cross street centre z
ZMIN, ZMAX = -70.0, 48.0
box('lawn', -160, 160, -0.3, 0.0, -160, 160)
for sx in (-1, 1):
    x0, x1 = RX - RW / 2, RX + RW / 2
    box('asphalt', sx * x0 if False else min(sx * x0, sx * x1), max(sx * x0, sx * x1), 0.0, 0.03, ZMIN, ZMAX)
    for side in (-1, 1):                       # sidewalks both sides
        a = sx * (RX + side * (RW / 2 + 1.0)) - 1.0; b = a + 2.0
        box('walk', a, b, 0.0, 0.14, ZMIN, ZMAX)
box('asphalt', -ZMAX - 20, ZMAX + 20, 0.0, 0.03, CZ - RW / 2, CZ + RW / 2)
for side in (-1, 1):
    zc = CZ + side * (RW / 2 + 1.0)
    box('walk', -90, 90, 0.0, 0.14, zc - 1.0, zc + 1.0)
# dashed centre lines
z = ZMIN + 2
while z < ZMAX - 2:
    if abs(z - CZ) > RW / 2 + 1.5:
        for sx in (-1, 1): box('mark', sx * RX - 0.08, sx * RX + 0.08, 0.03, 0.04, z, z + 2.0)
    z += 5.0
x = -80.0
while x < 80.0:
    if abs(abs(x) - RX) > RW / 2 + 1.5: box('mark', x, x + 2.0, 0.03, 0.04, CZ - 0.08, CZ + 0.08)
    x += 5.0

# ---------------- trees + lamps along sidewalks ----------------
def tree(x, z):
    h = 2.2 + random.random() * 0.8
    box('trunk', x - 0.1, x + 0.1, 0.0, h, z - 0.1, z + 0.1)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1.0, location=(x, -z, h + 1.0))
    o = bpy.context.active_object; o.scale = (1.5, 1.5, 1.8); link(o, 'leaf'); o.data.materials.append(M['leaf'])

def lamp(x, z, face):
    box('pole', x - 0.06, x + 0.06, 0.0, 6.0, z - 0.06, z + 0.06)
    ax0, ax1 = sorted((x - 0.04, x + 0.04 + face * 0.9))
    box('pole', ax0, ax1, 6.0, 6.12, z - 0.15, z + 0.15)

for sx in (-1, 1):
    for side in (-1, 1):
        xs = sx * (RX + side * (RW / 2 + 1.0))
        z = ZMIN + 6
        i = 0
        while z < ZMAX - 4:
            if abs(z - CZ) > RW / 2 + 3:
                (tree if i % 2 == 0 else lambda a, b: lamp(a, b, -sx * side))(xs, z)
            z += 9.0; i += 1
for side in (-1, 1):
    zs = CZ + side * (RW / 2 + 1.0)
    x = -66.0; i = 0
    while x < 66.0:
        if abs(abs(x) - RX) > RW / 2 + 3 and abs(x) > 9:
            (tree if i % 2 == 0 else lambda a, b: lamp(a, b, 0))(x, zs)
        x += 9.0; i += 1

# ---------------- city blocks ----------------
def block(x0, x1, z0, z1, hmin=4, hmax=12):
    """fill a rectangle with buildings"""
    z = z0
    while z < z1 - 8:
        d = random.choice([10, 12, 14, 16]); d = min(d, z1 - z)
        x = x0
        while x < x1 - 8:
            w = random.choice([9, 12, 15]); w = min(w, x1 - x)
            if w >= 8:
                building(x + w / 2, z + d / 2, w, d, random.randint(hmin, hmax), random.randint(0, 3))
            x += w + random.choice([2, 3, 4])
        z += d + random.choice([3, 4])

OUTER = RX + RW / 2 + 2.0 + 2.0     # first free x beyond the outer sidewalk
for sx in (-1, 1):
    for row in range(2):
        a = OUTER + row * 17
        xa, xb = (a, a + 15) if sx > 0 else (-a - 15, -a)
        block(xa, xb, ZMIN, ZMAX, 3, 7 + row * 3)
# between the side roads, behind the cross street (hidden behind the house from the front)
inner = RX - RW / 2 - 2.0 - 1.5
for row in range(2):
    za = CZ - RW / 2 - 2.0 - 3 - row * 18
    block(-inner, inner, za - 15, za, 2, 3 + row * 2)
# far front row so the view from inside the house has a skyline
for row in range(2):
    za = ZMAX + 6 + row * 18
    block(-70, 70, za, za + 15, 3, 9)

# ---------------- join per material ----------------
bpy.ops.object.select_all(action='DESELECT')
for key, objs in groups.items():
    objs = [o for o in objs if o.name in bpy.data.objects]
    if not objs: continue
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    bpy.context.active_object.name = 'City_' + key
    for p in bpy.context.active_object.data.polygons: p.use_smooth = False

bpy.ops.object.select_all(action='SELECT')
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_cameras=False, export_lights=False)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'city.blend'))
print('EXPORTED', OUT, [o.name for o in col.objects])
