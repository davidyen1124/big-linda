"""Big Linda's living room -> build/scene.blend.  ./blender.sh -P scene.py   (all numbers three.js metres; see docs/3D.md)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
random.seed(7); np.random.seed(7); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
X, ZB, ZF, H = 4.4, -3.4, 9., 3.3; RAIL, DADO = 2.62, 1.0; ZN = 6.4      # ZN: beyond this the shell is only bounce for the camera's back
# ---------------- surfaces
surf('floor', 1.5, .5, 1., True); surf('paper', .9, .82); surf('sage', 1.1, .5, .5); surf('trim', .8, .5); surf('ceiling', 2.6, .9); surf('plaster', 1., .95, 1.); surf('brick', 1.25, .85, 1., True); surf('beam', .9, .6, .8)
surf('wood', .8, .42, .5); surf('lath', .5, .85); surf('bark', .5, .9, 1.); surf('curtain', .5, .85); surf('hall', 1.8, .9); surf('band', 1, .7, col=(.42, .27, .09)); surf('rug', 1., .95); surf('soot', 1.25, .95, 1., tex='brick_soot'); surf('iron', 1, .6, col=(.018, .017, .016), metal=.4)
surf('brass', 1, .32, col=(.55, .36, .13), metal=1.); surf('crack', 1, 1., col=(.02, .018, .015)); surf('cavity', 1, 1., col=(.018, .013, .01)); surf('knit_red', .22, .95, 1.); surf('knit_green', .22, .95, tex='knit_green'); surf('knit_cream', .22, .95, tex='knit_cream')
surf('shade', .4, .9, emit=0); surf('plastic', 1, .35, col=(.72, .68, .58)); surf('window_view', 1, 1, col=(.02, .035, .09)); surf('tv_screen', 1, .2, col=(.02, .025, .025)); surf('fir', 1, .8, alpha=True); surf('stone', .9, .7, tex='plaster')
# ---------------- shell
G = Geo()                       # small stuff: panelling, trims, fireplace, hole ...
W = Geo()                       # big flat walls, floor, ceiling
def strip(z0, z1): return [(z0, min(z1, ZN)), (max(z0, ZN), z1)] if z0 < ZN < z1 else [(z0, z1)]
for a, b in strip(ZB, ZF):
    W.poly([(-X, 0, a), (X, 0, a), (X, 0, b), (-X, 0, b)], 'floor', n=(0, 1, 0)); W.poly([(-X, H, a), (X, H, a), (X, H, b), (-X, H, b)], 'ceiling', n=(0, -1, 0))
W.poly([(-X, 0, ZF), (X, 0, ZF), (X, H, ZF), (-X, H, ZF)], 'ceiling', n=(0, 0, -1))      # closes the box behind the camera (bounce only, removed in export)
# the hole in the back wall (x 1.35..3.25, up to 2.3): one ragged outline, reused by every layer
HX0, HX1, HY = 1.36, 3.24, 2.3
def ragged(off, amp, seed, y0=0.):
    P = []
    def n(k): return amp * (noise.noise(Vector((k * 3.1, seed * 7.7, 0))) * 1.1 + noise.noise(Vector((k * 11.3, seed * 3.3, 5))) * .7)
    for i in range(27): y = y0 + (HY - .35 - y0) * i / 26; P.append((HX0 - off - n(y) + .10 * math.sin(y * 1.9 + .3) * .5, y))
    for i in range(1, 30):
        t = i / 30; a = math.pi * (1 - t); cx = (HX0 + HX1) / 2; r = (HX1 - HX0) / 2 + off + n(3 + t * 3); P.append((cx + math.copysign(abs(math.cos(a)) ** .55, math.cos(a)) * r, HY - .35 + math.sin(a) ** .6 * (.35 + off + n(7 + t * 3))))
    for i in range(27): y = HY - .35 + (y0 - HY + .35) * i / 26; P.append((HX1 + off + n(12 + y) - .04 * math.sin(y * 2.4), y))
    return P
from mathutils.geometry import tessellate_polygon
def sheet(g, outline, z, mat, n=(0, 0, 1), tile=None):
    P = [Vector((x, y, z)) for x, y in outline]
    for t in tessellate_polygon([P]): g.poly([P[i] for i in t], mat, n=n, tile=tile)
def ring(g, A, B, za, zb, mat):
    for i in range(len(A) - 1): g.poly([(*A[i], za), (*A[i + 1], za), (*B[i + 1], zb), (*B[i], zb)], mat)
hp = ragged(.055, .05, 1, DADO); hq = ragged(0, .045, 2, 0); hs = ragged(.05, .035, 3, 0)
sheet(W, [(-X, DADO)] + hp + [(X, DADO), (X, RAIL), (-X, RAIL)], ZB, 'paper')
W.poly([(-X, RAIL, ZB), (X, RAIL, ZB), (X, H, ZB), (-X, H, ZB)], 'ceiling', n=(0, 0, 1))
hq1 = [p for p in ragged(0, .045, 2, DADO)]
sheet(G, [(HX0 - .35, DADO)] + hq1 + [(HX1 + .35, DADO), (HX1 + .35, RAIL - .01), (HX0 - .35, RAIL - .01)], ZB - .006, 'plaster')
hb = ragged(.03, .03, 5, 0); sheet(W, [(-X, 0)] + [p for p in hb if p[1] <= DADO and p[0] < 2.3] + [(1.2, DADO + .02), (-X, DADO + .02)], ZB, 'sage'); sheet(W, [(X, 0)] + [p for p in hb if p[1] <= DADO and p[0] > 2.3][::-1] + [(3.4, DADO + .02), (X, DADO + .02)], ZB, 'sage')
hq2 = ragged(0, .045, 2, 0); ring(G, hq2, hq2, ZB - .006, ZB - .03, 'plaster'); ring(G, hq2, [(x, y) for x, y in ragged(.045, .045, 2, 0)], ZB - .03, ZB - .032, 'cavity'); q3 = ragged(.045, .045, 2, 0); ring(G, q3, q3, ZB - .032, ZB - .15, 'cavity')
for i in range(38):          # broken laths poking out all round
    y = .12 + i * .056
    for s in (-1, 1):
        L = [p for p in hq2 if (p[0] < 2.3) == (s < 0)]; e = min(L, key=lambda p: abs(p[1] - y))[0]
        if random.random() < .2: continue
        l = random.uniform(.0, .1) if random.random() < .75 else random.uniform(.1, .2); yy = y + random.uniform(-.004, .004); G.box((e - s * (l / 2 - .05), yy, ZB - .04), (l + .1, .03, .007), 'lath', rot=(0, random.uniform(-6, 6), random.uniform(-7, 7) * (l > .08)), along=0)
for i in range(9): x = HX0 + .25 + i * .18; e = max(p[1] for p in hq2 if abs(p[0] - x) < .3); l = random.uniform(.02, .16); G.box((x, e - l / 2 + .05, ZB - .045), (.035, l + .1, .01), 'lath', rot=(0, 0, random.uniform(-14, 14)), along=1)
# cracks and torn paper
def crack(p, a, L, w, d=0):
    P = [Vector((*p, 0))]; 
    for i in range(int(L / .045)): a += random.gauss(0, .42); P.append(P[-1] + Vector((math.cos(a), math.sin(a), 0)) * .045)
    for i in range(len(P) - 1):
        q = (P[i + 1] - P[i]).normalized(); q = Vector((-q.y, q.x, 0)); wa, wb = w * (1 - i / len(P)), w * (1 - (i + 1) / len(P))
        for k, (m, z) in enumerate((('plaster', .0012), ('crack', .002))): s = 2.3 if k == 0 else 1.; f = lambda v, r: (v.x + q.x * r, v.y + q.y * r, ZB + z); G.poly([f(P[i], -wa * s), f(P[i + 1], -wb * s), f(P[i + 1], wb * s), f(P[i], wa * s)], m, n=(0, 0, 1))
        if d < 2 and random.random() < .16: crack((P[i].x, P[i].y), a + random.choice((-1, 1)) * random.uniform(.6, 1.1), L * .4, w * .6, d + 1)
for x, y, a, L in ((1.3, 1.25, 178, .75), (1.33, 1.75, 155, .9), (1.45, 2.2, 130, .55), (1.95, 2.36, 100, .3), (2.7, 2.36, 70, .32), (3.2, 2.15, 42, .75), (3.32, 1.65, 12, .9), (3.3, 1.2, -5, .6)): crack((x, y), math.radians(a), L, .0032)
for x, y, a, l, w in ((1.30, 1.5, 200, .2, .12), (1.36, 2.0, 160, .16, .16), (2.4, 2.37, 95, .13, .2), (3.31, 1.85, -20, .2, .13), (3.29, 1.3, 10, .16, .1)):    # curled flaps
    a = math.radians(a); d, q = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0)); R = []
    for i in range(7): t = i / 6; b = t * 2.6; R.append(Vector((x, y, ZB + .003)) + d * (math.sin(b) * l * .38) + Vector((0, 0, 1)) * (1 - math.cos(b)) * l * .3 + Vector((0, -1, 0)) * t * t * .03)
    for i in range(6):
        ww = lambda t: w * (.5 - .32 * t); A, B = R[i], R[i + 1]; c0, c1 = ww(i / 6), ww((i + 1) / 6); G.poly([A - q * c0, B - q * c1, B + q * c1, A + q * c0], 'plaster', n=(0, 0, 1)); G.poly([v + Vector((0, 0, -.0012)) for v in (A - q * c0, B - q * c1, B + q * c1, A + q * c0)], 'paper', n=(0, 0, -1))
# side walls (window in the left one)
WZ, WY0, WY1, WW = -.7, .85, 2.35, 1.3; wa, wb = WZ - WW / 2, WZ + WW / 2
def wall(x, z0, z1, y0, y1, mat):
    for a, b in strip(z0, z1): W.poly([(x, y0, a), (x, y0, b), (x, y1, b), (x, y1, a)], mat, n=(-x, 0, 0))
wall(X, ZB, ZF, DADO, RAIL, 'paper'); wall(X, ZB, ZF, 0, DADO, 'sage'); wall(X, ZB, ZF, RAIL, H, 'ceiling'); wall(-X, ZB, ZF, RAIL, H, 'ceiling')
wall(-X, ZB, wa, 0, DADO, 'sage'); wall(-X, wb, ZF, 0, DADO, 'sage'); wall(-X, wa, wb, 0, WY0, 'sage'); wall(-X, ZB, wa, DADO, RAIL, 'paper'); wall(-X, wb, ZF, DADO, RAIL, 'paper'); wall(-X, wa, wb, WY1, RAIL, 'paper')
# panelling: skirting, dado rail, picture rail, stiles and a slim moulding per panel
def panel(side, a, b, broken=None):
    """side: 'L','R','B'; a..b along the wall"""
    at = {'B': lambda u, y, o: (u, y, ZB + o), 'L': lambda u, y, o: (-X + o, y, u), 'R': lambda u, y, o: (X - o, y, u)}[side]; sz = (lambda w, h, d: (w, h, d)) if side == 'B' else (lambda w, h, d: (d, h, w)); al = 0 if side == 'B' else 2; m = (a + b) / 2; L = b - a
    G.box(at(m, .075, .011), sz(L, .15, .022), 'sage', bevel=.006); G.box(at(m, .165, .008), sz(L, .03, .016), 'sage', bevel=.007); G.box(at(m, DADO - .012, .018), sz(L, .036, .036), 'sage', bevel=.01); G.box(at(m, DADO - .04, .009), sz(L, .03, .018), 'sage', bevel=.006)
    G.box(at(m, DADO - .105, .006), sz(L, .1, .012), 'sage', bevel=.003); G.box(at(m, .215, .006), sz(L, .08, .012), 'sage', bevel=.003); n = max(1, round(L / .62)); w = L / n
    for i in range(n + 1): u = min(max(a + i * w, a + .045), b - .045); G.box(at(u, .555, .0058), sz(.09, .64, .0116), 'sage', bevel=.003)
    for i in range(n):
        u0, u1 = a + i * w + (.09 if i == 0 else .045), a + (i + 1) * w - (.09 if i == n - 1 else .045)
        if u1 - u0 > .15:
            for y in (.265, .835): G.box(at((u0 + u1) / 2, y, .005), sz(u1 - u0, .018, .01), 'sage', bevel=.004)
            for u in (u0 + .009, u1 - .009): G.box(at(u, .55, .005), sz(.018, .55, .01), 'sage', bevel=.004)
def rail(side, a, b):
    at = {'B': lambda u, y, o: (u, y, ZB + o), 'L': lambda u, y, o: (-X + o, y, u), 'R': lambda u, y, o: (X - o, y, u)}[side]; sz = (lambda w, h, d: (w, h, d)) if side == 'B' else (lambda w, h, d: (d, h, w))
    G.box(at((a + b) / 2, RAIL, .014), sz(b - a, .045, .028), 'sage', bevel=.01); G.box(at((a + b) / 2, H - .035, .03), sz(b - a, .07, .06), 'trim', bevel=.028)
FX = -1.3
for s, a, b in (('B', -X, FX - .9), ('B', FX + .9, 1.18), ('B', 3.42, X), ('L', ZB, wa - .09), ('L', wb + .09, ZN), ('R', ZB, ZN)): panel(s, a, b)
for x in (-X + .011, X - .011): G.box((x, .085, (ZN + ZF) / 2), (.022, .17, ZF - ZN), 'sage'); G.box((x, DADO - .012, (ZN + ZF) / 2), (.036, .036, ZF - ZN), 'sage')      # behind the camera
for s, a, b in (('B', -X, X), ('L', ZB, ZF), ('R', ZB, ZF)): rail(s, a, b)
for x, w, h, r in ((1.22, .07, .34, 9), (1.27, .05, .2, -14), (3.40, .08, .26, -8)): G.box((x, h / 2 + .01, ZB + .02), (w, h, .012), 'sage', rot=(-4, 0, r), along=1)      # split panel boards
# ceiling beams
for x in (-2.05, 2.05): G.box((x, H - .09, (ZB + ZF) / 2), (.2, .18, ZF - ZB), 'beam', bevel=.012, along=2, skip=((0, 1, 0),))
G.cyl((0, H - .012, .3), (0, H, .3), .11, 'ceiling', 24)
# ---------------- window: architrave, reveal, sill, old sashes
for z in (wa, wb): W.poly([(-X, WY0, z), (-X - .2, WY0, z), (-X - .2, WY1, z), (-X, WY1, z)], 'trim', n=(0, 0, WZ - z))
W.poly([(-X, WY1, wa), (-X - .2, WY1, wa), (-X - .2, WY1, wb), (-X, WY1, wb)], 'trim', n=(0, -1, 0)); W.poly([(-X, WY0, wa), (-X - .2, WY0, wa), (-X - .2, WY0, wb), (-X, WY0, wb)], 'trim', n=(0, 1, 0))
for z in (wa - .045, wb + .045): G.box((-X + .012, (WY0 + WY1) / 2 + .02, z), (.024, WY1 - WY0 + .04, .09), 'trim', bevel=.007)
G.box((-X + .014, WY1 + .05, WZ), (.028, .1, WW + .22), 'trim', bevel=.007); G.box((-X + .05, WY0 - .018, WZ), (.2, .036, WW + .24), 'trim', bevel=.01); G.box((-X + .012, WY0 - .075, WZ), (.022, .08, WW + .16), 'trim', bevel=.006)
def sash(g, x, y0, h, cols=3, rows=2):
    w = WW - .02; f = .05
    for z in (WZ - w / 2 + f / 2, WZ + w / 2 - f / 2): g.box((x, y0 + h / 2, z), (.04, h, f), 'trim', bevel=.005)
    for y in (y0 + .03, y0 + h - .022): g.box((x, y, WZ), (.04, .06 if y < y0 + .1 else .044, w - 2 * f), 'trim', bevel=.005)
    for i in range(1, cols): g.box((x, y0 + h / 2, WZ - w / 2 + f + (w - 2 * f) * i / cols), (.026, h - .09, .02), 'trim', bevel=.004)
    for i in range(1, rows): g.box((x, y0 + h * i / rows, WZ), (.026, .02, w - 2 * f), 'trim', bevel=.004)
sash(G, -X - .15, 1.585, .765); S = Geo(); sash(S, -X - .1, WY0 + .003, .77)
for z in (WZ - .3, WZ + .3): S.box((-X - .073, WY0 + .035, z), (.02, .012, .07), 'brass', bevel=.004)
S.done('sash', origin=(-X - .1, WY0 + .003, WZ))['grp'] = 'mover'
wv = Geo(); wv.poly([(-X - .6, .2, .6), (-X - .6, .2, -3.), (-X - .6, 3.2, -3.), (-X - .6, 3.2, .6)], 'window_view', [(0, 0), (1, 0), (1, 1), (0, 1)]); o = wv.done('window_view'); o['grp'] = 'view'
if o.data.polygons[0].normal.x < 0: o.data.flip_normals()
# curtains: pleated heavy cloth, pulled in by a tie at 1.1 m
def curtain(z0, z1, s):
    nx, ny = 54, 16; P = []
    for j in range(ny + 1):
        y = 2.52 * (1 - j / ny) + .012; t = 1 - j / ny; tie = math.exp(-((y - 1.12) / (.42 if y > 1.12 else .3)) ** 2); k = 1 - .62 * tie; row = []
        for i in range(nx + 1):
            u = i / nx; c = z0 if s > 0 else z1; w = abs(z1 - z0) * (1 + .12 * (1 - t)) * k; z = c + s * w * u + .02 * noise.noise(Vector((u * 3, y * 1.3, s * 3)))
            a = u * 9 * 2 * math.pi + 1.4 * noise.noise(Vector((u * 5, y * .55, s * 9))); d = (.034 + .012 * (1 - t)) * (1 - .35 * tie); x = -X + .115 + d * math.sin(a) + .02 * noise.noise(Vector((u * 2.2, y * 1.7, 4))) + .025 * tie; row.append((x, y, z))
        P.append(row)
    for j in range(ny):
        for i in range(nx): G.poly([P[j][i], P[j][i + 1], P[j + 1][i + 1], P[j + 1][i]], 'curtain', [(q * 1.6 / nx, r * 2.5 / ny) for q, r in ((i, -j), (i + 1, -j), (i + 1, -j - 1), (i, -j - 1))], n=(1, 0, 0))
    f = 1 - (1.12 - .012) / 2.52; k = min(range(ny + 1), key=lambda j: abs(j / ny - f)); A = [Vector(q) for q in P[k]]        # a cloth band over the folds, tied to a wall hook
    for i in range(nx):
        q0, q1 = max(A[max(0, i - 3):i + 4], key=lambda v: v.x), max(A[max(0, i - 2):i + 5], key=lambda v: v.x); a, b = Vector((q0.x + .006, 0, A[i].z)), Vector((q1.x + .006, 0, A[i + 1].z)); sg = .05 * (i / nx) ** 2, .05 * ((i + 1) / nx) ** 2
        for h0, h1, o in ((-.03, .03, 0), (.03, .034, 1), (-.034, -.03, 1)): y = 1.115; G.poly([(a.x + .002 * o, y - sg[0] + h0, a.z), (b.x + .002 * o, y - sg[1] + h0, b.z), (b.x + .002 * o, y - sg[1] + h1, b.z), (a.x + .002 * o, y - sg[0] + h1, a.z)], 'band', [(i / nx, 0), ((i + 1) / nx, 0), ((i + 1) / nx, .1), (i / nx, .1)], n=(1, 0, 0))
    e = A[0]; G.box((-X + .06, 1.12, e.z), (.13, .055, .012), 'band', bevel=.003); G.cyl((-X, 1.12, e.z), (-X + .04, 1.12, e.z), .02, 'brass', 10)
curtain(-1.86, -1.34, 1); curtain(-.06, .46, -1)
G.cyl((-X + .115, 2.55, -1.95), (-X + .115, 2.55, .55), .017, 'brass', 10)
for z in (-1.96, .56): G.cyl((-X + .115, 2.55, z - .03), (-X + .115, 2.55, z + .03), .032, 'brass', 12)
# ---------------- fireplace
D = .45; z1 = ZB + D; ow, oh = .95, .75; pw = (1.8 - ow) / 2; TOP = 1.19
for s in (-1, 1): G.box((FX + s * (ow / 2 + pw / 2), TOP / 2, ZB + D / 2), (pw, TOP, D), 'brick', bevel=.004, skip=((0, 0, -1), (0, -1, 0)))
G.box((FX, (oh + TOP) / 2, ZB + D / 2), (ow, TOP - oh, D), 'brick', skip=((0, 0, -1), (1, 0, 0), (-1, 0, 0)))
G.box((FX, .045 + .02, ZB + D / 2 + .22), (0, 0, 0), 'brick') if False else None
i0, i1 = FX - ow / 2, FX + ow / 2; bk = ZB + .03
for P, n in (([(i0, 0, z1), (i0 + .1, 0, bk), (i0 + .1, oh, bk), (i0, oh, z1)], (1, 0, 0)), ([(i1, 0, z1), (i1 - .1, 0, bk), (i1 - .1, oh, bk), (i1, oh, z1)], (-1, 0, 0)), ([(i0 + .1, 0, bk), (i1 - .1, 0, bk), (i1 - .1, oh, bk), (i0 + .1, oh, bk)], (0, 0, 1)), ([(i0, .031, z1), (i1, .031, z1), (i1 - .1, .031, bk), (i0 + .1, .031, bk)], (0, 1, 0))): G.poly([Vector(p) + Vector(n) * .002 for p in P], 'soot', n=n)
G.poly([(i0, oh - .002, z1 - .01), (i1, oh - .002, z1 - .01), (i1, oh - .002, bk), (i0, oh - .002, bk)], 'soot', n=(0, -1, 0))
for i in range(9): x = FX - .84 + i * .21; G.box((x, .015, z1 + .19), (.2, .03, .4), 'stone', bevel=.006, jit=1)      # hearth slabs
for i in range(13):        # soldier course over the opening
    x = FX - .52 + i * .0867; G.box((x, oh + .098, z1 + .006), (.078, .19, .03), 'brick', bevel=.005, tile=.9, jit=1)
G.box((FX, TOP + .03, ZB + .25), (2.06, .062, .53), 'wood', bevel=.012, along=0); G.box((FX, TOP - .028, ZB + .235), (1.94, .055, .49), 'wood', bevel=.016, along=0)
for s in (-1, 1): G.box((FX + s * .8, TOP - .16, z1 + .035), (.11, .22, .075), 'wood', bevel=.02, along=1); G.box((FX + s * .8, TOP - .29, z1 + .02), (.085, .06, .045), 'wood', bevel=.015, along=1)
MT = TOP + .061            # mantel top
for x in (-.26, -.13, 0, .13, .26): G.box((FX + x, .13, ZB + .27), (.018, .018, .3), 'iron')       # grate
for z in (.14, .4): G.box((FX, .12, ZB + z), (.62, .02, .02), 'iron'); [G.box((FX + s * .29, .07, ZB + z), (.022, .1, .022), 'iron') for s in (-1, 1)]
for x in (-.29, -.1, .1, .29): G.box((FX + x, .19, ZB + .42), (.014, .15, .014), 'iron')
G.box((FX, .26, ZB + .42), (.62, .014, .014), 'iron')
def log(g, a, b, r, seg=12):
    a, b = Vector(a), Vector(b); g.cyl(a, b, r, 'bark', seg, r * .93, cap=False, noise_=.22, tile=.35); d = (b - a).normalized(); u = d.cross(Vector((0, 1, .01))).normalized(); w = d.cross(u)
    for e, s, q in ((a, -1, r), (b, 1, r * .93)): P = [e + d * s * .002 + (u * math.cos(k / seg * 6.2832) + w * math.sin(k / seg * 6.2832)) * q * .98 for k in range(seg)]; g.poly(P, 'lath', [(.5 + .12 * math.cos(k), .5 + .12 * math.sin(k)) for k in range(seg)], n=d * s)
log(G, (FX - .27, .195, ZB + .2), (FX + .25, .205, ZB + .23), .058); log(G, (FX - .24, .2, ZB + .34), (FX + .28, .19, ZB + .31), .052); log(G, (FX - .22, .295, ZB + .22), (FX + .2, .28, ZB + .33), .05)
empty('fire_at', (FX, .3, ZB + .28))
# ---------------- behind the hole: a dim hallway
hx0, hx1, hz = 1.0, 3.7, -5.95
W.poly([(hx0, 0, ZB), (hx1, 0, ZB), (hx1, 0, hz), (hx0, 0, hz)], 'floor', n=(0, 1, 0))
for P, n in (([(hx0, 0, hz), (hx1, 0, hz), (hx1, 2.7, hz), (hx0, 2.7, hz)], (0, 0, 1)), ([(hx0, 0, ZB - .15), (hx0, 0, hz), (hx0, 2.7, hz), (hx0, 2.7, ZB - .15)], (1, 0, 0)), ([(hx1, 0, ZB - .15), (hx1, 0, hz), (hx1, 2.7, hz), (hx1, 2.7, ZB - .15)], (-1, 0, 0)), ([(hx0, 2.7, ZB - .15), (hx1, 2.7, ZB - .15), (hx1, 2.7, hz), (hx0, 2.7, hz)], (0, -1, 0))): W.poly(P, 'hall', n=n)
hh = ragged(.05, .05, 8, 0); sheet(W, [(hx0, 0)] + hh + [(hx1, 0), (hx1, 2.7), (hx0, 2.7)], ZB - .15, 'hall', n=(0, 0, -1))
G.box((2.0, 1.72, hz + .012), (.95, .11, .024), 'wood', bevel=.006, along=0)
for x in (1.65, 2.0, 2.35): G.cyl((x, 1.72, hz + .02), (x, 1.76, hz + .11), .009, 'brass', 8); G.cyl((x, 1.755, hz + .105), (x, 1.775, hz + .115), .02, 'brass', 10)
G.box(((hx0 + hx1) / 2, .07, hz + .01), (hx1 - hx0, .14, .02), 'trim', bevel=.006)
# broken door frame, still hanging on
def spl(x, y, z, w, d, h, r, up=1): G.poly([(x - w / 2, y, z), (x + w / 2, y, z), (x + r, y + up * h, z)], 'lath', n=(0, 0, 1)); G.poly([(x - w / 2, y, z - d), (x + w / 2, y, z - d), (x + r, y + up * h, z - d)], 'lath', n=(0, 0, -1)); G.poly([(x + w / 2, y, z), (x + w / 2, y, z - d), (x + r, y + up * h, z - d), (x + r, y + up * h, z)], 'lath'); G.poly([(x - w / 2, y, z), (x - w / 2, y, z - d), (x + r, y + up * h, z - d), (x + r, y + up * h, z)], 'lath')
G.box((1.215, .72, ZB + .055), (.095, 1.45, .03), 'trim', rot=(2, 0, 5.5), bevel=.006); G.box((1.10, 1.62, ZB + .05), (.095, .42, .03), 'trim', rot=(3, 0, 24), bevel=.006)
for k in range(5): spl(1.145 + k * .02 - .035, 1.435, ZB + .07, .022, .02, random.uniform(.05, .17), random.uniform(-.02, .02))
G.box((2.66, 2.43, ZB + .06), (1.35, .1, .03), 'trim', rot=(4, 2, -13), bevel=.006); G.box((3.335, 1.07, ZB + .03), (.095, 2.14, .035), 'trim', rot=(0, 0, -.8), bevel=.006)
for k in range(4): G.box((1.995 - random.uniform(.0, .06), 2.55 + k * .021, ZB + .06), (random.uniform(.05, .15), .018, .02), 'lath', rot=(4, 2, -13 + random.uniform(-6, 6)), along=0)
for y in (.32, 2.0): G.box((3.30, y, ZB + .052), (.03, .09, .012), 'brass', bevel=.002)
# rubble at the sides
for i in range(46):
    s = random.random() < .55; x = random.gauss(1.2, .13) if s else random.gauss(3.36, .09); z = ZB + .16 + abs(random.gauss(0, .2)); r = random.uniform(.012, .055)
    if 1.42 < x < 3.2 or x > 3.62: continue
    if random.random() < .72: G.box((x, r * .28, z), (r * 1.6, r * .5, r * 1.2), 'plaster', rot=(random.uniform(-9, 9), random.uniform(0, 180), random.uniform(-9, 9)), bevel=r * .12, jit=1)
    else: G.box((x, .008, z), (random.uniform(.06, .2), .007, .025), 'lath', rot=(0, random.uniform(0, 180), random.uniform(0, 4)), along=0)
# rug: thin, real edge, a little wavy
R = Geo(); nx, nz = 32, 22; rx, rz, rw, rd = .1, .5, 3.5, 2.5
def rp(i, j):
    u, v = i / nx, j / nz; e = min(u, 1 - u, v, 1 - v); x = rx + (u - .5) * rw + .014 * noise.noise(Vector((v * 6, 3 if u < .5 else 8, 0))) * (abs(u - .5) * 2) ** 3; z = rz + (v - .5) * rd + .014 * noise.noise(Vector((u * 7, 1 if v < .5 else 5, 0))) * (abs(v - .5) * 2) ** 3
    return Vector((x, .011 + max(0, .012 * noise.noise(Vector((u * 7, v * 6, 2)))) * (e < .09) * (1 - e / .09), z))
for i in range(nx):
    for j in range(nz): q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; R.poly([rp(*c) for c in q], 'rug', [(a / nx, 1 - b / nz) for a, b in q], n=(0, 1, 0))
edge = [(i, 0) for i in range(nx)] + [(nx, j) for j in range(nz)] + [(i, nz) for i in range(nx, 0, -1)] + [(0, j) for j in range(nz, 0, -1)]
for a, b in zip(edge, edge[1:] + edge[:1]): A, B = rp(*a), rp(*b); uv = lambda c: (c[0] / nx, 1 - c[1] / nz); R.poly([A, B, Vector((B.x, 0, B.z)), Vector((A.x, 0, A.z))], 'rug', [uv(a), uv(b), uv(b), uv(a)], n=((A + B) / 2 - Vector((rx, 0, rz))))
STAT = [W.done('shell_floor', ('floor',)), W.done('shell_walls', ('paper',)), W.done('shell_sage', ('sage',)), W.done('shell_ceiling', ('ceiling',)), W.done('shell_hall', ('hall', 'trim')), R.done('shell_rug'),
        G.done('shell_panels', ('sage',)), G.done('shell_brick', ('brick',)), G.done('shell_soot', ('soot',)), G.done('shell_wood', ('wood', 'beam')), G.done('shell_trim', ('trim', 'ceiling')), G.done('shell_hole', ('plaster', 'lath', 'paper', 'stone', 'bark')), G.done('shell_dark', ('iron', 'cavity', 'crack')), G.done('shell_brass', ('brass', 'band')), G.done('shell_curtains', ('curtain',), 80)]
for o in STAT: o['grp'] = 'shell'
# ---------------- movers modelled here
K = Geo(); hx, hy = 3.315, 2.08; dw, dh, dt = .92, 2.03, .038          # door leaf, modelled closed (runs to -x from its hinge)
K.box((hx - dw / 2, hy - dh / 2 + .1, 0), (dw, dh, dt), 'trim', bevel=.004)
for sx in (-1, 1):
    for y, h in ((hy - .52, .82), (hy - 1.42, .78)):
        c = (hx - dw / 2 + sx * .205, y, 0)
        for f in (-1, 1): K.box((c[0], y, f * (dt / 2 + .003)), (.29, h, .012), 'trim', bevel=.005); K.box((c[0], y, f * (dt / 2 + .008)), (.2, h - .09, .012), 'trim', bevel=.006)
for f in (-1, 1): K.cyl((hx - dw + .07, hy - .98, f * dt / 2), (hx - dw + .07, hy - .98, f * (dt / 2 + .045)), .011, 'brass', 10); K.cyl((hx - dw + .07, hy - .98, f * (dt / 2 + .035)), (hx - dw + .07, hy - .98, f * (dt / 2 + .07)), .027, 'brass', 16, .022)
for y in (hy, hy - 1.68): K.box((hx - .015, y, dt / 2), (.05, .09, .01), 'brass', bevel=.002)
o = K.done('door_leaf', origin=(hx, hy, 0)); put(o, 'door_leaf', (hx + .02, hy, ZB + .085), ry=97, rx=0); o.matrix_basis = Matrix.Translation(V(hx + .02, hy, ZB + .085)) @ Matrix.Rotation(math.radians(88), 4, 'Z') @ Matrix.Rotation(math.radians(4.5), 4, 'Y')
K = Geo(); K.box((0, 0, .004), (.085, .125, .008), 'plastic', bevel=.003); [K.cyl((0, y, .007), (0, y, .0095), .004, 'brass', 8) for y in (-.048, .048)]; o = K.done('switch'); put(o, 'switch', (X, 1.2, -2.2), -90)
K = Geo(); K.box((0, .006, .012), (.014, .03, .014), 'plastic', rot=(-28, 0, 0), bevel=.003); child(K.done('switch_toggle'), 'switch_toggle', o)
def stocking(i, x, mat, s, rz):
    K = Geo(); path = [(0, -.012), (0, -.09), (0, -.17), (.003, -.24), (.018, -.297), (.062, -.33), (.115, -.338), (.155, -.336)]; rad = [.056, .054, .05, .05, .062, .055, .049, .03]; seg = 18; P = []; T = []
    from mathutils.geometry import interpolate_bezier
    n = 26; pts = [Vector((*p, 0)) for p in path]
    def at(t): t *= len(pts) - 1; k = min(int(t), len(pts) - 2); f = t - k; a, b, c, d = pts[max(k - 1, 0)], pts[k], pts[k + 1], pts[min(k + 2, len(pts) - 1)]; r = np.interp(t, range(len(rad)), rad); return .5 * ((2 * b) + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3), r
    for j in range(n + 1): p, r = at(j / n); q = at(min(1, j / n + .02))[0] - at(max(0, j / n - .02))[0]; q.normalize(); u = Vector((-q.y, q.x, 0)); P.append([p + u * math.cos(k / seg * 6.2832) * r + Vector((0, 0, 1)) * math.sin(k / seg * 6.2832) * r * .5 * (1 + .1 * noise.noise(Vector((j * .4, k * .5, i)))) for k in range(seg)])
    for j in range(n):
        for k in range(seg):
            q = (k + 1) % seg; m = 'knit_cream' if j >= n - 4 or 13 <= j <= 14 else mat; c = (P[j][k] + P[j][q] + P[j + 1][k] + P[j + 1][q]) / 4; K.poly([P[j][k], P[j + 1][k], P[j + 1][q], P[j][q]], m, [(a / seg * 1.5, -b / n * 1.8) for a, b in ((k, j), (k, j + 1), (k + 1, j + 1), (k + 1, j))])
    K.poly(P[n], 'knit_cream')
    for y0, y1, a, b in ((-.0, -.075, 1.18, 1.22),):       # turned-down cuff
        A = [[Vector((v.x * a * (1 + .02 * math.sin(k * 3)), y, v.z * (a + .1))) for k, v in enumerate(P[0])] for y in (.004, -.01, -.06, -.075)]
        for r, t in ((0, 1.), (3, .97)): A[r] = [Vector((v.x * .93, v.y, v.z * .93)) for v in A[r]]
        for j in range(3):
            for k in range(seg): q = (k + 1) % seg; K.poly([A[j][k], A[j + 1][k], A[j + 1][q], A[j][q]], 'knit_cream', [(a_ / seg * 1.6, -b_ * .1) for a_, b_ in ((k, j), (k, j + 1), (k + 1, j + 1), (k + 1, j))])
        K.poly([Vector((v.x, -.004, v.z)) for v in A[0]], 'cavity')
    K.cyl((-.045, .0, 0), (-.03, .04, .0), .0035, 'knit_cream', 6); K.cyl((-.03, .04, 0), (-.02, .0, 0), .0035, 'knit_cream', 6); o = K.done(f'stocking_{i}', smooth=75, fix=True); scale(o, s); shift(o, (.03 * s, -.036 * s, 0)); put(o, f'stocking_{i}', (x, TOP + .015, ZB + .56), rz=rz); return o
stocking(1, FX - .62, 'knit_red', 1.15, 2); stocking(2, FX + .56, 'knit_green', 1.05, -2.5); stocking(3, FX + .8, 'knit_red', .95, 1.5)
for x in (FX - .62, FX + .56, FX + .8): pass
# ---------------- Poly Haven movers
def one(a, name, pos, ry=0, s=1., tris=2500, on_base=True, **k):
    o = ph(a, name, tris=tris, **k)['main']
    if s != 1: scale(o, s)
    if on_base: base(o)
    return put(o, name, pos, ry)
sofa = one('sofa_03', 'sofa', (-3.2, 0, 1.35), 70, .85, 6000); one('ArmChair_01', 'armchair', (3.35, 0, .75), -60, 1, 4600); one('Rockingchair_01', 'rocker', (3.4, 0, 2.6), -120, 1, 4500); one('Ottoman_01', 'ottoman', (1.75, 0, 1.9), 15, .82, 2000)
one('coffee_table_round_01', 'table', (.1, 0, .35), 0, (1 / 1.3, 1 / 1.3, .42 / .49), 2200); TY = .42
def ts(p): return lambda n: n.replace('tea_set_01_', '').startswith(p)
TS = 1.45
one('tea_set_01', 'teapot', (-.1, TY, .22), 60, TS, 2600, node=ts('teapot_01')); one('tea_set_01', 'cup_1', (.33, TY, .1), 30, TS, 1000, node=ts('cup_small_01')); one('tea_set_01', 'cup_2', (-.22, TY, .58), 200, TS, 1000, node=ts('cup_small_02')); one('tea_set_01', 'plate', (.22, TY, .5), 0, 1.5, 700, node=ts('plate_large_circular'))
for i, (x, y, z, ry, rz) in enumerate(((.20, .012, .46, 20, 0), (.25, .012, .57, 38, 0), (.215, .078, .51, -60, 4))): o = one('croissant', f'croissant_{i+1}', (x, TY + y, z), ry, 1.2, 1000); o.matrix_basis = Matrix.Translation(V(x, TY + y, z)) @ Matrix.Rotation(math.radians(ry), 4, 'Z') @ Matrix.Rotation(math.radians(rz), 4, 'Y')
one('side_table_01', 'sidetable', (-3.75, 0, 2.75), 90, 1, 1200)
lp = ph('vintage_oil_lamp', 'lamp', key=lambda a, b, m, n: None if 'glass' in m or 'flame' in m else 'main', tris=2600)['main']; scale(lp, 1.15); base(lp); put(lp, 'lamp', (-3.75, .548, 2.75), 25)
K = Geo(); seg = 40; prof = [(.232, .40), (.150, .665)]                         # a pleated linen shade instead of the glass chimney
for r_ in (0, 1):
    for k in range(seg * 2):
        def q(k, j): a = k / (seg * 2) * 6.28319; r = prof[j][0] * (1 + (.012 if k % 2 else -.012)) - r_ * .003; return Vector((math.cos(a) * r, prof[j][1], math.sin(a) * r))
        A = [q(k, 0), q(k + 1, 0), q(k + 1, 1), q(k, 1)]; c = (A[0] + A[2]) / 2; K.poly(A, 'shade', [(k / 30, 0), ((k + 1) / 30, 0), ((k + 1) / 30, .6), (k / 30, .6)], n=(c.x, 0, c.z) if r_ == 0 else (-c.x, 0, -c.z))
child(K.done('lamp_glow', smooth=60), 'lamp_glow', lp)
DS = .86; one('vintage_wooden_drawer_01', 'drawers', (3.79, 0, -.75), -75, DS, 3600); dh_ = 1.09 * DS
tv = ph('Television_01', 'tv', tris=1900)['main']; base(tv); a_, b_ = bb(tv); put(tv, 'tv', (3.80, dh_, -.78), -75, 0, 0)
K = Geo(); x0, x1, y0, y1 = -.248, .117, .123, .395; n = 12                      # the tube's bulge as its own unlit sheet; tv mesh y centre moved by base()
yo = .023                                                                       # (−.212..+.258)/2
for i in range(n):
    for j in range(8):
        def q(i, j): u, v = i / n, j / 8; return Vector((x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, .188 + yo + .008 * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2)))
        c = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; K.poly([q(*e) for e in c], 'tv_screen', [(a / n, b / 8) for a, b in c], n=(0, 0, 1))
child(K.done('tv_screen', smooth=80), 'tv_screen', tv)
ck = ph('vintage_grandfather_clock_01', 'clock', key=lambda a, b, m, n: None if 'glass' in m else ('hour' if 'Hour' in n else 'minute' if 'Minute' in n else 'main'), tris=dict(main=5200, hour=80, minute=100)); cy = (-.238 + .188) / 2
for o in ck.values(): shift(o, (0, 0, cy))
c = put(ck['main'], 'clock', (3.95, 0, -2.95), -25); piv = (0, 1.732, .121 + cy); child(ck['hour'], 'hand_h', c, piv); child(ck['minute'], 'hand_m', c, piv)
K = Geo(); zf = .143 + cy                                                          # the trunk door has no window: give it one, with the pendulum in front of a dark case
K.box((0, .98, zf + .001), (.17, .66, .006), 'cavity')
for x in (-.092, .092): K.box((x, .98, zf + .012), (.02, .70, .03), 'wood', bevel=.005, along=1)
for y in (.64, 1.32): K.box((0, y, zf + .012), (.2, .02, .03), 'wood', bevel=.005, along=0)
o = K.done('cw'); tidy(o); w_ = o; w_.parent = None; sel([c, w_]); mb = c.matrix_basis.copy(); w_.matrix_basis = mb; bpy.context.view_layer.update(); bpy.context.view_layer.objects.active = c; bpy.ops.object.join()
K = Geo(); K.box((0, -.21, 0), (.008, .42, .003), 'brass'); K.cyl((0, -.45, -.004), (0, -.45, .005), .058, 'brass', 28); K.cyl((0, -.45, .005), (0, -.45, .009), .05, 'brass', 28, .03); o = K.done('pendulum', origin=None); child(o, 'pendulum', c, (0, 0, 0)); o.matrix_basis = Matrix.Translation(V(0, 1.29, zf + .012))
one('wooden_bookshelf_worn', 'shelf', (.45, 0, -3.09), 0, 1, 4200)
# ---------------- books: 14 movers of three, on four boards of the bookcase
with bpy.data.libraries.load(f'{BUILD}/books.blend') as (a, b): b.objects = a.objects
BK = sorted(b.objects, key=lambda o: o.name); bm_ = BK[0].data.materials[0]; nt = bm_.node_tree; n = nt.nodes.new('ShaderNodeTexImage'); n.image = img(f'{TEX}/books_diff.png'); nt.links.new(n.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = .6
order = [random.randrange(16) for _ in range(60)]; k = 0; SHX, SHZ = .45, -3.09; bi = 0
for board, xs in ((1.283, (-.6, -.33, .06, .34)), (.963, (-.6, -.12, .36)), (.673, (-.59, -.36, .12, .36)), (.393, (-.55, .02, .3))):
    for x0 in xs:
        L = []; x = 0; bs = 1.0 if board != 1.283 else 1.22
        for j in range(4):
            o = BK[order[k]].copy(); o.data = o.data.copy(); sc.collection.objects.link(o); k += 1; a, b_ = bb(o); s = bs * random.uniform(.96, 1.1); xf(o, Matrix.Translation(-Vector(((a[0] + b_[0]) / 2, (a[1] + b_[1]) / 2, a[2])))); scale(o, (s * 1.25, s, s)); w = (b_[0] - a[0]) * s * 1.25
            if j == 3 and random.random() < .45: turn(o, 'z', -random.uniform(3, 7)); a2, b2 = bb(o); xf(o, Matrix.Translation(Vector((x - a2[0], 0, -a2[2])))); w = b2[0] - a2[0]
            else: xf(o, Matrix.Translation(Vector((x + w / 2, random.uniform(-.012, .012), 0))))
            x += w + .0015; L.append(o)
        o = join(L); tidy(o); base(o); bi += 1; put(o, f'book_{bi:02d}', (SHX + x0 + x / 2, board, SHZ + .07 + random.uniform(-.03, .03)))
for o in BK: bpy.data.objects.remove(o)
# ---------------- mantel, walls
one('mantel_clock_01', 'mantelclock', (FX + .02, MT, ZB + .24), 0, 1.35, 3200, key=lambda a, b, m, n: None if 'glass' in m else 'main')
def cd(which): return dict(node=lambda n: n.startswith('brass_candleholder_0' + which), key=lambda a, b, m, n: None if 'flame' in m else 'main')
one('brass_candleholders', 'candle_1', (FX - .62, MT, ZB + .25), 8, 1.1, 3400, **cd('2')); one('brass_candleholders', 'candle_2', (FX + .66, MT, ZB + .25), 0, 1.15, 1500, **cd('1'))
MS = 1.42; mi = ph('ornate_mirror_01', 'mirror', key=lambda a, b, m, n: 'glass' if b[1] - a[1] < .002 and b[0] - a[0] > .4 and a[1] < -.0052 else (None if b[0] - a[0] > .4 and b[1] - a[1] < .002 else 'main'), tris=dict(main=3000, glass=200))
for o in mi.values(): scale(o, MS); shift(o, (0, -.333 * MS, 0))
m_ = put(mi['main'], 'mirror', (FX, 2.45, ZB + .012), 0, rx=0); surf('mirror_glass', 1, .04, col=(.86, .86, .84), metal=1.)
if 'glass' in mi: g_ = mi['glass']; g_.data.materials.clear(); g_.data.materials.append(MATS['mirror_glass']); child(g_, 'mirror_glass', m_)
def frame(i, a, pos, ry, s, tris, art, drop=lambda m: False, rot=0, tilt=1.5):
    P = ph(a, f'frame_{i}', key=lambda mn, mx, m, n: None if 'glass' in m or drop(m) else ('art' if art(m, n) else 'main'), tris=dict(main=tris, art=400))
    for o in P.values(): scale(o, s); (turn(o, 'z', rot) if rot else None)
    a_, b_ = bb(P['main']); c = Vector(((a_[0] + b_[0]) / 2, b_[1], b_[2]))
    for o in P.values(): xf(o, Matrix.Translation(-c))
    f = put(P['main'], f'frame_{i}', pos, ry, rx=tilt); q = P['art']; planar(q); m = bpy.data.materials.new(f'art_{i}'); m.use_nodes = True; q.data.materials.clear(); q.data.materials.append(m); nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .8; pic = f"{ROOT}/art/raw/art-{ART[i - 1]}.png"
    if os.path.exists(pic): n = nt.nodes.new('ShaderNodeTexImage'); n.image = img(pic); nt.links.new(n.outputs[0], b.inputs['Base Color'])
    child(q, f'art_{i}', f); return f
ART = ['linda', 'toast', 'granny', 'moon']; cv = lambda m, n: 'canvas' in m or 'artwork' in m
frame(1, 'fancy_picture_frame_02', (-X + .012, 2.36, 1.6), 90, 1.3, 4400, cv); frame(2, 'hanging_picture_frame_01', (X - .012, 2.3, .6), -90, .95, 700, cv); frame(3, 'hanging_picture_frame_03', (.45, 2.56, ZB + .012), 0, 1.0, 3200, cv, tilt=2.5); frame(4, 'fancy_picture_frame_01', (X - .012, 2.38, 2.4), -90, 1.35, 900, cv, rot=90)
# ---------------- plants, basket, pillows
pp = ph('potted_plant_02', 'plant', key=lambda a, b, m, n: 'leaves' if 'leaves' in n else ('dirt' if 'dirt' in n else 'pot'), tris=dict(leaves=5200, dirt=300, pot=900))
bpy.data.objects.remove(pp['dirt']); K = Geo(); surf('soil', .3, .95, tex='bark'); P = [Vector((math.cos(k / 20 * 6.2832) * .195, .315, math.sin(k / 20 * 6.2832) * .195)) for k in range(20)]
for k in range(20): K.poly([Vector((0, .33, 0)), P[k], P[(k + 1) % 20]], 'soil', n=(0, 1, 0))
L = [pp['pot'], pp['leaves'], K.done('soil_')]; o = join(L); o['grp'] = 'mover'; put(o, 'plant', (-3.98, 0, .33), 200)
one('potted_plant_04', 'potted', (-X - .02, WY0, -.42), 40, .95, 2600)
bs = ph('wicker_basket_01', 'basket', tris=6500)['main']; scale(bs, (1.15, 1.15, 1.7)); base(bs); K = Geo(); log(K, (-.19, .1, -.035), (.20, .115, -.055), .052, 11); log(K, (-.2, .115, .062), (.185, .1, .05), .046, 11); log(K, (-.17, .185, .01), (.2, .2, -.02), .044, 11); o = join([bs, K.done('blog')]); put(o, 'basket', (-.17, 0, -2.6), 24)
pl = ph('throw_pillows_01', 'pillow', key=lambda a, b, m, n: 'b' if 'pillow02' in n else 'a', tris=3000); bpy.context.view_layer.update()
def on(o, x, y, z):
    """three-space point -> height of o's surface under it"""
    M = o.matrix_basis.inverted(); h, p, _, _ = o.ray_cast(M @ V(x, y, z), M.to_3x3() @ Vector((0, 0, -1))); return (o.matrix_basis @ p).z if h else 0
