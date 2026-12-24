"""The two light groups. rig('a'|'b'|'ab', bake=False). Lamps are real lights; glowing meshes are only for the eye (no diffuse light), so preview and bake agree."""
from kit import *
FX, ZB = -1.3, -3.4
WARM, FIRE, FAIRY, MOON, HALL = (1, .71, .44), (1, .40, .10), (1, .56, .20), (.36, .52, 1.), (1, .62, .32)
def pt(name, p, w, c, r=.05, spot=None):
    l = bpy.data.lights.new(name, 'POINT'); l.energy = w; l.color = c; l.shadow_soft_size = r; o = bpy.data.objects.new(name, l); bpy.context.scene.collection.objects.link(o); o.location = p; o['grp'] = 'light'; o.visible_glossy = False; return o
def area(name, p, to, w, c, sx, sy, spread=180):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = w; l.color = c; l.spread = math.radians(spread); o = bpy.data.objects.new(name, l); bpy.context.scene.collection.objects.link(o); d = V(to) - V(p); o.matrix_basis = Matrix.Translation(V(p)) @ d.to_track_quat('-Z', 'Y').to_matrix().to_4x4(); o['grp'] = 'light'; o.visible_camera = o.visible_glossy = False; return o
def glow(mat, col, e):
    m = bpy.data.materials.get(mat)
    if m: b = m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = e
def rig(which, bake=False):
    sc = bpy.context.scene
    for o in [o for o in bpy.data.objects if o.get('grp') == 'light']: bpy.data.objects.remove(o, do_unlink=True)
    a, b = 'a' in which, 'b' in which
    if a:
        for i, p in enumerate(sc['shades']): pt(f'A_sh{i}', Vector(p) + Vector((0, 0, .02)), 54, WARM, .06)
        pt('A_lamp', V(-3.75, 1.10, 2.75), 30, WARM, .045)
    if b:
        pt('B_fire1', V(FX - .1, .42, ZB + .30), 24, FIRE, .10); pt('B_fire2', V(FX + .12, .36, ZB + .34), 20, FIRE, .09); area('B_fire3', (FX, .40, ZB + .47), (FX, .30, ZB + 2.5), 110, FIRE, .7, .45)
        for i, p in enumerate(sc['bulbs']): pt(f'B_f{i}', Vector(p) + (Vector(p) - Vector((-3.45, 2.45, p[2]))).normalized() * .02, .8, FAIRY, .012)
        area('B_moon', (-5.35, 2.35, -1.05), (-1.2, 0, 1.2), 150, MOON, 1.1, 1.3, 80); pt('B_hall', V(2.3, 2.3, -5.2), 60, HALL, .12)
    for o in bpy.data.objects:
        if o.name == 'window_view': o.visible_shadow = o.visible_diffuse = False
        if o.name in ('chandelier_glow', 'lamp_glow'): o.visible_diffuse = False; o.visible_shadow = o.name == 'lamp_glow'
        if o.get('grp') == 'tmp' and o.name[:3] in ('t_b', 't_f') and o.name != 't_body': o.visible_diffuse = o.visible_shadow = False; o.hide_render = not b
    ph_g = next((m for m in bpy.data.materials if m.name.startswith('ph_Chandelier_02_bulb')), None); g = bpy.data.objects.get('chandelier_glow')
    if g and not bake:
        for i, m in enumerate(g.data.materials):          # the glowing part owns copies of its materials
            if not m.name.startswith('glow_'): m = m.copy(); m.name = f'glow_{i}'; g.data.materials[i] = m
            bs = m.node_tree.nodes['Principled BSDF']; bs.inputs['Emission Color'].default_value = (1, .72, .42, 1); bs.inputs['Emission Strength'].default_value = (24 if i and len(g.data.materials) > 1 else .75) * a
    if not bake: glow('shade', (1, .62, .3), .8 * a)
    w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0
