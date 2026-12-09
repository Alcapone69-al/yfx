"""Trans CCM · cavalo mecânico de capô longo (tipo Freightliner Columbia) modelado em Blender 5.3 por script.
Eixos como no site (three.js): X = frente, Z (Blender) = cima; o glTF converte para Y-up.
Peças separadas por material (M_*); as rodas ficam no three.js (instanciadas).
Uso: blender -b -P model_truck.py -- --save truck.blend"""
import bpy, bmesh, math, sys, argparse
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser(); ap.add_argument('--save', default='truck.blend'); args = ap.parse_args(argv)

# ---------------------------------------------------------------- cena limpa
for ob in list(bpy.data.objects): bpy.data.objects.remove(ob, do_unlink=True)
for me in list(bpy.data.meshes): bpy.data.meshes.remove(me)
col = bpy.data.collections.get('Truck') or bpy.data.collections.new('Truck')
if col.name not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(col)
cut = bpy.data.collections.get('Cutters') or bpy.data.collections.new('Cutters')
if cut.name not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(cut)

# ---------------------------------------------------------------- materiais (o site troca-os pelos seus PBR, pelo nome)
def mat(name, rgb, metal=0.0, rough=0.5, emit=None):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 3
    return m
M = {
    'paint': mat('M_Paint', (0.85, 0.86, 0.88), 0, 0.25), 'chrome': mat('M_Chrome', (0.95, 0.95, 0.95), 1, 0.06),
    'alu': mat('M_Alu', (0.8, 0.82, 0.85), 1, 0.25), 'plate': mat('M_Plate', (0.65, 0.67, 0.7), 1, 0.4),
    'glass': mat('M_Glass', (0.02, 0.025, 0.03), 0.2, 0.03), 'plastic': mat('M_Plastic', (0.03, 0.03, 0.035), 0, 0.6),
    'chassis': mat('M_Chassis', (0.04, 0.045, 0.05), 0.4, 0.55), 'led': mat('M_Led', (0.9, 0.92, 1), 0, 0.2, (0.95, 0.97, 1)),
    'amber': mat('M_Amber', (1, 0.5, 0.05), 0, 0.3, (1, 0.55, 0.08)), 'red': mat('M_Red', (0.8, 0.03, 0.02), 0, 0.3, (1, 0.08, 0.05)),
}

def mk(name, verts, faces, m, smooth=True, link=col):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate(); me.update()
    ob = bpy.data.objects.new(name, me); link.objects.link(ob)
    ob.data.materials.append(M[m] if isinstance(m, str) else m)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if smooth: me.shade_smooth()
    return ob

def bevel(ob, w=0.02, seg=3, angle=30, weighted=True):
    md = ob.modifiers.new('Bevel', 'BEVEL'); md.width = w; md.segments = seg; md.limit_method = 'ANGLE'
    md.angle_limit = math.radians(angle); md.use_clamp_overlap = True; md.harden_normals = True; md.miter_outer = 'MITER_ARC'
    if weighted:
        wn = ob.modifiers.new('WN', 'WEIGHTED_NORMAL'); wn.keep_sharp = True; wn.weight = 50
    return ob

# ---------------------------------------------------------------- ferramentas: perfis, extrusão, loft e varrimento
def bez(p0, p1, p2, p3, n):
    return [((1-t)**3*p0[0] + 3*(1-t)**2*t*p1[0] + 3*(1-t)*t*t*p2[0] + t**3*p3[0], (1-t)**3*p0[1] + 3*(1-t)**2*t*p1[1] + 3*(1-t)*t*t*p2[1] + t**3*p3[1]) for t in (i/n for i in range(1, n+1))]
def quad(p0, p1, p2, n):
    return [((1-t)**2*p0[0] + 2*(1-t)*t*p1[0] + t*t*p2[0], (1-t)**2*p0[1] + 2*(1-t)*t*p1[1] + t*t*p2[1]) for t in (i/n for i in range(1, n+1))]

