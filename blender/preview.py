"""Photos of scene.blend. ./blender.sh -P preview.py -- [cams=wide,phone,tree,door] [g=ab] [spp=48] [s=1] [ev=0]  -> build/preview/<cam>_<g>.jpg"""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import light
CAMS = dict(wide=((.3, 2.9, 7.6), (.2, .9, -.6), 38, 960, 540), phone=((0, 3.1, 6.2), (0, .7, -.4), 52, 380, 822), tree=((-1.6, 1.45, 1.1), (-2.35, 1.05, -3.), 44, 720, 540), door=((1.6, 1.5, .9), (2.2, 1.25, -3.4), 50, 720, 540),
    left=((.9, 1.5, 1.2), (-4., .9, .8), 52, 720, 540), right=((.6, 1.5, .8), (4., .9, .2), 56, 720, 540), table=((.5, 1.05, 1.5), (.05, .42, .35), 34, 720, 540), seat=((2.6, 1.15, 1.75), (3.3, .5, .75), 40, 640, 480), panel=((-2.6, 1.2, 2.6), (-4.4, .7, 3.2), 50, 640, 480), seam=((0, 2.2, .6), (.0, 0., 4.6), 60, 960, 540), mantel=((-1.1, 1.6, -.9), (-1.3, 1.5, -3.2), 52, 720, 540), clock=((2.7, 1.5, -.9), (3.95, 1.45, -2.95), 42, 420, 640), shelf=((.5, 1.4, -.9), (.45, 1.3, -3.1), 55, 520, 640), window=((-1.9, 1.7, .2), (-4.6, 1.4, -.7), 50, 640, 540))
def cam(k, s=1.):
    p, t, f, w, h = CAMS[k]; sc = bpy.context.scene; c = bpy.data.cameras.new(k); c.sensor_fit = 'VERTICAL'; c.sensor_width = c.sensor_height = 36; c.lens = 18 / math.tan(math.radians(f / 2)); c.clip_start = .05; o = bpy.data.objects.new(k, c); sc.collection.objects.link(o); d = V(t) - V(p); o.matrix_basis = Matrix.Translation(V(p)) @ d.to_track_quat('-Z', 'Y').to_matrix().to_4x4(); sc.camera = o; sc.render.resolution_x, sc.render.resolution_y = int(w * s), int(h * s)
def look(sc, ev=0.): sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'None'; sc.view_settings.exposure = ev; sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 92
if __name__ == '__main__':
    A = args(); bpy.ops.wm.open_mainfile(filepath=f'{BUILD}/scene.blend'); sc = bpy.context.scene; gpu(sc, int(A.get('spp', 48)), .04); sc.render.use_persistent_data = True; look(sc, float(A.get('ev', 0))); os.makedirs(f'{BUILD}/preview', exist_ok=True); t = time.time()
    for g in A.get('g', 'ab').split(','):
        light.rig(g)
        for k in A.get('cams', 'wide,phone,tree,door').split(','): cam(k, float(A.get('s', 1))); sc.render.filepath = f'{BUILD}/preview/{k}_{g}.jpg'; bpy.ops.render.render(write_still=True); print('SHOT', k, g, round(time.time() - t, 1), flush=True)
