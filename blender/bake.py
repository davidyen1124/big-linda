"""./blender.sh -P bake.py -- atlas=shell|movers|tree g=a|b [n=2048] [spp=512]  -> build/bake/<atlas>_<g>.exr (light only: irradiance / pi); tree -> tree_<g>.npy (per vertex)
Shell: movers hidden (they get shoved about), except the lamp's shade and the lower sash, which shape the light. Movers: everything at rest."""
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import light
A = args(); at, g, N = A['atlas'], A['g'], int(A.get('n', 2048)); os.makedirs(f'{BUILD}/bake', exist_ok=True); bpy.ops.wm.open_mainfile(filepath=f'{BUILD}/lm.blend'); sc = bpy.context.scene; t0 = time.time()
light.rig(g, True)
if at == 'shell':        # no needles to break up the fairy lights here: softer and weaker, or every bulb leaves a hot spot
    for o in bpy.data.objects:
        if o.name.startswith('B_f') and o.name[3:4].isdigit(): o.data.shadow_soft_size = .1; o.data.energy *= .6
gpu(sc, int(A.get('spp', 512)), 0, False); sc.cycles.glossy_bounces = 1; sc.cycles.diffuse_bounces = 6
def floor_albedo(nt, b, lo=.02):        # the bake divides light by colour: a pure black surface (the TV) would come out as no light at all
    c = b.inputs['Base Color']
    if c.links: x = nt.nodes.new('ShaderNodeVectorMath'); x.operation = 'MAXIMUM'; x.inputs[1].default_value = (lo, lo, lo); nt.links.new(c.links[0].from_socket, x.inputs[0]); nt.links.new(x.outputs[0], c)
    else: c.default_value = [max(v, lo) for v in c.default_value]
grp = 'shell' if at == 'shell' else 'mover'; L = []
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    k = o.get('grp', '')
    if k == 'tmp': o.hide_render = True
    if at == 'shell' and k in ('mover', 'part') and o.name not in ('lamp_glow', 'sash'): o.hide_render = True
    if at == 'tree': (L.append(o) if o.name == 'tree_needles' else None)
    elif 'LM' in o.data.uv_layers and (k == 'shell') == (at == 'shell') and k in ('shell', 'mover', 'part') and not (g == 'a' and o.name in ('lamp_glow', 'chandelier_glow')): L.append(o)       # the lit shades draw themselves; their huge values would bleed into neighbours
for m in bpy.data.materials:        # plain diffuse light: metal, coat, transmission off (links too, a link beats default_value)
    b = m.node_tree.nodes.get('Principled BSDF') if m.node_tree else None
    if not b: continue
    for k in ('Metallic', 'Transmission Weight', 'Subsurface Weight', 'Coat Weight', 'Sheen Weight', 'Emission Strength'):
        if k in b.inputs: [m.node_tree.links.remove(l) for l in list(b.inputs[k].links)]; b.inputs[k].default_value = 0
    [m.node_tree.links.remove(l) for l in list(b.inputs['Normal'].links)]
    floor_albedo(m.node_tree, b)
if at == 'tree':
    # card corners are fully transparent and would bake black: bake an opaque, unseen copy just off each face of the card; the brighter side wins (light also comes through needles)
    src = L[0]; C = []; me0 = src.data; me0.normals_split_custom_set_from_vertices([(0, 0, 0)] * len(me0.vertices)); nv = [v.normal.copy() for v in me0.vertices]; mt = bpy.data.materials.new('op'); mt.use_nodes = True; mt.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.5, .5, .5, 1)
    for side in (1, -1):
        o = src.copy(); o.data = me = me0.copy(); sc.collection.objects.link(o); me.materials.clear(); me.materials.append(mt)
        for v, n in zip(me.vertices, nv): v.co += n * .006 * side
        if side < 0: me.flip_normals()
        o.visible_shadow = o.visible_diffuse = o.visible_glossy = o.visible_transmission = False; [me.color_attributes.remove(a) for a in list(me.color_attributes)]; ca = me.color_attributes.new('bk', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = ca; sel([o]); bpy.context.view_layer.update()
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS'); c = np.empty(len(me.vertices) * 4, 'f4'); me.color_attributes['bk'].data.foreach_get('color', c); C.append(c.reshape(-1, 4)[:, :3]); o.hide_render = True
    me = me0; c = np.maximum(*C) * .7 + np.minimum(*C) * .3
    from mathutils.kdtree import KDTree
    k = KDTree(len(me.vertices)); [k.insert(v.co, i) for i, v in enumerate(me.vertices)]; k.balance(); s = np.array([np.mean(np.minimum(c[[i for _, i, _ in k.find_n(v.co, 24)]], 3.), 0) for v in me.vertices]); np.save(f'{BUILD}/bake/tree_{g}.npy', .75 * s + .25 * np.minimum(c, 3)); print('BAKED tree', g, c.mean(0), s.max(0), round(time.time() - t0, 1), flush=True); sys.exit(0)
im = bpy.data.images.new('bk', N, N, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'
for o in L:
    me = o.data; me.uv_layers.active = me.uv_layers['LM']
    for m in me.materials: n = m.node_tree.nodes.get('BK') or m.node_tree.nodes.new('ShaderNodeTexImage'); n.name = 'BK'; n.image = im; m.node_tree.nodes.active = n
sel(L); sc.render.bake.margin_type = 'EXTEND'; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=0, use_clear=True)
im.filepath_raw = f'{BUILD}/bake/{at}_{g}.exr'; im.file_format = 'OPEN_EXR'; im.save(); print('BAKED', at, g, len(L), round(time.time() - t0, 1), 's', flush=True)