def extrude_profile(name, pts, width, m, y0=None):
    """Perfil (x, z) fechado → sólido com espessura `width` em Y, centrado."""
    hw = width / 2
    n = len(pts)
    verts = [(x, -hw, z) for x, z in pts] + [(x, hw, z) for x, z in pts]
    faces = [list(range(n))[::-1], list(range(n, 2*n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, j, n + j, n + i])
    return mk(name, verts, faces, m, smooth=False)

def catmull(pts, per=10):
    out = []
    P = [pts[0]] + pts + [pts[-1]]
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = map(Vector, (P[i-1], P[i], P[i+1], P[i+2]))
        for k in range(per):
            t = k / per
            out.append(0.5 * ((2*p1) + (-p0 + p2)*t + (2*p0 - 5*p1 + 4*p2 - p3)*t*t + (-p0 + 3*p1 - 3*p2 + p3)*t**3))
    out.append(Vector(pts[-1]))
    return out

def resample(poly, n):
    d = [0.0]
    for a, b in zip(poly, poly[1:]): d.append(d[-1] + (b - a).length)
    L = d[-1]; out = []; j = 0
    for i in range(n):
        s = L * i / (n - 1)
        while j < len(d) - 2 and d[j+1] < s: j += 1
        t = (s - d[j]) / max(1e-9, d[j+1] - d[j])
        out.append(poly[j].lerp(poly[j+1], t))
    return out

def loft(name, sections, m, cap_end=False):
    """sections: lista de (x, [(y,z)…]) com o mesmo nº de pontos → superfície em grelha."""
    n = len(sections[0][1])
    verts, faces = [], []
    for x, sec in sections:
        verts += [(x, y, z) for y, z in sec]
    for i in range(len(sections) - 1):
        a, b = i * n, (i + 1) * n
        for k in range(n - 1):
            faces.append([a + k, a + k + 1, b + k + 1, b + k])
    if cap_end:
        base = (len(sections) - 1) * n
        c = len(verts); x = sections[-1][0]
        cy = sum(y for y, z in sections[-1][1]) / n; cz = sum(z for y, z in sections[-1][1]) / n
        verts.append((x + 0.004, cy, cz))
        for k in range(n - 1): faces.append([base + k, c, base + k + 1])
    return mk(name, verts, faces, m)

def sweep(name, path, section, m, closed_path=False, up=Vector((0, 0, 1)), caps=True):
    """Varre uma secção 2D (s, h) ao longo de um caminho 3D."""
    path = [Vector(p) for p in path]
    n, ns = len(path), len(section)
    verts, faces = [], []
    for i, p in enumerate(path):
        if closed_path: tng = (path[(i+1) % n] - path[(i-1) % n]).normalized()
        else: tng = (path[min(n-1, i+1)] - path[max(0, i-1)]).normalized()
        upv = up if abs(tng.dot(up)) < 0.95 else Vector((1, 0, 0))
        side = tng.cross(upv).normalized(); nup = side.cross(tng).normalized()
        verts += [p + side * s + nup * h for s, h in section]
    rng = n if closed_path else n - 1
    for i in range(rng):
        a, b = i * ns, ((i + 1) % n) * ns
        for k in range(ns):
            kk = (k + 1) % ns
            faces.append([a + k, a + kk, b + kk, b + k])
    if caps and not closed_path:
        faces.append(list(range(ns))[::-1]); faces.append([(n-1)*ns + k for k in range(ns)])
    return mk(name, verts, faces, m)

def circle(r, n=16, sx=1, sy=1):
    return [(math.cos(2*math.pi*i/n) * r * sx, math.sin(2*math.pi*i/n) * r * sy) for i in range(n)]
def rrect(w, h, r, n=4):
    pts = []
    for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n); pts.append((cx + r*math.cos(a), cy + r*math.sin(a)))
    return pts