def sl(x, z): p = sofa.matrix_basis @ Vector((x, -z, 0)); return p.x, -p.y
for i, (k, lx, lz, ry) in enumerate((('a', -.66, .10, 22), ('b', .52, .13, -8))):
    o = pl[k]; base(o); scale(o, .82); x, z = sl(lx, lz); y = min(on(sofa, x, .55, z), .5); turn(o, 'x', -10); a_, b_ = bb(o); xf(o, Matrix.Translation(Vector((0, 0, -a_[2])))); put(o, f'pillow_{i + 1}', (x, y - .012, z), 70 + ry); print('pillow seat', round(y, 3))
# ---------------- chandelier
CS = 1.1; ch = ph('Chandelier_02', 'chandelier', key=lambda a, b, m, n: 'glow' if 'bulb' in m or (a[2] > .22 and b[2] < .36 and b[0] - a[0] > .1) else 'main', tris=dict(main=5400, glow=1700))
for o in ch.values(): xf(o, Matrix.Translation(Vector((0, 0, -.906)))); scale(o, CS)
c = put(ch['main'], 'chandelier', (0, H, .3), 12); gl = child(ch['glow'], 'chandelier_glow', c)
bm = bmesh.new(); bm.from_mesh(gl.data); SH = []
for L in comps(bm):
    P = np.array([v.co for f in L for v in f.verts])
    if P[:, 0].max() - P[:, 0].min() > .1: q = c.matrix_basis @ Vector((P.min(0) + P.max(0)) / 2); SH.append((q.x, q.y, q.z))
