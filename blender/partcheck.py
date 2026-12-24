"""moving parts of the exported gifts, moved: build/parts.jpg"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; gpu(sc, 24, .05); x = 0
for g, k, ax, a in (('chest', 'lid', 'X', 70), ('microwave', 'door', 'Z', -80), ('mousetrap', 'bar', 'X', 100), ('cannon', 'barrel', 'X', -15), ('pump', 'handle', None, .18), ('fan', 'blades', 'Z', 45)):
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{BUILD}/gopen/{g}.glb'); N = [o for o in bpy.data.objects if o not in old]; r = next(o for o in N if o.name.split('.')[0] == g); p = next(o for o in N if o.name.split('.')[0] == k); r.location.x = x; x += .85; p.rotation_mode = 'QUATERNION'
    if ax: p.rotation_quaternion = Matrix.Rotation(math.radians(a), 3, ax).to_quaternion() @ p.rotation_quaternion
    else: p.location.z += a
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.7, .72, .8, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .9
c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = 5.2; o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); sc.camera = o; d = Vector((.45, -1, .5)).normalized(); o.location = Vector((2.1, 0, .35)) + d * 8; o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); sc.render.resolution_x, sc.render.resolution_y = 1500, 420; sc.view_settings.view_transform = 'AgX'; sc.render.image_settings.file_format = 'JPEG'; sc.render.filepath = f'{BUILD}/parts.jpg'; bpy.ops.render.render(write_still=True)
