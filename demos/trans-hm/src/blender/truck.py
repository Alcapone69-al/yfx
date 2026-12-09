"""Trans HM Lda · camião (tractor 6x4 + semi-reboque de caixa) modelado em Blender 5.3 para o site.
Coordenadas escritas como no three.js (x = frente, y = cima, z = lado esquerdo) e convertidas para o Blender.
Saída: truck.blend, truck.glb (meshopt, oclusão ambiente em COLOR_0), relatório JSON.
Uso: blender -b -P truck.py -- --out /caminho/pasta [--no-bake]"""
import bpy, bmesh, math, sys, json, os
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = ARGS[ARGS.index('--out') + 1] if '--out' in ARGS else '/tmp/truck'
BAKE = '--no-bake' not in ARGS
os.makedirs(OUT, exist_ok=True)
C3 = Matrix.Rotation(math.radians(90), 4, 'X')  # three (x,y,z) -> blender (x,-z,y)
HALF = math.pi / 2

# ------------------------------------------------------------------ cena limpa
for ob in list(bpy.data.objects): bpy.data.objects.remove(ob, do_unlink=True)
for me in list(bpy.data.meshes): bpy.data.meshes.remove(me)
for m in list(bpy.data.materials): bpy.data.materials.remove(m)
scene = bpy.context.scene
COL = bpy.data.collections.new('TransHM'); scene.collection.children.link(COL)
WCOL = bpy.data.collections.new('Wheel'); scene.collection.children.link(WCOL)

# ------------------------------------------------------------------ materiais (nomes = chaves no three.js)
def material(name, color, metal=0.0, rough=0.5, emit=None, coat=0.0):
    m = bpy.data.materials.new(name)
    bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Metallic'].default_value = metal
    bsdf.inputs['Roughness'].default_value = rough
    if coat: bsdf.inputs['Coat Weight'].default_value = coat
    if emit:
        bsdf.inputs['Emission Color'].default_value = (*emit, 1)
        bsdf.inputs['Emission Strength'].default_value = 3.0
    return m
def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c)
M = {
    'paint': material('paint', srgb('F3F4F6'), 0, 0.3, coat=1),
    'blue': material('blue', srgb('0B65B2'), 0.15, 0.26, coat=1),
    'dark': material('dark', srgb('16191E'), 0.1, 0.34, coat=1),
    'trailer': material('trailer', srgb('EEF0F3'), 0, 0.4, coat=0.5),
    'glass': material('glass', srgb('04070B'), 0.2, 0.03, coat=1),
    'chrome': material('chrome', (0.9, 0.9, 0.9), 1, 0.06),
    'alu': material('alu', srgb('C6CBD2'), 1, 0.28),
    'plastic': material('plastic', srgb('17191D'), 0, 0.62),
    'chassis': material('chassis', srgb('1C1F25'), 0.4, 0.55),
    'rubber': material('rubber', srgb('0F1011'), 0, 0.86),
    'rimdark': material('rimdark', srgb('2A2E33'), 0.6, 0.45),
    'led': material('led', (0, 0, 0), 0, 0.3, emit=(0.9, 0.95, 1)),
    'red': material('red', (0.02, 0, 0), 0, 0.3, emit=(1, 0.02, 0.01)),
    'amber': material('amber', (0.02, 0.01, 0), 0, 0.3, emit=(1, 0.4, 0.02)),
}
for k in ['livery_side_L', 'livery_side_R', 'livery_rear', 'livery_door_L', 'livery_door_R', 'livery_strip', 'livery_badge', 'livery_plate']:
    M[k] = material(k, (0.92, 0.93, 0.95), 0, 0.4)

# ------------------------------------------------------------------ utilitários de geometria (bmesh, coordenadas three)
def T(x=0, y=0, z=0, rx=0, ry=0, rz=0, s=(1, 1, 1)):
    R = (Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rz, 4, 'Z'))
    S = Matrix.Diagonal((*s, 1))
    return Matrix.Translation((x, y, z)) @ R @ S