bm.free(); print('shades', len(SH), min(v.z for v in [c.matrix_basis @ Vector(p) for p in c.bound_box])); sc['shades'] = [list(map(float, p)) for p in SH]
# ---------------- the tree: trunk and folded twig cards from the fir atlas, in a bucket
TX, TZ, TH = -3.45, -2.45, 2.3; rnd = random.Random(3)
bk = ph('wooden_bucket_01', 'bucket', tris=1800, node=lambda n: 'handle' not in n)['main']; scale(bk, (1.12, 1.12, .98)); base(bk)
K = Geo(); K.cyl((0, .1, 0), (.012, 1.2, .006), .034, 'bark', 9, .022, cap=False); K.cyl((.012, 1.2, .006), (0, TH - .06, 0), .022, 'bark', 8, .006, cap=False)
P = [Vector((math.cos(k / 18 * 6.2832) * .17, .295 + rnd.uniform(-.008, .008), math.sin(k / 18 * 6.2832) * .17)) for k in range(18)]
for k in range(18): K.poly([Vector((0, .325, 0)), P[k], P[(k + 1) % 18]], 'soil', n=(0, 1, 0))
F = Geo(); NO = []; TIP = []
def card(p, d, up, s, w=None):
    """a twig: base p, direction d; two halves folded a little along the spine, tip drooping"""
    d = d.normalized(); q = d.cross(up).normalized(); n = q.cross(d).normalized(); a = rnd.randrange(2); w = w or s * .96; u0 = a * .5 + .006; R = []
    for i, t in enumerate((0, .52, 1)): c = p + d * s * t + Vector((0, -1, 0)) * s * .16 * t * t; R.append([(c - q * w / 2 - n * w * .11, (u0, t)), (c, (u0 + .244, t)), (c + q * w / 2 - n * w * .11, (u0 + .488, t))])
    fl = rnd.random() < .5
    for i in range(2):
        for j in range(2): A = [R[i][j], R[i][j + 1], R[i + 1][j + 1], R[i + 1][j]]; F.poly([x[0] for x in A], 'fir', [((2 * u0 + .488 - x[1][0]) if fl else x[1][0], .004 + x[1][1] * .992) for x in A], n=n)
    TIP.append(tuple(p + d * s * .86 + Vector((0, -.12 * s, 0))))
