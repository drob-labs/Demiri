"""
Builds the hero house for the Demiri website and exports public/assets/house.glb.
Run:  "C:\\Program Files\\Blender Foundation\\Blender 5.2\\blender.exe" -b --python assets-src/build_house.py
Coordinates are given in three.js terms (x right, y up, z toward viewer); converted to Blender (x, -z, y).
"""
import bpy, bmesh, math, os
from mathutils import Vector

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'assets', 'house.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)
col = bpy.data.collections.new('House'); bpy.context.scene.collection.children.link(col)

_mats = {}
def mat(name, color, rough=0.8, metal=0.0, emit=None, emit_strength=0.0, alpha=1.0):
    if name in _mats: return _mats[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = emit_strength
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        if hasattr(m, 'surface_render_method'): m.surface_render_method = 'BLENDED'
        if hasattr(m, 'blend_method'): m.blend_method = 'BLEND'
    _mats[name] = m
    return m

PLASTER = mat('Plaster', (0.80, 0.78, 0.74), 0.92)
PLASTER_IN = mat('PlasterWarm', (0.85, 0.80, 0.70), 0.9)
DARK = mat('DarkMetal', (0.04, 0.045, 0.05), 0.45, 0.6)
ROOF = mat("RoofMetal", (0.02, 0.022, 0.025), 0.6, 0.2)
WOOD = mat("OakFloor", (0.05, 0.035, 0.022), 0.95)
SLAT = mat('AcousticSlat', (0.55, 0.36, 0.18), 0.6)
GLOW_CEIL = mat('CeilingGlow', (1, 0.8, 0.5), 1.0, emit=(1.0, 0.72, 0.38), emit_strength=1.6)
GLOW_WIN = mat('WindowGlow', (1, 0.8, 0.5), 1.0, emit=(1.0, 0.72, 0.38), emit_strength=4.5)
GLASS = mat('Glass', (0.01, 0.02, 0.03), 0.05, alpha=0.25)
STEEL = mat('SteelStud', (0.62, 0.65, 0.68), 0.35, 0.9)
BOARD = mat('Plasterboard', (0.80, 0.79, 0.75), 0.95)
BOARD_G = mat('PlasterboardGrey', (0.62, 0.62, 0.60), 0.95)
WOOL = mat('MineralWool', (0.85, 0.72, 0.30), 1.0)

def link(o):
    for c in o.users_collection: c.objects.unlink(o)
    col.objects.link(o)

def box(name, cx, cy, cz, sx, sy, sz, m, bevel=0.0, rx=0.0):
    """three.js centre (cx,cy,cz) and size (sx,sy,sz)."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(cx, -cz, cy))
    o = bpy.context.active_object; o.name = name
    o.scale = (sx, sz, sy)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if rx: o.rotation_euler[0] = rx
    if bevel:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = 2
        bpy.ops.object.modifier_apply(modifier='b')
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth() if bevel else None
    link(o); return o

def cyl(name, cx, cy, cz, r, h, m):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=(cx, -cz, cy), vertices=12)
    o = bpy.context.active_object; o.name = name; o.data.materials.append(m); link(o); return o

W, FLOOR, H1, TOP = 6.0, 1.1, 3.9, 3.9   # half width, floor top, wall top
Z0, Z1 = -3.0, 4.0                       # rear / front wall centre planes

# ---------- platform, stilts ----------
box('Deck', 0, 0.93, 0.5, 13.6, 0.36, 8.8, DARK, 0.04)
box('Floor', 0, 1.1, 0.5, 12.0, 0.04, 7.0, WOOD)
for i, (x, z) in enumerate([(-6.3, -3.4), (6.3, -3.4), (-6.3, 4.4), (6.3, 4.4), (0, -3.4), (0, 4.4)]):
    cyl(f'Stilt{i}', x, -0.2, z, 0.14, 2.4, DARK)

# ---------- shell ----------
T = 0.3
box('RearWall', 0, (FLOOR + H1) / 2, Z0, 12.6, H1 - FLOOR, T, PLASTER, 0.02)
box('LeftEndWall', -W - T / 2 + 0.15, (FLOOR + H1) / 2, 0.5, T * 1.4, H1 - FLOOR, 7.6, PLASTER, 0.02)
box('RightEndWall', W + T / 2 - 0.15, (FLOOR + H1) / 2, 0.5, T * 1.4, H1 - FLOOR, 7.6, PLASTER, 0.02)
# front wall with 3 openings (x from -2.5 to 6); left bay is the drywall construction zone
fx0, fx1 = -2.5, W
box('FrontSill', (fx0 + fx1) / 2, 1.3, Z1, fx1 - fx0, 0.4, T, mat('SillDark', (0.10, 0.095, 0.09), 0.9), 0.02)
box('FrontHead', (fx0 + fx1) / 2, 3.7, Z1, fx1 - fx0, 0.4, T, PLASTER, 0.02)
for i, (a, b) in enumerate([(-2.5, -1.9), (1.0, 1.4), (4.2, 4.6), (5.7, 6.0)]):
    box(f'FrontPier{i}', (a + b) / 2, 2.5, Z1, b - a, 2.0, T, PLASTER, 0.02)
for i, (a, b) in enumerate([(-1.9, 1.0), (1.4, 4.2), (4.6, 5.7)]):
    box(f'WinFrame{i}', (a + b) / 2, 2.5, Z1 + 0.02, b - a, 2.0, 0.04, GLASS)
    box(f'WinSillFrame{i}', (a + b) / 2, 1.52, Z1 + 0.02, b - a, 0.05, 0.08, DARK)
    box(f'WinHeadFrame{i}', (a + b) / 2, 3.48, Z1 + 0.02, b - a, 0.05, 0.08, DARK)
box('FrontHeadLeft', (-W + fx0) / 2, 3.7, Z1, fx0 + W, 0.4, T, PLASTER, 0.02)  # beam over the open bay

# ---------- drywall construction bay (x -6 .. -2.5) ----------
box('UW_Bottom', -4.25, 1.15, Z1, 3.5, 0.05, 0.06, STEEL)
box('UW_Top', -4.25, 3.5, Z1, 3.5, 0.05, 0.06, STEEL)
x = -5.95
i = 0
while x < -2.4:
    box(f'CW_Stud{i}', x, 2.325, Z1, 0.05, 2.35, 0.06, STEEL); x += 0.625; i += 1
box('Wool_Batt', -5.3, 2.3, Z1 - 0.1, 0.55, 2.2, 0.06, WOOL)
box('Board_Installed', -5.0, 1.75, Z1 + 0.06, 1.2, 1.2 * 1.0 + 0.0, 0.0125 * 2, BOARD)
box('Board_Installed2', -3.8, 1.75, Z1 + 0.06, 1.2, 1.2, 0.025, BOARD)
box('Board_Upper', -5.0, 2.95, Z1 + 0.06, 1.2, 1.2, 0.025, BOARD_G)
box('Board_Leaning', -2.95, 2.0, Z1 + 0.5, 1.2, 2.4, 0.025, BOARD_G, rx=math.radians(-8))

# ---------- acoustic ceiling (ribbed slats) ----------
box('CeilingGlow', 0, 3.86, 0.5, 12.0, 0.02, 7.0, GLOW_CEIL)
n = 72
for i in range(n):
    box(f'Slat{i}', -5.9 + i / (n - 1) * 11.8, 3.78, 0.5, 0.07, 0.13, 7.0, SLAT)

# ---------- interior pieces ----------
box('Sideboard', 1.5, 1.45, -2.5, 3.2, 0.6, 0.5, PLASTER_IN, 0.02)
box('Bench', 3.5, 1.35, 1.5, 2.2, 0.4, 0.7, PLASTER_IN, 0.04)
box('Rug', 3.5, 1.13, 1.5, 3.2, 0.02, 2.4, mat('Rug', (0.10, 0.11, 0.12), 1.0))
box('PendantLamp', 0.2, 3.1, 1.0, 0.5, 0.5, 0.5, GLOW_WIN, 0.2)

# ---------- upper storey + gable roof ----------
UH = 0.8                                  # knee wall height
zc = (Z0 + Z1) / 2                        # 0.5
half = (Z1 - Z0) / 2                      # 3.5
pitch = math.radians(30)
rise = half * math.tan(pitch)
# gable body as extruded pentagon along x
mesh = bpy.data.meshes.new('GableBody'); o = bpy.data.objects.new('GableBody', mesh); link(o)
bm = bmesh.new()
prof = [(Z0 - T / 2, TOP), (Z1 + T / 2, TOP), (Z1 + T / 2, TOP + UH), (zc, TOP + UH + rise - 0.05), (Z0 - T / 2, TOP + UH)]
vs = [bm.verts.new((-W - 0.05, -z, y)) for z, y in prof]
f = bm.faces.new(vs); res = bmesh.ops.extrude_face_region(bm, geom=[f])
bmesh.ops.translate(bm, vec=(2 * W + 0.1, 0, 0), verts=[v for v in res['geom'] if isinstance(v, bmesh.types.BMVert)])
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(mesh); bm.free(); mesh.materials.append(PLASTER)
# roof slabs
L = half / math.cos(pitch) + 0.45
ridge_y = TOP + UH + rise
for side, sgn in (('Front', 1), ('Rear', -1)):
    cy = ridge_y - (half / 2) * math.tan(pitch) + 0.12
    cz = zc + sgn * (half / 2 + 0.05)
    b = box(f'Roof{side}', 0, cy, cz, 2 * W + 1.0, 0.18, L, ROOF)
    b.rotation_euler[0] = sgn * pitch
box('RidgeCap', 0, ridge_y + 0.14, zc, 2 * W + 1.0, 0.12, 0.35, DARK)
box('Chimney', -3.0, ridge_y + 0.1, Z0 + 1.0, 0.7, 2.2, 0.7, DARK)
# glowing attic windows: gable ends + skylights on the front slope
for sx in (-1, 1):
    box(f'GableWindow{sx}', sx * (W + 0.07), TOP + 1.7, zc, 0.06, 1.3, 1.7, GLOW_WIN)
    box(f'GableWindowFrame{sx}', sx * (W + 0.06), TOP + 1.7, zc, 0.04, 1.5, 1.9, DARK)
sky_y = ridge_y - (half * 0.45) * math.tan(pitch) + 0.26
sky_z = zc + half * 0.45
for k, sx in enumerate((-3.0, 1.5, 4.2)):
    s = box(f'Skylight{k}', sx, sky_y, sky_z + 0.05, 1.5, 0.05, 1.7, GLOW_WIN)
    s.rotation_euler[0] = pitch
    fr = box(f'SkylightFrame{k}', sx, sky_y - 0.01, sky_z + 0.05, 1.7, 0.05, 1.9, DARK)
    fr.rotation_euler[0] = pitch

# ---------- export ----------
bpy.ops.object.select_all(action='DESELECT')
for o in col.objects: o.select_set(True)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_cameras=False, export_lights=False)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(OUT), '..', '..', 'assets-src', 'house.blend'))
print('EXPORTED', OUT, len(col.objects), 'objects')