def box(name, size, loc, m, bw=0.02, rot=(0, 0, 0), seg=3):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x*size[0], v.co.y*size[1], v.co.z*size[2]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); col.objects.link(ob); me.materials.append(M[m])
    ob.location = loc; ob.rotation_euler = rot
    if bw: bevel(ob, bw, seg, weighted=False)
    me.shade_smooth()
    return ob

def cylinder(name, r, depth, loc, m, axis='X', seg=32, bw=0.0, rot=None):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=depth)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); col.objects.link(ob); me.materials.append(M[m])
    ob.location = loc
    ob.rotation_euler = rot or {'X': (0, math.pi/2, 0), 'Y': (math.pi/2, 0, 0), 'Z': (0, 0, 0)}[axis]
    if bw: bevel(ob, bw, 3, 40, weighted=False)
    me.shade_smooth()
    return ob

def mirror_y(ob):
    md = ob.modifiers.new('MirrorY', 'MIRROR'); md.use_axis = (False, True, False); md.use_mirror_merge = False
    return ob

# ================================================================= 1. cabina + cama (mesmo perfil dos grafismos do site)
cab = [(2.26, 1.0), (2.26, 2.27), (1.74, 3.25)] + quad((1.74, 3.25), (1.64, 3.37), (1.4, 3.38), 5) + [(0.78, 3.4)] \
    + bez((0.78, 3.4), (0.25, 3.42), (-0.05, 3.98), (-0.62, 4.06), 14) + [(-1.04, 4.08)] + quad((-1.04, 4.08), (-1.14, 4.08), (-1.14, 3.96), 4) + [(-1.14, 1.0)]
o = extrude_profile('Cab', cab, 2.36, 'paint')
bevel(o, 0.075, 5, 25)

# para-brisas dividido (vidro inclinado ligeiramente fora da chapa) e moldura
wsa = math.atan2(0.52, 0.98)
for s in (1, -1):
    g = box(f'Windshield{"L" if s > 0 else "R"}', (0.03, 1.02, 1.0), (2.012, s * 0.54, 2.765), 'glass', 0.012, (0, -wsa, 0))
box('WindshieldBar', (0.04, 0.06, 1.06), (2.016, 0, 2.765), 'plastic', 0.01, (0, -wsa, 0))
# vidros laterais da porta
door_win = [(1.3, 2.42), (2.1, 2.42), (1.72, 3.14), (1.3, 3.14)]
for s in (1, -1):
    w = extrude_profile('DoorGlass', door_win, 0.02, 'glass'); w.location.y = s * 1.186
# pala de sol curva sobre o para-brisas
vis = [(1.66 + 0.44 * t, 1.18 * (2 * t - 1)) for t in (i / 30 for i in range(31))]
visor_path = [(1.98 - 0.06 * (y / 1.18) ** 2, y, 3.37) for y in [-1.18 + 2.36 * i / 40 for i in range(41)]]
sweep('Visor', visor_path, [(-0.02, 0.06), (-0.26, 0.02), (-0.27, -0.0), (0.0, -0.045), (0.02, -0.02)], 'paint')
for i in range(-2, 3): box(f'RoofLight{i}', (0.05, 0.11, 0.05), (1.96, i * 0.42, 3.325), 'amber', 0.012)
# defletores laterais (cab extenders) e caixa de arrumação
for s in (1, -1):
    box('Extender', (0.34, 0.04, 2.75), (-1.27, s * 1.15, 2.62), 'paint', 0.015, (0, 0, s * 0.12))
# puxadores e degraus
for s in (1, -1):
    box('Handle', (0.22, 0.035, 0.04), (1.42, s * 1.19, 2.3), 'chrome', 0.012)
    box('GrabBar', (0.03, 0.03, 0.9), (1.18, s * 1.19, 1.85), 'chrome', 0.012)

# ================================================================= 2. capô com guarda-lamas (loft de secções transversais)
def smoothstep(a, b, x):
    u = min(1, max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u)