y = .44; ring_ = 0; UP = Vector((0, 1, 0)); BR = []
def radius(y): t = (y - .4) / (TH - .4); return (.80 * (1 - t) ** .82 + .05) * (1 if t > .06 else .93)
while y < TH - .12:
    n = max(6, round(11 * (1 - (y - .4) / 2.1) + 4)); ph0 = ring_ * 2.4
    for i in range(n):
        a = ph0 + i / n * 6.2832 + rnd.uniform(-.2, .2); L = radius(y) * rnd.uniform(.84, 1.1); yy = y + rnd.uniform(-.035, .035); t = (y - .4) / (TH - .4); el = -.24 + .8 * t + rnd.uniform(-.08, .08); d = Vector((math.cos(a) * math.cos(el), math.sin(el), math.sin(a) * math.cos(el))); o_ = Vector((0, yy, 0)); BR.append((o_, d, L)); m = max(1, round(L / .115))
        for j in range(m):
            f = (j + .7) / m; p = o_ + d * L * f + Vector((0, -.12 * L * f * f, 0)); s = .29 * (1.12 - .34 * f) * (.72 + .28 * (1 - t))
            for sgn in (-1, 1):
                b = d.copy(); b.rotate(Matrix.Rotation(sgn * rnd.uniform(.62, 1.02), 3, UP)); b.y += rnd.uniform(-.14, .1); card(p, b, UP + Vector((rnd.uniform(-.35, .35), 0, rnd.uniform(-.35, .35))), s * rnd.uniform(.85, 1.1))
            if j % 2: card(p, d + Vector((0, rnd.uniform(.1, .5), 0)), UP, s * .8)
        card(o_ + d * (L - .13) + Vector((0, -.12 * L, 0)), d, UP, .25 * (.75 + .25 * (1 - t)))
        K.cyl(o_, o_ + d * L * .8 + Vector((0, -.08 * L, 0)), .008 * (1 - t) + .004, 'bark', 4, .003, cap=False)
    y += (.094 if y < 1.35 else .07) + .02 * rnd.random(); ring_ += 1