PARTS = []
def finish(name, bm, mat, bevel=0.0, segs=3, angle=30, weighted=True, col=COL, smooth=True):
    bm.normal_update()
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    me.transform(C3)
    ob = bpy.data.objects.new(name, me); col.objects.link(ob)
    me.materials.append(M[mat])
    if smooth: me.shade_smooth()
    if bevel > 0:
        b = ob.modifiers.new('Bevel', 'BEVEL')
        b.width = bevel; b.segments = segs; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(angle)
        b.use_clamp_overlap = True; b.harden_normals = True; b.miter_outer = 'MITER_ARC'
    if smooth and weighted:
        w = ob.modifiers.new('WNormal', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 50; w.mode = 'FACE_AREA'
    if smooth and not bevel:
        me.set_sharp_from_angle(angle=math.radians(angle))
    PARTS.append(ob)
    return ob

def box(name, mat, c, size, bevel=0.0, segs=3, rot=(0, 0, 0), cuts=(0, 0, 0), angle=30, col=COL):
    """caixa centrada em c com tamanho size (x,y,z); cuts subdivide para a oclusão ambiente."""
    bm = bmesh.new()
    sx, sy, sz = size
    nx, ny, nz = cuts[0] + 1, cuts[1] + 1, cuts[2] + 1
    # grelha em cada face (malha fechada, sem vértices duplicados)
    verts = {}
    def V(i, j, k):
        key = (i, j, k)
        if key not in verts:
            verts[key] = bm.verts.new(((i / nx - 0.5) * sx, (j / ny - 0.5) * sy, (k / nz - 0.5) * sz))
        return verts[key]
    for i in range(nx):
        for j in range(ny):
            bm.faces.new([V(i, j, 0), V(i, j + 1, 0), V(i + 1, j + 1, 0), V(i + 1, j, 0)])
            bm.faces.new([V(i, j, nz), V(i + 1, j, nz), V(i + 1, j + 1, nz), V(i, j + 1, nz)])
    for i in range(nx):
        for k in range(nz):
            bm.faces.new([V(i, 0, k), V(i + 1, 0, k), V(i + 1, 0, k + 1), V(i, 0, k + 1)])
            bm.faces.new([V(i, ny, k), V(i, ny, k + 1), V(i + 1, ny, k + 1), V(i + 1, ny, k)])
    for j in range(ny):
        for k in range(nz):
            bm.faces.new([V(0, j, k), V(0, j, k + 1), V(0, j + 1, k + 1), V(0, j + 1, k)])
            bm.faces.new([V(nx, j, k), V(nx, j + 1, k), V(nx, j + 1, k + 1), V(nx, j, k + 1)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.transform(bm, matrix=T(*c, *rot), verts=bm.verts)
    return finish(name, bm, mat, bevel, segs, angle, col=col)

def prism(name, mat, pts, z0, z1, bevel=0.0, segs=3, xform=None, angle=30, zcuts=0, col=COL, bulge=None):
    """perfil (x,y) extrudido em z, com cortes intermédios em z para dar densidade."""
    bm = bmesh.new()
    zs = [z0 + (z1 - z0) * i / (zcuts + 1) for i in range(zcuts + 2)]
    rings = [[bm.verts.new((x, y, z)) for x, y in pts] for z in zs]
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    n = len(pts)
    for a, b in zip(rings[:-1], rings[1:]):
        for i in range(n):
            bm.faces.new([a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bulge:  # frente convexa: empurra os vértices da frente para fora, mais ao centro
        x0, amt, half = bulge
        for v in bm.verts:
            if v.co.x > x0:
                fy = min(1, max(0, (2.66 - v.co.y) / 0.36))  # só abaixo do para-brisas
                v.co.x += amt * fy * (1 - (v.co.z / half) ** 2) * min(1, (v.co.x - x0) / 0.1)
    if xform is not None: bmesh.ops.transform(bm, matrix=xform, verts=bm.verts)
    return finish(name, bm, mat, bevel, segs, angle, col=col)

def cyl(name, mat, c, r, h, axis='y', segs=32, r2=None, bevel=0.0, bsegs=2, col=COL, rot=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r if r2 is None else r2, depth=h)
    # cone do bmesh está ao longo de z local
    R = {'z': Matrix.Identity(4), 'y': Matrix.Rotation(-HALF, 4, 'X'), 'x': Matrix.Rotation(HALF, 4, 'Y')}[axis]
    M_ = Matrix.Translation(c) @ (rot if rot is not None else Matrix.Identity(4)) @ R
    bmesh.ops.transform(bm, matrix=M_, verts=bm.verts)
    return finish(name, bm, mat, bevel, bsegs, 40, col=col)

def lathe(name, mat, prof, segs, xform, col=COL, closed=False, angle=35):
    """perfil (raio, altura) a rodar em volta do eixo y local."""
    bm = bmesh.new()
    rings = []
    for s in range(segs):
        a = 2 * math.pi * s / segs
        rings.append([bm.verts.new((r * math.cos(a), h, r * math.sin(a))) for r, h in prof])
    n = len(prof)
    for s in range(segs):
        A, B = rings[s], rings[(s + 1) % segs]
        for i in range(n - 1):
            bm.faces.new([A[i], A[i + 1], B[i + 1], B[i]])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.transform(bm, matrix=xform, verts=bm.verts)
    return finish(name, bm, mat, 0, col=col, angle=angle, weighted=False)

def tube(name, mat, pts, r, segs=12, col=COL):
    """tubo ao longo de uma polilinha (braços dos espelhos, tubagens)."""
    bm = bmesh.new()
    P = [Vector(p) for p in pts]
    rings = []
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        up = Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((1, 0, 0))
        u = d.cross(up).normalized(); v = d.cross(u).normalized()
        rings.append([bm.verts.new(p + (u * math.cos(2 * math.pi * k / segs) + v * math.sin(2 * math.pi * k / segs)) * r) for k in range(segs)])
    for A, B in zip(rings[:-1], rings[1:]):
        for k in range(segs):
            bm.faces.new([A[k], A[(k + 1) % segs], B[(k + 1) % segs], B[k]])
    bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finish(name, bm, mat, 0, col=col, weighted=False)

def decal(name, mat, c, w, h, facing, cuts=(1, 1), tilt=0.0):
    """plano com UV 0..1 (v=1 em cima) voltado para fora; facing: '+z','-z','+x','-x'."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    nu, nv = cuts
    grid = [[bm.verts.new(((i / nu - 0.5) * w, (j / nv - 0.5) * h, 0)) for j in range(nv + 1)] for i in range(nu + 1)]
    for i in range(nu):
        for j in range(nv):
            f = bm.faces.new([grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]])
            for l, (a, b) in zip(f.loops, [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]):
                l[uv].uv = (a / nu, b / nv)
    # plano local: x = u (direita de quem olha), y = cima, normal +z
    rot = {'+z': Matrix.Identity(4), '-z': Matrix.Rotation(math.pi, 4, 'Y'), '+x': Matrix.Rotation(HALF, 4, 'Y'), '-x': Matrix.Rotation(-HALF, 4, 'Y')}[facing]
    tiltM = Matrix.Rotation(tilt, 4, 'Z')  # inclinação em torno de z do mundo (para-brisas)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(c) @ tiltM @ rot, verts=bm.verts)
    return finish(name, bm, mat, 0, weighted=False)

def both(fn):
    for s in (1, -1): fn(s)

# =================================================================== TRACTOR (frente para +x)
# cabina: perfil lateral com para-brisas inclinado
cab = [(0.55, 1.20), (2.80, 1.20), (2.86, 1.52), (2.88, 2.62), (2.90, 2.72), (2.76, 3.80), (2.62, 3.95), (0.62, 3.95), (0.55, 3.88)]
prism('cab', 'paint', cab, -1.25, 1.25, bevel=0.1, segs=5, angle=20, zcuts=10, bulge=(2.7, 0.06, 1.25))
prism('roof', 'paint', [(2.58, 3.93), (2.36, 4.27), (2.08, 4.39), (0.66, 4.39), (0.56, 4.31), (0.56, 3.93)], -1.21, 1.21, bevel=0.12, segs=5, angle=20, zcuts=4)
# para-brisas (vidro + moldura) no plano inclinado
sill, top = Vector((2.90, 2.72, 0)), Vector((2.76, 3.80, 0))
dirw = (top - sill).normalized(); nrm = Vector((dirw.y, -dirw.x, 0))
tilt = math.atan2(-(top.x - sill.x), top.y - sill.y)  # positivo = topo para trás
mid = (sill + top) / 2
box('ws_frame', 'plastic', tuple(mid + nrm * 0.006), (0.03, 1.16, 2.32), bevel=0.03, rot=(0, 0, tilt))
box('windshield', 'glass', tuple(mid + nrm * 0.02), (0.02, 1.06, 2.2), bevel=0.04, segs=4, rot=(0, 0, tilt))
stripc = sill + dirw * (0.86 * (top - sill).length) + nrm * 0.032
decal('strip', 'livery_strip', tuple(stripc), 2.06, 0.17, '+x', cuts=(8, 1), tilt=tilt)
box('visor', 'dark', (2.86, 3.93, 0), (0.36, 0.08, 2.36), bevel=0.035, rot=(0, 0, -0.12))
for i in range(-2, 3): box(f'roof_light{i}', 'amber', (3.03, 3.95, i * 0.42), (0.03, 0.035, 0.1), bevel=0.01)
# frente: grelha, frisos, faróis, para-choques
box('grille', 'dark', (2.95, 2.07, 0), (0.06, 0.96, 1.62), bevel=0.04, segs=4)
for k in range(8): box(f'slat{k}', 'chrome' if k % 2 == 0 else 'dark', (2.985 if k % 2 == 0 else 2.975, 1.68 + k * 0.095, 0), (0.035, 0.03, 1.5), bevel=0.012)
box('grille_trim_top', 'chrome', (2.985, 2.53, 0), (0.035, 0.03, 1.64), bevel=0.012)
box('grille_trim_bot', 'chrome', (2.985, 1.6, 0), (0.035, 0.03, 1.64), bevel=0.012)
both(lambda s: box(f'grille_trim_side{s}', 'chrome', (2.985, 2.065, s * 0.815), (0.035, 0.96, 0.03), bevel=0.012))
box('accent', 'blue', (2.885, 2.665, 0), (0.035, 0.06, 2.32), bevel=0.02)
decal('badge', 'livery_badge', (3.006, 2.36, 0), 0.26, 0.26, '+x')
def headlight(s):
    z = s * 0.97
    box(f'hl_house{s}', 'dark', (2.905, 1.63, z), (0.13, 0.31, 0.53), bevel=0.06, segs=4)
    box(f'hl_refl{s}', 'chrome', (2.95, 1.63, z), (0.02, 0.23, 0.47), bevel=0.05, segs=3)
    box(f'hl_led{s}', 'led', (2.975, 1.69, s * 0.95), (0.03, 0.07, 0.36), bevel=0.02)
    box(f'hl_drl{s}', 'led', (2.975, 1.545, z), (0.03, 0.028, 0.44), bevel=0.012)
    box(f'hl_turn{s}', 'amber', (2.965, 1.66, s * 1.19), (0.03, 0.07, 0.08), bevel=0.015)
both(headlight)
# para-choques envolvente (vista de cima com cantos redondos)
bp = []
for a in [i / 6 * HALF for i in range(7)]:
    bp.append((2.80 + 0.17 * math.sin(a), -1.08 - 0.17 * math.cos(a)))
for a in [i / 6 * HALF for i in range(7)]:
    bp.append((2.80 + 0.17 * math.cos(a), 1.08 + 0.17 * math.sin(a)))
bp = [(2.53, 1.25)] + list(reversed([(x, -z) for x, z in bp[:7]])) if False else None
top_view = [(2.53, -1.25)] + [(2.80 + 0.17 * math.sin(a), -1.08 - 0.17 * math.cos(a)) for a in [i / 6 * HALF for i in range(7)]] \
    + [(2.80 + 0.17 * math.cos(a), 1.08 + 0.17 * math.sin(a)) for a in [i / 6 * HALF for i in range(7)]] + [(2.53, 1.25)]
# perfil em (x, z) extrudido em y: construído como prisma em xy e rodado
prism('bumper', 'dark', [(x, z) for x, z in top_view], 0.82, 1.42, bevel=0.035, segs=3, angle=25,
      xform=Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
box('airdam', 'plastic', (2.75, 0.79, 0), (0.32, 0.1, 2.3), bevel=0.03)
both(lambda s: cyl(f'fog{s}', 'led', (2.965, 1.0, s * 0.86), 0.055, 0.03, axis='x', segs=24))
both(lambda s: cyl(f'fogring{s}', 'chrome', (2.958, 1.0, s * 0.86), 0.072, 0.02, axis='x', segs=24))
decal('plate', 'livery_plate', (2.972, 1.23, 0), 0.52, 0.12, '+x')
# cantos aerodinâmicos da cabina
def deflector(s):
    a = Vector((2.88, 0, s * 1.13)); b = Vector((2.60, 0, s * 1.31)); d = b - a
    ang = math.atan2(-d.z, d.x)
    box(f'deflector{s}', 'dark', ((a.x + b.x) / 2, 2.62, (a.z + b.z) / 2), (d.length, 1.86, 0.05), bevel=0.02, rot=(0, ang, 0))
both(deflector)
# laterais: vidros, juntas, puxador, faixas, logótipo, degraus, espelhos, escapes
def sides(s):
    z = s * 1.252
    box(f'win{s}', 'glass', (2.12, 3.3, z), (1.14, 0.86, 0.03), bevel=0.06, segs=4)
    box(f'winq{s}', 'glass', (1.27, 3.38, z), (0.36, 0.62, 0.03), bevel=0.05, segs=4)
    box(f'seam_t{s}', 'plastic', (1.98, 2.86, s * 1.257), (1.5, 0.012, 0.012), bevel=0.004)
    box(f'seam_r{s}', 'plastic', (1.24, 2.06, s * 1.257), (0.012, 1.62, 0.012), bevel=0.004)
    box(f'seam_f{s}', 'plastic', (2.72, 2.06, s * 1.257), (0.012, 1.62, 0.012), bevel=0.004)
    box(f'handle{s}', 'chrome', (1.4, 2.72, s * 1.27), (0.16, 0.035, 0.03), bevel=0.012)
    box(f'stripe{s}', 'blue', (1.7, 1.705, s * 1.258), (2.24, 0.06, 0.02), bevel=0.008)
    box(f'skirt{s}', 'dark', (1.6, 1.45, s * 1.258), (2.2, 0.42, 0.02), bevel=0.008)
    decal(f'door{s}', 'livery_door_L' if s > 0 else 'livery_door_R', (1.98, 2.36, s * 1.262), 1.2, 0.544, '+z' if s > 0 else '-z', cuts=(4, 2))
    box(f'steppanel{s}', 'plastic', (1.0, 0.86, s * 1.18), (0.56, 0.72, 0.1), bevel=0.03)
    box(f'step1{s}', 'alu', (1.0, 1.02, s * 1.2), (0.5, 0.05, 0.22), bevel=0.015)
    box(f'step2{s}', 'alu', (1.0, 0.66, s * 1.22), (0.5, 0.05, 0.24), bevel=0.015)
    tube(f'mirror_arm{s}', 'chrome', [(2.66, 3.62, s * 1.2), (2.82, 3.66, s * 1.36), (2.86, 3.6, s * 1.55)], 0.022)
    tube(f'mirror_arm2{s}', 'chrome', [(2.66, 2.9, s * 1.2), (2.82, 2.94, s * 1.38), (2.86, 3.0, s * 1.55)], 0.018)
    box(f'mirror{s}', 'dark', (2.86, 3.3, s * 1.6), (0.15, 0.48, 0.12), bevel=0.05, segs=4)
    box(f'mirror_glass{s}', 'glass', (2.78, 3.3, s * 1.6), (0.01, 0.42, 0.1), bevel=0.01)
    box(f'mirror2{s}', 'dark', (2.88, 2.92, s * 1.58), (0.12, 0.2, 0.12), bevel=0.04)
    box(f'sidedefl{s}', 'dark', (0.33, 3.25, s * 1.2), (0.5, 1.55, 0.05), bevel=0.02)
    cyl(f'stack{s}', 'chrome', (0.38, 2.76, s * 1.02), 0.085, 2.72, segs=24, bevel=0.01)
    cyl(f'shield{s}', 'alu', (0.38, 3.35, s * 1.02), 0.105, 0.9, segs=24, bevel=0.01)
    cyl(f'stacktip{s}', 'chrome', (0.38, 4.16, s * 1.02), 0.085, 0.09, segs=24, r2=0.095)
    # guarda-lamas da frente (arco)
    pts = []
    for i in range(25):
        a = math.pi * i / 24
        pts.append((1.85 + 0.64 * math.cos(a), 0.53 + 0.64 * math.sin(a)))
    for i in range(24, -1, -1):
        a = math.pi * i / 24
        pts.append((1.85 + 0.6 * math.cos(a), 0.53 + 0.6 * math.sin(a)))
    prism(f'fender{s}', 'plastic', pts, s * 0.88, s * 1.255, bevel=0.012, segs=2, angle=40)
    # guarda-lamas traseiros (eixos motores)
    box(f'rguard{s}', 'plastic', (-2.62, 1.2, s * 0.96), (1.8, 0.05, 0.64), bevel=0.02)
    box(f'rguard_f{s}', 'plastic', (-1.74, 1.05, s * 0.96), (0.05, 0.3, 0.64), bevel=0.015, rot=(0, 0, 0.5))
    box(f'flap{s}', 'plastic', (-3.98, 0.74, s * 0.96), (0.03, 0.62, 0.6), bevel=0.015)
    box(f'rail{s}', 'chassis', (-0.6, 0.98, s * 0.46), (6.3, 0.28, 0.12), bevel=0.015, cuts=(12, 0, 0))
both(sides)
box('cabbase', 'chassis', (0.95, 1.05, 0), (1.2, 0.5, 2.3), bevel=0.04)
for x in [0.3, -1.2, -2.6, -3.7]: box(f'xmember{x}', 'chassis', (x, 0.98, 0), (0.12, 0.2, 0.92), bevel=0.012)
# depósito de gasóleo, baterias, depósitos de ar, quinta roda, eixos
cyl('tank', 'alu', (-0.4, 0.93, 0.88), 0.33, 1.3, axis='x', segs=40, bevel=0.04, bsegs=3)
for x in [-0.85, 0.05]: cyl(f'strap{x}', 'chrome', (x, 0.93, 0.88), 0.338, 0.05, axis='x', segs=40)
box('battery', 'plastic', (-0.4, 0.93, -0.86), (1.0, 0.55, 0.5), bevel=0.04)
both(lambda s: cyl(f'airtank{s}', 'chassis', (-1.0, 0.72, s * 0.62), 0.12, 0.8, axis='x', segs=20, bevel=0.02))
cyl('fifth', 'chassis', (-2.65, 1.29, 0), 0.56, 0.1, segs=40, bevel=0.02)
for x in [1.85, -1.95, -3.3]: cyl(f'axle{x}', 'chassis', (x, 0.53, 0), 0.075, 2.0, axis='z', segs=16)
for x in [-1.95, -3.3]: cyl(f'diff{x}', 'chassis', (x, 0.53, 0), 0.22, 0.3, axis='z', segs=24, bevel=0.05)

# =================================================================== SEMI-REBOQUE (caixa)
TX0, TL = -0.75, 13.2
TCX, TY = TX0 - TL / 2, 2.73
box('body', 'trailer', (TCX, TY, 0), (TL, 2.62, 2.56), bevel=0.07, segs=3, cuts=(44, 8, 8))
for y in (1.45, 4.01): box(f'trail_rail{y}', 'alu', (TCX, y, 0), (TL + 0.02, 0.07, 2.6), bevel=0.02, cuts=(30, 0, 0))
for x in (TX0 - 0.02, TX0 - TL + 0.02):
    both(lambda s, x=x: box(f'post{x}{s}', 'alu', (x, TY, s * 1.28), (0.07, 2.62, 0.07), bevel=0.02))
decal('side_L', 'livery_side_L', (TCX, TY, 1.2815), 12.8, 2.42, '+z', cuts=(48, 10))
decal('side_R', 'livery_side_R', (TCX, TY, -1.2815), 12.8, 2.42, '-z', cuts=(48, 10))
decal('rear', 'livery_rear', (TX0 - TL - 0.0015, TY, 0), 2.48, 2.5, '-x', cuts=(10, 10))
# moldura traseira, fechos, dobradiças
box('rframe_top', 'alu', (TX0 - TL - 0.01, 3.99, 0), (0.06, 0.1, 2.58), bevel=0.015)
box('rframe_bot', 'alu', (TX0 - TL - 0.01, 1.48, 0), (0.08, 0.12, 2.58), bevel=0.015)
for z in (-0.95, -0.35, 0.35, 0.95):
    cyl(f'lockbar{z}', 'chrome', (TX0 - TL - 0.045, TY, z), 0.022, 2.42, segs=12)
    for y in (1.62, 3.84): box(f'lockcam{z}{y}', 'chrome', (TX0 - TL - 0.03, y, z), (0.05, 0.08, 0.07), bevel=0.01)
    box(f'lockhandle{z}', 'chrome', (TX0 - TL - 0.075, 2.3, z + 0.06), (0.03, 0.03, 0.18), bevel=0.008)
both(lambda s: [box(f'hinge{s}{y}', 'chrome', (TX0 - TL - 0.03, y, s * 1.22), (0.05, 0.12, 0.08), bevel=0.01) for y in (1.75, 2.73, 3.7)])
# chassis e equipamento por baixo
def under(s):
    box(f'trail_chassis{s}', 'chassis', (TCX - 0.2, 1.2, s * 0.5), (12.6, 0.3, 0.12), bevel=0.015, cuts=(24, 0, 0))
    for y in (0.86, 1.12): box(f'guard{s}{y}', 'alu', (-7.0, y, s * 1.2), (4.5, 0.09, 0.04), bevel=0.012)
    for x in (-4.9, -7.0, -9.1): box(f'guardpost{s}{x}', 'chassis', (x, 1.0, s * 1.19), (0.06, 0.4, 0.05), bevel=0.01)
    box(f'leg{s}', 'chassis', (-4.55, 0.78, s * 0.86), (0.13, 0.98, 0.13), bevel=0.02)
    box(f'foot{s}', 'chassis', (-4.55, 0.27, s * 0.86), (0.3, 0.05, 0.3), bevel=0.01)
    box(f'tguard{s}', 'plastic', (-11.3, 1.22, s * 0.97), (4.0, 0.05, 0.64), bevel=0.02)
    box(f'tflap{s}', 'plastic', (-13.25, 0.74, s * 0.97), (0.03, 0.6, 0.58), bevel=0.015)
    for x in (-2.4, -5.2, -8.0, -10.8): box(f'marker{s}{x}', 'amber', (x, 1.55, s * 1.3), (0.09, 0.05, 0.02), bevel=0.008)
    box(f'tail{s}', 'red', (-13.99, 1.26, s * 0.95), (0.03, 0.12, 0.34), bevel=0.015)
    box(f'tailamber{s}', 'amber', (-13.99, 1.26, s * 0.66), (0.03, 0.12, 0.12), bevel=0.015)
    box(f'topmarker{s}', 'red', (-13.99, 3.96, s * 1.15), (0.03, 0.05, 0.1), bevel=0.01)
    box(f'frontmarker{s}', 'amber', (TX0 + 0.015, 3.96, s * 1.15), (0.03, 0.05, 0.1), bevel=0.01)
    box(f'bumperpost{s}', 'chassis', (-13.82, 0.92, s * 0.8), (0.06, 0.56, 0.08), bevel=0.015)
    for x in (-10.0, -11.3, -12.6):
        box(f'hanger{s}{x}', 'chassis', (x, 0.92, s * 0.5), (0.16, 0.42, 0.1), bevel=0.02)
        cyl(f'airbag{s}{x}', 'rubber', (x - 0.45, 0.92, s * 0.5), 0.13, 0.26, segs=20, bevel=0.04)
both(under)
box('lightbar', 'chassis', (-13.91, 1.26, 0), (0.1, 0.24, 2.5), bevel=0.02)
box('underride', 'alu', (-13.86, 0.62, 0), (0.14, 0.16, 2.4), bevel=0.02)
box('toolbox', 'plastic', (-8.6, 1.08, -0.62), (0.95, 0.45, 0.5), bevel=0.04)
for x in (-10.0, -11.3, -12.6): cyl(f'taxle{x}', 'chassis', (x, 0.53, 0), 0.07, 2.0, axis='z', segs=16)

# =================================================================== RODA (na origem, eixo z; o site instancia 22 vezes)
R = 0.53
tire_prof = [(0.30, -0.150), (0.40, -0.156), (0.46, -0.157), (0.495, -0.152), (0.515, -0.14), (0.526, -0.118), (0.531, -0.085),
             (0.532, -0.04), (0.532, 0.04), (0.531, 0.085), (0.526, 0.118), (0.515, 0.14), (0.495, 0.152), (0.46, 0.157), (0.40, 0.156), (0.30, 0.150)]
ZAX = Matrix.Rotation(HALF, 4, 'X')  # eixo y local -> z three
lathe('W_tire', 'rubber', tire_prof, 72, ZAX, col=WCOL, angle=50)
# blocos do piso
for row, zc in enumerate((-0.062, 0.062)):
    for i in range(54):
        a = 2 * math.pi * (i + (0.5 if row else 0)) / 54
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.transform(bm, matrix=Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0.536, 0, zc)) @ Matrix.Diagonal((0.016, 0.034, 0.085, 1)) @ Matrix.Rotation(0.35 * (1 if row else -1), 4, 'X'), verts=bm.verts)
        finish(f'W_tread{row}_{i}', bm, 'rubber', 0, col=WCOL, weighted=False)
rim_prof = [(0.0, 0.112), (0.07, 0.112), (0.105, 0.108), (0.14, 0.098), (0.175, 0.085), (0.215, 0.08), (0.25, 0.082), (0.272, 0.11),
            (0.288, 0.14), (0.304, 0.146), (0.309, 0.132), (0.302, 0.12), (0.3, -0.12), (0.309, -0.132), (0.304, -0.146), (0.29, -0.14)]
lathe('W_rim', 'alu', rim_prof, 64, ZAX, col=WCOL, angle=30)
cyl('W_hub', 'chrome', (0, 0, 0.13), 0.1, 0.07, axis='z', segs=32, bevel=0.012, col=WCOL)
cyl('W_cap', 'chrome', (0, 0, 0.175), 0.065, 0.05, axis='z', segs=28, bevel=0.015, col=WCOL)
for i in range(10):
    a = 2 * math.pi * i / 10
    cyl(f'W_nut{i}', 'chrome', (math.cos(a) * 0.15, math.sin(a) * 0.15, 0.118), 0.018, 0.045, axis='z', segs=6, bevel=0.003, col=WCOL)
    a2 = a + math.pi / 10
    cyl(f'W_hole{i}', 'rimdark', (math.cos(a2) * 0.235, math.sin(a2) * 0.235, 0.0835), 0.032, 0.004, axis='z', segs=20, col=WCOL,
        rot=Matrix.Diagonal((1.0, 1.45, 1, 1)))

# ------------------------------------------------------------------ aplicar modificadores (necessário para a oclusão por vértice)
dg = bpy.context.evaluated_depsgraph_get()
for ob in PARTS:
    if not ob.modifiers: continue
    with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob], selected_editable_objects=[ob]):
        for name in [m.name for m in ob.modifiers]:
            bpy.ops.object.modifier_apply(modifier=name)

# juntar as peças por material (menos nós e chamadas de desenho)
def join_by_material(objs, prefix):
    groups = {}
    for ob in objs: groups.setdefault(ob.data.materials[0].name, []).append(ob)
    out = []
    for mname, obs in groups.items():
        if len(obs) > 1:
            with bpy.context.temp_override(active_object=obs[0], object=obs[0], selected_objects=obs, selected_editable_objects=obs):
                r = bpy.ops.object.join()
            assert r == {'FINISHED'}, r
        obs[0].name = f'{prefix}{mname}'; obs[0].data.name = obs[0].name
        out.append(obs[0])
    return out
truck = join_by_material([o for o in COL.objects], 'T_')
wheel = join_by_material([o for o in WCOL.objects], 'W_')

# ------------------------------------------------------------------ oclusão ambiente pré-calculada (Cycles → cor por vértice)
report = {}
if BAKE:
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 96
    if scene.world is None: scene.world = bpy.data.worlds.new('W')
    scene.world.light_settings.distance = 1.4
    scene.render.bake.target = 'VERTEX_COLORS'
    def bake(objs, ground):
        tmp = []
        if ground:
            bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=30)
            me = bpy.data.meshes.new('ground'); bm.to_mesh(me); bm.free()
            g = bpy.data.objects.new('ground', me); scene.collection.objects.link(g); tmp.append(g)
        for ob in objs:
            me = ob.data
            for a in list(me.color_attributes): me.color_attributes.remove(a)
            ca = me.color_attributes.new('AO', 'BYTE_COLOR', 'CORNER')
            me.color_attributes.active_color = ca
        with bpy.context.temp_override(active_object=objs[0], object=objs[0], selected_objects=objs, selected_editable_objects=objs):
            r = bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        for g in tmp: bpy.data.objects.remove(g, do_unlink=True)
        return r
    # o camião assenta no chão (y=0 three = z=0 blender)
    report['bake_truck'] = str(bake(truck, True))
    report['bake_wheel'] = str(bake(wheel, False))

# ------------------------------------------------------------------ guardar e exportar
for ob in bpy.data.objects: ob.select_set(ob in truck or ob in wheel)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'truck.blend'))
glb = os.path.join(OUT, 'truck.glb')
r = bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                              export_normals=True, export_texcoords=True, export_materials='EXPORT',
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False,
                              export_meshopt_compression_enable=True)
tris = 0
for ob in truck + wheel:
    ob.data.calc_loop_triangles(); tris += len(ob.data.loop_triangles)
report.update(export=str(r), glb_kb=round(os.path.getsize(glb) / 1024, 1), tris=tris,
              objects=[o.name for o in truck + wheel],
              wheel_tris=sum(len(o.data.loop_triangles) for o in wheel))
print('@@JSON@@' + json.dumps(report))