X0, X1 = 2.16, 4.56
def hood_section(x, inset=0.0):
    u = (x - X0) / (X1 - X0)
    hw = 0.7 - 0.1 * u                                    # meia largura da parte central
    zh = 2.31 - 0.24 * u ** 1.5 - 0.1 * smoothstep(0.9, 1.0, u)   # topo do capô
    W = 1.19 - 0.06 * smoothstep(0.75, 1.0, u)            # largura dos guarda-lamas
    zf = 2.07 - 0.36 * smoothstep(0.05, 0.85, u) - 0.3 * smoothstep(0.82, 1.0, u)  # topo dos guarda-lamas
    zc = min(zf + 0.02, zh - 0.2)
    zb = 0.86
    half = [(0.0, zh + 0.045), (hw * 0.55, zh + 0.03), (hw, zh - 0.015), (hw + 0.035, zh - 0.11), (hw + 0.075, zc),
            (hw + 0.2, zf), (W - 0.22, zf - 0.025), (W - 0.04, zf - 0.17), (W, zf - 0.36), (W, zb)]
    if inset:
        cz = (zh + zb) / 2
        half = [(y * (1 - inset / W), cz + (z - cz) * (1 - inset / (zh - cz))) for y, z in half]
    poly = catmull(half, 8)
    poly = resample(poly, 44)
    left = [Vector((-p.x, p.y)) for p in reversed(poly[1:])]
    return [(p.x, p.y) for p in left + poly]

xs = [X0 + (X1 - X0) * (i / 46) ** 0.9 for i in range(47)]
secs = [(x, hood_section(x)) for x in xs]
secs += [(X1 + 0.02, hood_section(X1, 0.03)), (X1 + 0.035, hood_section(X1, 0.07)), (X1 + 0.042, hood_section(X1, 0.13))]
hood = loft('Hood', secs, 'paint', cap_end=True)
sol = hood.modifiers.new('Solid', 'SOLIDIFY'); sol.thickness = 0.03; sol.offset = -1
# arcos das rodas (boolean com cilindro)
cutter = cylinder('ArchCutter', 0.73, 3.2, (3.55, 0, 0.53), 'plastic', axis='Y', seg=64)
for c in cutter.users_collection: c.objects.unlink(cutter)
cut.objects.link(cutter); cutter.hide_render = True; cutter.display_type = 'WIRE'
bo = hood.modifiers.new('Arch', 'BOOLEAN'); bo.operation = 'DIFFERENCE'; bo.object = cutter; bo.solver = 'EXACT'
# forro dos arcos
liner = []
for s in (1, -1):
    arc = [(3.55 + 0.71 * math.cos(a), s * 0.95, 0.53 + 0.71 * math.sin(a)) for a in [math.radians(170 - 160 * i / 40) for i in range(41)]]
    sweep('ArchLiner', arc, [(0.0, -0.26), (0.0, 0.26), (-0.015, 0.26), (-0.015, -0.26)], 'plastic', up=Vector((0, 1, 0)))

# ================================================================= 3. grelha cromada (trapézio arredondado), barras e emblema
gp = []
top_w, bot_w, z0, z1, r = 1.02, 1.14, 0.98, 1.95, 0.1
corners = [((bot_w / 2 - r), z0 + r, 270), ((top_w / 2 - r), z1 - r, 0), (-(top_w / 2 - r), z1 - r, 90), (-(bot_w / 2 - r), z0 + r, 180)]
for cy, cz, a0 in corners:
    for k in range(9):
        a = math.radians(a0 + 90 * k / 8); gp.append((4.652, cy + r * math.cos(a), cz + r * math.sin(a)))
