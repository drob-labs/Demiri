"""
Branded work van (Demiri logo on both sides) -> public/assets/van.glb
Van drives toward -Z in three.js (= +Y in Blender). Origin: ground contact, centre of the van.
Run: "C:\\Program Files\\Blender Foundation\\Blender 5.2\\blender.exe" -b --python assets-src/build_van.py
"""
import bpy, bmesh, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'public', 'assets', 'van.glb')
LOGO = os.path.join(HERE, '..', 'public', 'assets', 'logo.png')
bpy.ops.wm.read_factory_settings(use_empty=True)
col = bpy.data.collections.new('Van'); bpy.context.scene.collection.children.link(col)

def mat(name, c, rough=0.5, metal=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    return m

WHITE = mat('VanWhite', (0.72, 0.72, 0.70), 0.35, 0.1)
GLASS = mat('VanGlass', (0.01, 0.015, 0.02), 0.08, 0.0)
BLACK = mat('VanBlack', (0.012, 0.012, 0.014), 0.8)
GREY = mat('VanBumper', (0.12, 0.12, 0.13), 0.6, 0.3)
BLUE = mat('VanBlue', (0.012, 0.074, 0.38), 0.4, 0.1)           # logo blue stripe
HEAD = mat('VanHead', (0.8, 0.8, 0.75), 0.2, emit=(1.0, 0.9, 0.7), strength=0.35)
TAIL = mat('VanTail', (0.4, 0.02, 0.02), 0.3, emit=(0.8, 0.03, 0.03), strength=0.35)

# logo decal (alpha)
dm = bpy.data.materials.new('VanDecal'); dm.use_nodes = True
if hasattr(dm, 'surface_render_method'): dm.surface_render_method = 'BLENDED'
if hasattr(dm, 'blend_method'): dm.blend_method = 'BLEND'
nt = dm.node_tree; bsdf = nt.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = 0.4
tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = bpy.data.images.load(LOGO)
nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color']); nt.links.new(tex.outputs['Alpha'], bsdf.inputs['Alpha'])

def link(o):
    for c in o.users_collection: c.objects.unlink(o)
    col.objects.link(o)

def box(name, cx, cy, cz, sx, sy, sz, m, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(cx, cy, cz))
    o = bpy.context.active_object; o.name = name; o.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 2
        bpy.ops.object.modifier_apply(modifier='b')
    o.data.materials.append(m); link(o); return o

def quad(name, pts, m):
    me = bpy.data.meshes.new(name)
    me.from_pydata(pts, [], [(0, 1, 2, 3)]); me.update()
    uv = me.uv_layers.new(name='UVMap')
    for li, t in zip(me.polygons[0].loop_indices, [(0, 0), (1, 0), (1, 1), (0, 1)]): uv.data[li].uv = t
    o = bpy.data.objects.new(name, me); link(o); me.materials.append(m); return o

L = 5.4; Wd = 2.0
# lower body + cargo box + cab
box('Chassis', 0, 0, 0.62, Wd, L, 0.5, WHITE, 0.05)
box('Cargo', 0, -0.75, 1.75, Wd, 3.7, 1.75, WHITE, 0.08)
box('Cab', 0, 1.65, 1.38, Wd, 1.9, 1.1, WHITE, 0.08)
hood = box('Hood', 0, 2.35, 1.0, Wd * 0.98, 0.9, 0.55, WHITE, 0.06)
# windscreen (raked) + side windows
ws = box('Windscreen', 0, 1.92, 1.72, Wd * 0.92, 0.1, 0.78, GLASS); ws.rotation_euler[0] = math.radians(-30)
for sx in (-1, 1):
    box(f'SideWin{sx}', sx * (Wd / 2 + 0.005), 1.5, 1.62, 0.02, 1.1, 0.6, GLASS)
box('RoofPad', 0, 0.9, 2.65, Wd * 0.9, 1.4, 0.04, GREY)
# bumpers, grille, lights
box('BumperF', 0, 2.78, 0.62, Wd, 0.12, 0.3, GREY, 0.03)
box('BumperR', 0, -2.78, 0.62, Wd, 0.12, 0.3, GREY, 0.03)
box('Grille', 0, 2.805, 0.95, Wd * 0.6, 0.04, 0.22, BLACK)
for sx in (-1, 1):
    box(f'Head{sx}', sx * 0.78, 2.8, 1.02, 0.28, 0.05, 0.14, HEAD)
    box(f'Tail{sx}', sx * 0.88, -2.76, 1.1, 0.1, 0.05, 0.32, TAIL)
# blue stripe along the lower body
for sx in (-1, 1):
    box(f'Stripe{sx}', sx * (Wd / 2 + 0.006), 0.0, 0.85, 0.01, 5.2, 0.14, BLUE)
# wheels
for sx in (-1, 1):
    for y in (1.7, -1.55):
        bpy.ops.mesh.primitive_cylinder_add(radius=0.38, depth=0.28, location=(sx * (Wd / 2 - 0.05), y, 0.38), vertices=20)
        w = bpy.context.active_object; w.rotation_euler[1] = math.radians(90); w.data.materials.append(BLACK); link(w)
        bpy.ops.mesh.primitive_cylinder_add(radius=0.2, depth=0.3, location=(sx * (Wd / 2 - 0.05), y, 0.38), vertices=12)
        h = bpy.context.active_object; h.rotation_euler[1] = math.radians(90); h.data.materials.append(GREY); link(h)
# logo decals on both cargo sides (reads left->right from outside)
y0, y1, zb, zt = -2.45, 0.3, 1.15, 1.15 + 2.75 * 365 / 640
xs = Wd / 2 + 0.012
quad('DecalR', [(xs, y0, zb), (xs, y1, zb), (xs, y1, zt), (xs, y0, zt)], dm)
quad('DecalL', [(-xs, y1, zb), (-xs, y0, zb), (-xs, y0, zt), (-xs, y1, zt)], dm)
# rear doors decal
quad('DecalRear', [(0.8, -2.762, 1.2), (-0.8, -2.762, 1.2), (-0.8, -2.762, 1.2 + 1.6 * 365 / 640), (0.8, -2.762, 1.2 + 1.6 * 365 / 640)], dm)

# join everything except decals for fewer draw calls? keep as is (small)
bpy.ops.object.select_all(action='SELECT')
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_cameras=False, export_lights=False)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'van.blend'))
print('EXPORTED', OUT)