for a in range(5): card(Vector((0, TH - .24, 0)), Vector((math.cos(a * 1.26) * .42, 1, math.sin(a * 1.26) * .42)), Vector((math.cos(a * 1.26), .1, math.sin(a * 1.26))), .22)
tr = K.done('tw'); tr['grp'] = 'mover'; t_ = join([bk, tr]); put(t_, 'tree', (TX, 0, TZ)); fo = F.done('tree_needles', smooth=180); child(fo, 'tree_needles', t_)
# soft normals: outward from the trunk, so cards don't flicker light/dark
me = fo.data; no = []
for v in me.vertices: v.co.x = max(v.co.x, -X + .025 - TX); v.co.y = min(v.co.y, -(ZB + .03) + TZ); v.co.z = max(v.co.z, .1)
for v in me.vertices: q = Vector((v.co.x, v.co.y, (v.co.z - .9) * .35 + .22)); no.append(tuple(q.normalized()))
me.normals_split_custom_set_from_vertices(no); print('tree tris', ntri(fo), ntri(t_))
# fairy lights on a spiral of outer tips; baubles hang a little lower
pool = [Vector(p) for p in TIP if math.hypot(p[0], p[2]) > radius(p[1]) * .72]; bulbs = []
for i in range(60):
    f = (i + .5) / 60; yb = .5 + 1.66 * (1 - (1 - f) ** .5) / 1.0 * .98; a = i * 2.399963; tgt = Vector((math.cos(a) * radius(yb), yb, math.sin(a) * radius(yb))); p = min(pool, key=lambda q: (q - tgt).length + .5 * sum(max(0, .16 - (q - b).length) for b in bulbs)); bulbs.append(p); empty(f'bulb_{i:02d}', p, t_)