sweep('GrilleFrame', gp, rrect(0.085, 0.06, 0.025, 3), 'chrome', closed_path=True, up=Vector((1, 0, 0)))
box('GrilleMesh', (0.03, 1.04, 0.92), (4.628, 0, 1.465), 'plastic', 0.0)
for i in range(9):
    z = 1.05 + i * 0.1
    wz = bot_w + (top_w - bot_w) * (z - z0) / (z1 - z0) - 0.1
    box(f'GrilleBar{i}', (0.035, wz, 0.032), (4.643, 0, z), 'chrome', 0.01)
box('GrilleCenter', (0.035, 0.045, 0.9), (4.646, 0, 1.465), 'chrome', 0.012)
box('Emblem', (0.03, 0.36, 0.06), (4.645, 0, 2.0), 'chrome', 0.009)

# ================================================================= 4. para-choques prateado que dobra nas pontas
bp = []
for i in range(41):
    y = -1.26 + 2.52 * i / 40
    k = smoothstep(0.88, 1.26, abs(y))
    bp.append((4.72 - 0.34 * k * k, y, 0.7))
sweep('Bumper', bp, rrect(0.4, 0.4, 0.09, 4), 'alu', up=Vector((0, 0, 1)))
box('AirDam', (0.3, 2.2, 0.12), (4.6, 0, 0.44), 'plastic', 0.03)
for s in (1, -1):
    cylinder('FogLamp', 0.065, 0.05, (4.93, s * 0.82, 0.7), 'led', axis='X', seg=24)
    box('Step', (0.1, 0.32, 0.06), (4.92, s * 0.5, 0.86), 'plate', 0.01)

# ================================================================= 5. faróis recuados nos cantos dos guarda-lamas
for s in (1, -1):
    rot = (0, math.radians(30), s * math.radians(-16))
    box('HeadlightBezel', (0.5, 0.4, 0.2), (4.38, s * 0.86, 1.6), 'chrome', 0.07, rot, seg=4)
    from mathutils import Euler
    off = Euler(rot).to_matrix() @ Vector((0.03, 0, 0))
    box('HeadlightGlass', (0.46, 0.33, 0.235), (4.38 + off.x, s * 0.86 + off.y, 1.6 + off.z), 'glass', 0.05, rot, seg=4)
    box('HeadlightLED', (0.04, 0.26, 0.05), (4.6, s * 0.84, 1.5), 'led', 0.015, (0, math.radians(30), s * math.radians(-16)))
    box('Indicator', (0.12, 0.08, 0.06), (4.28, s * 1.1, 1.52), 'amber', 0.02, (0, math.radians(30), s * math.radians(-60)))

# ================================================================= 6. espelhos (tubos cromados e cabeças pretas) — porta e capô
for s in (1, -1):
    for z in (2.6, 3.28):
        arm = [(2.08, s * 1.18, z), (2.08, s * 1.45, z + 0.02), (2.06, s * 1.6, z + (0.05 if z < 3 else -0.05))]
        sweep('MirrorArm', catmull(arm, 6), circle(0.017, 10), 'chrome')
    box('MirrorHead', (0.12, 0.24, 0.74), (2.05, s * 1.66, 2.94), 'plastic', 0.05)
    box('MirrorGlass', (0.02, 0.19, 0.66), (2.115, s * 1.66, 2.94), 'glass', 0.008)
    harm = [(4.02, s * 0.98, 2.13), (4.05, s * 1.12, 2.32), (4.06, s * 1.19, 2.42)]
    sweep('HoodMirrorArm', catmull(harm, 6), circle(0.013, 8), 'chrome')
    m = cylinder('HoodMirror', 0.085, 0.05, (4.07, s * 1.21, 2.47), 'plastic', axis='X', seg=24, bw=0.02)

