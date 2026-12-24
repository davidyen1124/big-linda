"""The page's picture, from the exported files only: room.glb + public/l + scene.json, albedo x light (no lamps), AgX. First: node blender/open.mjs blender/build/ropen public/m/room.glb
./blender.sh -P verify.py -- [cams=wide,…] [g=ab,b] [s=.8] [mode=light]  -> build/verify/<cam>_<g>.jpg"""
import sys, os, json, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import preview, light
A = args(); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; J = json.load(open(f'{ROOT}/public/m/scene.json')); bpy.ops.import_scene.gltf(filepath=f'{BUILD}/ropen/room.glb'); gpu(sc, 12, 0); preview.look(sc); os.makedirs(f'{BUILD}/verify', exist_ok=True); t = time.time(); W = []
def light_node(nt, atlas, g, uvn):
    p = f'{ROOT}/public/l/{atlas}_{g}.webp'; n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(p, check_existing=True); u = nt.nodes.new('ShaderNodeUVMap'); u.uv_map = uvn; nt.links.new(u.outputs[0], n.inputs[0]); m = nt.nodes.new('ShaderNodeVectorMath'); m.operation = 'SCALE'; m.inputs[3].default_value = J['ranges'][f'{atlas}_{g}']; nt.links.new(n.outputs[0], m.inputs[0]); return m.outputs[0]
sw = {}
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    e = J['lightmaps'].get(o.name)
    for s in o.material_slots:
        m = s.material.copy(); s.material = m; nt = m.node_tree; b = nt.nodes['Principled BSDF']; out = nt.nodes['Material Output']; em = nt.nodes.new('ShaderNodeEmission'); col = b.inputs['Base Color']; src = col.links[0].from_socket if col.links else None; k = nt.nodes.new('ShaderNodeVectorMath'); k.operation = 'MULTIPLY'
        if src and A.get('mode') != 'light': nt.links.new(src, k.inputs[0])
        else: k.inputs[0].default_value = tuple(col.default_value)[:3] if A.get('mode') != 'light' else (.5, .5, .5)
        ga, gb = nt.nodes.new('ShaderNodeVectorMath'), nt.nodes.new('ShaderNodeVectorMath'); ga.operation = gb.operation = 'SCALE'; ad = nt.nodes.new('ShaderNodeVectorMath'); nt.links.new(ga.outputs[0], ad.inputs[0]); nt.links.new(gb.outputs[0], ad.inputs[1]); W.append((ga, gb))
        if e:
            uv = o.data.uv_layers[1].name if len(o.data.uv_layers) > 1 else o.data.uv_layers[0].name
            for g, q in (('a', ga), ('b', gb)): nt.links.new(light_node(nt, e['atlas'], g, uv), q.inputs[0])
        elif o.name == 'tree_needles':
            for l in list(col.links): pass
            c = nt.nodes.new('ShaderNodeVertexColor'); c.layer_name = o.data.color_attributes[0].name; sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(c.outputs[0], sp.inputs[0]); im = next(n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image and 'fir' in n.image.name); nt.links.new(im.outputs[0], k.inputs[0])
            for i, (g, q, cl) in enumerate((('a', ga, light.WARM), ('b', gb, (1, .62, .3)))):
                w = nt.nodes.new('ShaderNodeVectorMath'); w.operation = 'SCALE'; w.inputs[0].default_value = [v * J['ranges'][f'tree_{g}'] for v in cl]; nt.links.new(sp.outputs[i], w.inputs[3]); nt.links.new(w.outputs[0], q.inputs[0])
        else: ga.inputs[0].default_value = gb.inputs[0].default_value = (.12, .12, .12)
        nt.links.new(ad.outputs[0], k.inputs[1]); nt.links.new(k.outputs[0], em.inputs[0]); al = b.inputs['Alpha']
        if al.links: mx = nt.nodes.new('ShaderNodeMixShader'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); nt.links.new(al.links[0].from_socket, mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0])
        else: nt.links.new(em.outputs[0], out.inputs[0])
        if m.name.startswith('shade') or 'glow' in o.name: em.inputs[1].default_value = 1
sc.cycles.max_bounces = 0; sc.render.use_persistent_data = True
for g in A.get('g', 'ab,b').split(','):
    for a, b in W: a.inputs[3].default_value = float('a' in g); b.inputs[3].default_value = float('b' in g)
    for k in A.get('cams', 'wide,phone,tree,door').split(','): preview.cam(k, float(A.get('s', .8))); sc.render.filepath = f'{BUILD}/verify/{k}_{g}.jpg'; bpy.ops.render.render(write_still=True); print('VER', k, g, round(time.time() - t, 1), flush=True)
