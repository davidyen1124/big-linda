"""which texels of each atlas belong to a surface -> build/bake/<atlas>_<g>_mask.npy (light a leaves the lit shades out, as bake.py does) (for Tools/fill.py). ./blender.sh -P mask.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
for at, g in (('shell', 'a'), ('shell', 'b'), ('movers', 'a'), ('movers', 'b')):
    bpy.ops.wm.open_mainfile(filepath=f'{BUILD}/lm.blend'); sc = bpy.context.scene; gpu(sc, 1, 0, False); im = bpy.data.images.new('bk', 2048, 2048, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'; m = bpy.data.materials.new('w'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (1, 1, 1, 1); o_ = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0], o_.inputs[0]); n = nt.nodes.new('ShaderNodeTexImage'); n.image = im; nt.nodes.active = n
    L = [o for o in bpy.data.objects if o.type == 'MESH' and 'LM' in o.data.uv_layers and (o.get('grp') == 'shell') == (at == 'shell') and o.get('grp') in ('shell', 'mover', 'part') and not (g == 'a' and o.name in ('lamp_glow', 'chandelier_glow'))]
    for o in L:
        o.data.uv_layers.active = o.data.uv_layers['LM']
        for i in range(len(o.data.materials)): o.data.materials[i] = m
    sel(L); bpy.ops.object.bake(type='EMIT', margin=0, use_clear=True); a = np.empty(2048 * 2048 * 4, 'f4'); im.pixels.foreach_get(a); a = a.reshape(2048, 2048, 4)[::-1, :, 0] > .5; np.save(f'{BUILD}/bake/{at}_{g}_mask.npy', a); print('MASK', at, g, len(L), round(float(a.mean()), 3), flush=True)
