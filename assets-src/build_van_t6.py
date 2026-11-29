"""
Prepares the customer-supplied VW T6 van (volkswagen_van_t6.glb) for the website:
  - bakes transforms, scales to ~5.4 m, wheels on the ground, front toward +Y (= -Z in three.js)
  - joins meshes per material and decimates (337k -> ~80k polys), shrinks textures to 512 px, tames metalness (no env map in the scene)
  - adds the Demiri logo as decals on both cargo sides
Run: "C:\\Program Files\\Blender Foundation\\Blender 5.2\\blender.exe" -b --python assets-src/build_van_t6.py
Source model path is set below (not committed to the repo: ~23 MB).
"""
import bpy, os, math
from mathutils import Vector, Matrix

SRC = r'C:\Users\gotra\Downloads\volkswagen_van_t6.glb'
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'public', 'assets', 'van.glb')
LOGO = os.path.join(HERE, '..', 'public', 'assets', 'logo.png')
TARGET_LEN = 5.4

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
sc = bpy.context.scene

# ---- bake world transforms into meshes, drop the hierarchy ----
meshes = [o for o in sc.objects if o.type == 'MESH']
for o in meshes:
    me = o.data
    me.transform(o.matrix_world)
    o.parent = None
    o.matrix_world = Matrix.Identity(4)
for o in [o for o in sc.objects if o.type != 'MESH']:
    bpy.data.objects.remove(o, do_unlink=True)

# ---- join per material ----
by_mat = {}
for o in meshes:
    key = o.material_slots[0].material.name if o.material_slots and o.material_slots[0].material else 'none'
    by_mat.setdefault(key, []).append(o)
joined = {}
for key, objs in by_mat.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    joined[key] = bpy.context.active_object
    joined[key].name = 'T6_' + key

# ---- normalise size / placement / orientation ----
def bounds():
    lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
    for o in joined.values():
        for v in o.data.vertices:
            for i in range(3):
                lo[i] = min(lo[i], v.co[i]); hi[i] = max(hi[i], v.co[i])
    return lo, hi
lo, hi = bounds()
s = TARGET_LEN / (hi.y - lo.y)
cx, cy = (lo.x + hi.x) / 2, (lo.y + hi.y) / 2
# front is -Y in the source; we want +Y => rotate 180 deg about Z
M = Matrix.Rotation(math.pi, 4, 'Z') @ Matrix.Scale(s, 4) @ Matrix.Translation((-cx, -cy, -lo.z))
for o in joined.values(): o.data.transform(M)
lo, hi = bounds()
print('VAN size', [round(v, 2) for v in (hi - lo)], 'len', round(hi.y - lo.y, 2))

# ---- decimate heavy meshes ----
for key, o in joined.items():
    n = len(o.data.polygons)
    if n > 3000:
        ratio = 0.12 if 'pneu' in key else 0.22
        md = o.modifiers.new('dec', 'DECIMATE'); md.ratio = ratio
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier='dec')
    for p in o.data.polygons: p.use_smooth = True
print('VAN polys', sum(len(o.data.polygons) for o in joined.values()))

# ---- textures + materials ----
for img in bpy.data.images:
    if img.size[0] > 512: img.scale(512, 512)
for m in bpy.data.materials:
    if not m.use_nodes: continue
    b = m.node_tree.nodes.get('Principled BSDF')
    if not b: continue
    inp = b.inputs['Metallic']
    for l in list(inp.links): m.node_tree.links.remove(l)
    inp.default_value = 0.0 if m.name in ('verre', 'verre_noir', 'mirroir', 'tissu', 'plastique_noir', 'pneu') else 0.18
    for name in ('Coat Weight', 'Specular IOR Level'):
        if name in b.inputs:
            for l in list(b.inputs[name].links): m.node_tree.links.remove(l)
    if m.name == 'metal_blanc':
        b.inputs['Roughness'].default_value = 0.45
        for l in list(b.inputs['Roughness'].links): m.node_tree.links.remove(l)
    if m.name in ('verre', 'verre_noir'):
        b.inputs['Base Color'].default_value = (0.01, 0.015, 0.02, 1)
        for l in list(b.inputs['Base Color'].links): m.node_tree.links.remove(l)
        b.inputs['Alpha'].default_value = 0.35
        if hasattr(m, 'surface_render_method'): m.surface_render_method = 'BLENDED'
        if hasattr(m, 'blend_method'): m.blend_method = 'BLEND'