bl = []
for i in range(16):
    f = (i + .5) / 16; yb = .56 + 1.4 * (1 - (1 - f) ** .5); a = i * 2.399963 + 1.1; tgt = Vector((math.cos(a) * radius(yb), yb, math.sin(a) * radius(yb))); p = min(pool, key=lambda q: (q - tgt).length + sum(max(0, .12 - (q - b).length) for b in bulbs) + sum(max(0, .3 - (q - b).length) for b in bl)); bl.append(p); empty(f'bauble_{i:02d}', p + Vector((0, -.035, 0)), t_)
empty('star_at', (0, TH + .02, 0), t_)
# ---------------- previews only: Linda's stand-in, flames, bulbs, a night outside
def tmp(o, name): o.name = name; o['grp'] = 'tmp'; return o
surf('t_linda', 1, .8, col=(.62, .6, .58)); surf('t_bulb', 1, .5, col=(1, .6, .25), emit=28, ecol=(1, .5, .16)); surf('t_flame', 1, 1, col=(0, 0, 0), emit=16, ecol=(1, .3, .05)); surf('t_red', 1, .25, col=(.35, .02, .02)); surf('t_gold', 1, .25, col=(.7, .42, .12), metal=1.)
def ball(p, r, mat, name, n=2):
    me = bpy.data.meshes.new(name); b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=n, radius=1); [setattr(f, 'smooth', True) for f in b.faces]; b.to_mesh(me); b.free(); me.materials.append(MATS[mat]); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); o.matrix_basis = Matrix.Translation(V(p)) @ Matrix.Diagonal((r[0], r[2], r[1], 1)); return tmp(o, name)
