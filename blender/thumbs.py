"""Look at the Poly Haven originals: front view + 3/4 view of each. ./blender.sh -P thumbs.py -- ids=a,b,c out=build/thumbs"""
import bpy, sys, os, math
from mathutils import Vector
A = dict(s.split('=', 1) for s in sys.argv[sys.argv.index('--') + 1:] if '=' in s); H = os.path.dirname(os.path.abspath(__file__)); out = f"{H}/{A.get('out','build/thumbs')}"; os.makedirs(out, exist_ok=True)
for a in A['ids'].split(','):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    p = a if a.endswith('.glb') else f'{H}/build/phm/{a}/1k/{a}.gltf'
    if not os.path.exists(p): print('no', a); continue
    bpy.ops.import_scene.gltf(filepath=p); bpy.context.view_layer.update()
    P = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type == 'MESH' for c in o.bound_box]
    mn = Vector([min(p[i] for p in P) for i in range(3)]); mx = Vector([max(p[i] for p in P) for i in range(3)]); c = (mn + mx) / 2; r = (mx - mn).length / 2
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.75, .78, .85, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
    s = bpy.data.lights.new('s', 'SUN'); s.energy = 2.5; s.angle = .2; so = bpy.data.objects.new('s', s); so.rotation_euler = (math.radians(50), 0, math.radians(-35)); sc.collection.objects.link(so)
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = r * 2.05; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
    for d in pr.devices: d.use = d.type == 'METAL'
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'GPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.render.resolution_x = sc.render.resolution_y = 360; sc.render.image_settings.file_format = 'JPEG'; sc.view_settings.view_transform = 'AgX'
    for k, d in (('f', Vector((0, -1, 0.0))), ('q', Vector((.8, -1, .55)))):
        d.normalize(); co.location = c + d * r * 4; co.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); cam.clip_end = r * 10; sc.render.filepath = f'{out}/{os.path.basename(a)}_{k}.jpg'; bpy.ops.render.render(write_still=True)
    print('T', a, [round(v, 3) for v in mn], [round(v, 3) for v in mx], flush=True)