# ---- logo decals: the panels marked by the customer ----
#  * rear side panel on both flanks (recessed rectangle behind the sliding door)
#  * upper rear-door panel
# Coordinates measured from orthographic renders (new space: x right, y front, z up).
# Shrink-wrap target = everything solid (body + glass) merged into one temporary mesh.
bpy.ops.object.select_all(action='DESELECT')
tmp = []
for o in joined.values():
    c = o.copy(); c.data = o.data.copy(); sc.collection.objects.link(c); tmp.append(c); c.select_set(True)
bpy.context.view_layer.objects.active = tmp[0]
bpy.ops.object.join()
target = bpy.context.active_object

dm = bpy.data.materials.new('VanDecal'); dm.use_nodes = True
if hasattr(dm, 'surface_render_method'): dm.surface_render_method = 'BLENDED'
if hasattr(dm, 'blend_method'): dm.blend_method = 'BLEND'
nt = dm.node_tree; bsdf = nt.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = 0.45
tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = bpy.data.images.load(LOGO)
nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color']); nt.links.new(tex.outputs['Alpha'], bsdf.inputs['Alpha'])

ASPECT = 365 / 640

def decal(name, axis, direction, u0, u1, zc, width, nx=48, ny=28):
    """axis 'x' (side flank) or 'y' (rear). direction = +1/-1: which side of the van the decal is on."""
    h = width * ASPECT
    z0, z1 = zc - h / 2, zc + h / 2
    vs, fs, uvs = [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            u, v = i / nx, j / ny
            s_ = u0 + (u1 - u0) * u
            vs.append((direction * 4.0, s_, z0 + (z1 - z0) * v) if axis == 'x' else (s_, direction * 8.0, z0 + (z1 - z0) * v))
            uvs.append((u, v))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            fs.append((a, a + 1, a + nx + 2, a + nx + 1))
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); me.update()
    uv = me.uv_layers.new(name='UVMap')
    for poly in me.polygons:
        for li in poly.loop_indices: uv.data[li].uv = uvs[me.loops[li].vertex_index]
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(dm)
    md = o.modifiers.new('wrap', 'SHRINKWRAP'); md.target = target; md.wrap_method = 'PROJECT'
    if axis == 'x': md.use_project_x = True
    else: md.use_project_y = True
    md.use_negative_direction = direction > 0; md.use_positive_direction = direction < 0
    md.offset = 0.006
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier='wrap')
    return o

# flank panel: y -2.10 .. -1.20, centre height 1.71 (decal reads left->right seen from outside)
side_w = 0.90
decal('DecalR', 'x', +1, -2.10, -1.20, 1.71, side_w)      # +X flank: front (+Y) is to the viewer's right -> u along +Y
decal('DecalL', 'x', -1, -1.20, -2.10, 1.71, side_w)      # -X flank: u along -Y
# upper rear-door panel (seen from behind, u along +X)
decal('DecalRear', 'y', -1, -0.545, 0.545, 1.64, 1.09)

bpy.data.objects.remove(target, do_unlink=True)

# ---- export ----
bpy.ops.object.select_all(action='SELECT')
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                          export_image_format='JPEG', export_jpeg_quality=80, export_cameras=False, export_lights=False)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'van_t6.blend'))
print('EXPORTED', OUT, os.path.getsize(OUT))
