"""Render de verificação (Cycles CPU) do camião: luz de dia, chão de terra, vistas pedidas."""
import bpy, math, sys, argparse
from mathutils import Vector
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser(); ap.add_argument('--out', default='look'); ap.add_argument('--res', type=int, default=720)
ap.add_argument('--samples', type=int, default=24); ap.add_argument('--views', nargs='*', default=['front3q', 'side', 'front', 'rear3q'])
a = ap.parse_args(argv)
sc = bpy.context.scene
for ob in list(bpy.data.objects):
    if ob.type in ('CAMERA', 'LIGHT') or ob.name.startswith('LookGround'): bpy.data.objects.remove(ob, do_unlink=True)
# mundo: céu azul claro
w = bpy.data.worlds.get('LookWorld') or bpy.data.worlds.new('LookWorld'); sc.world = w
bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (0.55, 0.7, 0.95, 1); bg.inputs[1].default_value = 0.9
sun = bpy.data.objects.new('LookSun', bpy.data.lights.new('LookSun', 'SUN')); sc.collection.objects.link(sun)
sun.data.energy = 4.0; sun.data.angle = math.radians(3); sun.rotation_euler = (math.radians(50), 0, math.radians(140))
gm = bpy.data.meshes.new('LookGround'); gm.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [], [(0, 1, 2, 3)])
g = bpy.data.objects.new('LookGround', gm); sc.collection.objects.link(g)
mg = bpy.data.materials.new('LookEarth'); b = next(n for n in mg.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (0.42, 0.18, 0.09, 1); b.inputs['Roughness'].default_value = 0.95
gm.materials.append(mg)
# rodas provisórias (as reais estão no site) para julgar proporções
for x, y in [(3.55, 1.0), (3.55, -1.0), (-1.98, 0.88), (-1.98, -0.88), (-3.26, 0.88), (-3.26, -0.88)]:
    nm = f'LookWheel{x}{y}'
    if nm in bpy.data.objects: continue
    bpy.ops.mesh.primitive_cylinder_add(radius=0.53, depth=0.3 if abs(y) > 0.95 else 0.6, location=(x, y, 0.53), rotation=(math.pi / 2, 0, 0))
    ob = bpy.context.active_object; ob.name = nm
    mw = bpy.data.materials.get('LookTire') or bpy.data.materials.new('LookTire'); nb = next(n for n in mw.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); nb.inputs['Base Color'].default_value = (0.02, 0.02, 0.02, 1)
    ob.data.materials.append(mw)
cam = bpy.data.objects.new('LookCam', bpy.data.cameras.new('LookCam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 50
V = {'front3q': ((11.5, -7.5, 2.2), (1.2, 0, 1.9)), 'side': ((0.8, -13, 2.3), (0.8, 0, 2.0)), 'front': ((13, 0, 1.9), (2, 0, 1.8)),
     'rear3q': ((-10, -8, 3.5), (0, 0, 1.8)), 'nose': ((7.6, -3.6, 2.6), (3.8, 0, 1.5)), 'top3q': ((9, -6, 7), (1, 0, 2))}
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = a.samples; sc.cycles.use_denoising = True
sc.render.resolution_x = a.res; sc.render.resolution_y = int(a.res * 0.62); sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'AgX'
outs = []
for v in a.views:
    p, t = V[v]; cam.location = p
    d = Vector(t) - Vector(p); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{a.out}_{v}.png'; bpy.ops.render.render(write_still=True); outs.append(sc.render.filepath)
print('@@JSON@@', {'ok': True, 'files': outs})
