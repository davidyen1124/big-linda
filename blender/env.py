"""public/m/env.hdr: 512x256 equirect from (0, 1.2, 1.0), both groups on; blurred highlights come from the glowing parts. ./blender.sh -P env.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import light
bpy.ops.wm.open_mainfile(filepath=f'{BUILD}/scene.blend'); sc = bpy.context.scene; gpu(sc, 384, .01); light.rig('ab')
for o in bpy.data.objects:
    if o.name in ('t_body', 't_head', 't_ear', 't_leg') or o.name.startswith(('t_ear', 't_leg')): o.hide_render = True
c = bpy.data.cameras.new('e'); c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'; o = bpy.data.objects.new('e', c); sc.collection.objects.link(o); sc.camera = o; o.matrix_basis = Matrix.Translation(V(0, 1.2, 1.)) @ Matrix.Rotation(math.radians(90), 4, 'X')
# centre of the picture looks along -z (blender +y): u = .5 -> -z. three.js equirect: u = atan2(dir.z, dir.x) / 2pi + .5 -> centre is +x, so turn the camera to look along +x
o.matrix_basis = Matrix.Translation(V(0, 1.2, 1.)) @ Matrix.Rotation(math.radians(-90), 4, 'Z') @ Matrix.Rotation(math.radians(90), 4, 'X')
sc.render.resolution_x, sc.render.resolution_y = 512, 256; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'HDR'; sc.render.filepath = f'{ROOT}/public/m/env.hdr'; bpy.ops.render.render(write_still=True)
sc.render.image_settings.file_format = 'JPEG'; sc.view_settings.view_transform = 'AgX'; im = bpy.data.images['Render Result']; im.save_render(f'{BUILD}/env.jpg'); print('ENV', os.path.getsize(f'{ROOT}/public/m/env.hdr'))