ball((2.3, 1.08, -3.5), (.93, 1.08, 1.05), 't_linda', 't_body', 4); ball((2.3, 1.5, -2.5), (.5, .52, .45), 't_linda', 't_head', 4)
for s in (-1, 1): ball((2.3 + s * .62, 1.55, -2.62), (.36, .42, .05), 't_linda', 't_ear', 3); ball((2.3 + s * .42, .4, -2.75), (.2, .42, .2), 't_linda', 't_leg', 3)
T3 = Vector((TX, 0, TZ))
for i, p in enumerate(bulbs): ball(T3 + p, (.011, .017, .011), 't_bulb', f't_b{i}', 1)
for i, p in enumerate(bl): ball(T3 + p + Vector((0, -.07, 0)), (.036,) * 3, ('t_red', 't_gold')[i % 2], f't_u{i}', 3)
for i in range(7): ball((FX - .2 + i * .066 + random.uniform(-.02, .02), .36 + .05 * (i % 3), ZB + .27 + random.uniform(-.05, .05)), (.035, .1 + .035 * (i % 3), .025), 't_flame', f't_f{i}', 2)
sc['bulbs'] = [list(map(float, V(T3 + p))) for p in bulbs]
# ---------------- report and save
for i in range(1, 15):
    o = next(o for o in bpy.data.objects if o.name.startswith(f'book_{i:02d}') and o.get('grp') == 'mover')
    if f'book_{i:02d}' in bpy.data.objects and bpy.data.objects[f'book_{i:02d}'] != o: bpy.data.objects[f'book_{i:02d}'].name = 'old'
    o.name = f'book_{i:02d}'
bpy.context.view_layer.update(); tot = 0
for o in sorted(bpy.data.objects, key=lambda o: o.name):
    if o.type == 'MESH' and o.get('grp') in ('shell', 'mover', 'part', 'view'):
        t = ntri(o); tot += t; P = [o.matrix_world @ Vector(c) for c in o.bound_box]; q = [three(p) for p in P]; mn = [min(v[i] for v in q) for i in range(3)]; mx = [max(v[i] for v in q) for i in range(3)]; w = '' if o['grp'] == 'shell' or (mn[0] > -4.42 and mx[0] < 4.42 and mn[2] > -3.42 and mn[1] > -.004) else '  <-- pokes out'; print('OBJ', o['grp'], o.name, t, [round(v, 2) for v in mn], [round(v, 2) for v in mx], w)
print('TOTAL tris', tot); bpy.ops.wm.save_as_mainfile(filepath=f'{BUILD}/scene.blend')