# ================================================================= 7. depósitos de alumínio com cintas, degraus em chapa estriada
for s in (1, -1):
    t = cylinder('FuelTank', 0.35, 1.7, (0.62, s * 1.02, 0.76), 'alu', axis='X', seg=48, bw=0.06)
    for x in (0.02, 1.22):
        ring = [(x, s * 1.02 + 0.37 * math.cos(a), 0.76 + 0.37 * math.sin(a)) for a in [2 * math.pi * i / 48 for i in range(48)]]
        sweep('TankStrap', ring, rrect(0.012, 0.06, 0.004, 1), 'chassis', closed_path=True, up=Vector((1, 0, 0)))
    box('StepTop', (1.5, 0.38, 0.035), (0.62, s * 1.05, 1.14), 'plate', 0.008)
    box('StepLow', (1.5, 0.3, 0.035), (0.62, s * 1.15, 0.5), 'plate', 0.008)
    box('StepBracket', (0.04, 0.2, 0.7), (-0.15, s * 1.15, 0.82), 'chassis', 0.008)

# ================================================================= 8. chassis, quinta roda, guarda-lamas traseiros, palas
for s in (1, -1):
    box('Rail', (8.3, 0.12, 0.3), (0.2, s * 0.46, 0.98), 'chassis', 0.015)
    q = [(-2.62 + 0.62 * math.cos(a), s * 0.93, 0.58 + 0.62 * math.sin(a)) for a in [math.radians(175 - 170 * i / 36) for i in range(37)]]
    sweep('QuarterFender', q, [(0.0, -0.33), (0.0, 0.33), (-0.02, 0.33), (-0.02, -0.33)], 'plastic', up=Vector((0, 1, 0)))
    box('MudFlap', (0.03, 0.6, 0.62), (-3.82, s * 0.93, 0.66), 'plastic', 0.01)
    box('FlapHanger', (0.05, 0.22, 0.05), (-3.82, s * 0.56, 0.95), 'chassis', 0.01)
    for fx in (-2.45, -2.79): box('FenderBracket', (0.07, 0.16, 0.08), (fx, s * 0.56, 1.14), 'chassis', 0.01)
    box('TailLight', (0.04, 0.3, 0.12), (-4.035, s * 0.75, 1.0), 'red', 0.015)
    box('CabSkirt', (3.4, 0.05, 0.2), (0.62, s * 1.16, 1.03), 'paint', 0.02)
cylinder('FifthWheel', 0.58, 0.1, (-2.62, 0, 1.29), 'chassis', axis='Z', seg=48, bw=0.02)
box('FifthWheelSlot', (0.6, 0.14, 0.03), (-2.95, 0, 1.34), 'plastic', 0.005)
box('CabBase', (1.4, 2.2, 0.46), (1.1, 0, 0.86), 'chassis', 0.03)
box('Battery', (1.0, 0.5, 0.5), (-0.6, 0, 0.78), 'plastic', 0.03)
box('RearCross', (0.14, 1.9, 0.24), (-3.95, 0, 0.98), 'chassis', 0.02)
for s in (1, -1):
    cylinder('AirTank', 0.17, 1.2, (-1.4, s * 0.63, 0.75), 'alu', axis='X', seg=24, bw=0.03)

# ---------------------------------------------------------------- aplicar o boolean do capô e apagar o cortador
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
newme = bpy.data.meshes.new_from_object(hood.evaluated_get(dg))
old = hood.data; hood.modifiers.clear(); hood.data = newme; bpy.data.meshes.remove(old)
newme.shade_smooth()
bpy.data.objects.remove(cutter, do_unlink=True)
bevel(hood, 0.0, 1, 30)  # só normais ponderadas
hood.modifiers.remove(hood.modifiers['Bevel'])
# ---------------------------------------------------------------- QA prep: aplicar escala, guardar
bpy.context.view_layer.update()
tris = 0
dg = bpy.context.evaluated_depsgraph_get()
for ob in col.objects:
    ev = ob.evaluated_get(dg); me = ev.to_mesh(); me.calc_loop_triangles(); tris += len(me.loop_triangles); ev.to_mesh_clear()
print('@@JSON@@', {'objects': len(col.objects), 'tris': tris})
bpy.ops.wm.save_as_mainfile(filepath=bpy.path.abspath(args.save) if not args.save.startswith('/') else args.save)
