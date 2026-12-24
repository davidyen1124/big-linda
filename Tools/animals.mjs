// Sculpts the picture-book animals (signed-distance shapes) into public/m/animals.bin. Metres, y up, facing +z, standing on y=0.
// A character = parts. `body` bends in the shader (head weight, tail weight); the others are rigid and hang on the head or the body.
import fs from 'node:fs'
import { ell, sph, cap, box, torus, smin, uni, sub, rot, mesh, ss, pack, hypot, flipX, grow } from './sdf.mjs'
const { min, max, abs, sin, cos, PI, atan2 } = Math
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255]
const only = process.argv[2]

/** Meshes one shape. o: {b: bounds, h: voxel, err, a,b2,c: colours, f:[field0, field1] (metres, >0 = painted), w:(x,y,z)=>[head, tail], meta} */
function part(name, f, bounds, o = {}) {
  const q = o.f && ((x, y, z) => [0, 1].map((k) => (o.f[k] ? max(-0.25, min(0.25, o.f[k](x, y, z) * 5)) : 0)))
  const m = mesh(f, bounds, o.h ?? 0.014, o.err ?? 0.0009, 0, q)
  const n = m.n, A = hex(o.a ?? '#ffffff'), B = hex(o.b ?? o.a ?? '#ffffff'), C = hex(o.c ?? o.a ?? '#ffffff')
  const a = [], b = [], c = [], fl = new Float32Array(n * 2).fill(-1), w = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) {
    const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2]
    a.push(...A); b.push(...B); c.push(...C)
    if (o.f) for (let k = 0; k < 2; k++) if (o.f[k]) fl[i * 2 + k] = max(-1, min(1, o.f[k](x, y, z) * 5))
    if (o.w) { const q = o.w(x, y, z); w[i * 2] = q[0]; w[i * 2 + 1] = q[1] ?? 0 }
  }
  return { name, pos: m.pos, nor: m.nor, idx: m.idx, a, b, c, f: fl, w, meta: { at: o.at ?? [0, 0, 0], on: o.on ?? 'head', glow: o.glow ?? 0 } }
}
/** Joins parts with the same behaviour into one draw call. */
function join(name, ...ps) {
  const n = ps.reduce((s, p) => s + p.pos.length / 3, 0)
  const o = { name, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), f: new Float32Array(n * 2), w: new Float32Array(n * 2), a: [], b: [], c: [], idx: [], meta: ps[0].meta }
  let k = 0
  for (const p of ps) {
    o.pos.set(p.pos, k * 3); o.nor.set(p.nor, k * 3); o.f.set(p.f, k * 2); o.w.set(p.w, k * 2)
    for (const c of ['a', 'b', 'c']) for (const v of p[c]) o[c].push(v)
    for (const i of p.idx) o.idx.push(i + k)
    k += p.pos.length / 3
  }
  return o
}
/** A patch lying on the surface f, seen from the front: u,v over width × height around (cx, cy). For the mouth. */
function patch(name, f, cx, cy, wd, ht, w, z0 = 1.2, nx = 22, ny = 14, lift = 0.007) {
  const pos = [], nor = [], uv = [], idx = [], W = []
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const x = cx + (i / nx - 0.5) * wd, y = cy + (j / ny - 0.5) * ht
    let z = z0; for (let k = 0; k < 90; k++) { const d = f(x, y, z); if (d < 0.0005) break; z -= max(d * 0.7, 0.0004); if (z < -1) break }
    const e = 0.004, g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = hypot(...g) || 1
    for (let c = 0; c < 3; c++) { nor.push(g[c] / l); pos.push([x, y, z][c] + (g[c] / l) * lift) }
    uv.push(i / nx, j / ny); W.push(...w(x, y, z).concat(0).slice(0, 2))
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1) }
  const n = pos.length / 3, w4 = new Array(n * 4).fill(255)
  return { name, pos, nor, uv, idx, a: w4, b: w4, c: w4, w: W, f: new Float32Array(n * 2).fill(-1), meta: { at: [0, 0, 0], on: 'body', wd, ht } }
}
const chain = (pts, k = 0.02) => smin(k, ...pts.slice(1).map((p, i) => cap(pts[i].slice(0, 3), p.slice(0, 3), pts[i][3], p[3])))
const twin = (f) => uni(f, flipX(f))
// cheap repeatable scatter
const rnd = (s) => { let a = s; return () => { a = (a * 16807) % 2147483647; return (a - 1) / 2147483646 } }
const onto = (f, p) => { for (let i = 0; i < 12; i++) { const [x, y, z] = p, e = 0.004, d = f(x, y, z), g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = hypot(...g) || 1; for (let c = 0; c < 3; c++) p[c] -= (g[c] / l) * d * 0.8 } return p }
/** Spots scattered over the surface of f inside a box; irregular, never touching. */
const blotches = (seed, n, area, r0, r1, f) => { const q = rnd(seed), P = []; for (let t = 0; t < 6000 && P.length < n; t++) { const p = [area[0] + q() * (area[3] - area[0]), area[1] + q() * (area[4] - area[1]), area[2] + q() * (area[5] - area[2]), r0 + q() * (r1 - r0)]; onto(f, p); if (P.every((o) => hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]) > (p[3] + o[3]) * 1.12)) P.push(p) } return (x, y, z) => { let d = -9; for (const p of P) d = max(d, p[3] - hypot(x - p[0], (y - p[1]) * 0.85, z - p[2])); return d } }
const stripes = (y, a, b, n) => { const t = ((y - a) / (b - a)) * n, s = abs((t % 1) - 0.5); return (0.25 - s) * ((b - a) / n) * 1.4 }

const CAST = {}
const want = (k) => !only || only === k

// ───────────────────────── Keith, crocodile
if (want('keith')) {
  const body = ell(0, 0.5, 0, 0.235, 0.31, 0.2), skull = ell(0, 0.92, 0, 0.185, 0.15, 0.17)
  const snout = smin(0.05, cap([0, 0.9, 0.08], [0, 0.875, 0.46], 0.105, 0.078), sph(0.045, 0.94, 0.47, 0.035), sph(-0.045, 0.94, 0.47, 0.035))
  const lids = twin(sph(0.095, 1.06, 0.03, 0.082))
  const tail = chain([[0, 0.38, -0.12, 0.14], [0, 0.2, -0.36, 0.1], [0, 0.11, -0.58, 0.062], [0.03, 0.14, -0.78, 0.02]], 0.06)
  const ridge = uni(...[[1.04, -0.1], [0.92, -0.17], [0.78, -0.19], [0.62, -0.205], [0.46, -0.225], [0.33, -0.33], [0.24, -0.45], [0.19, -0.57]].map(([y, z], i) => ell(0, y, z, 0.022, 0.055, 0.05)))
  const all = smin(0.012, smin(0.12, body, smin(0.09, skull, smin(0.03, snout, lids)), tail), ridge)
  blotches1.on = all
  const w = (x, y, z) => [ss(0.68, 0.84, y), ss(-0.16, -0.75, z) * (1 - ss(0.4, 0.6, y))]
  const teeth = uni(...[0.2, 0.27, 0.34, 0.41, 0.47].flatMap((z, i) => [1, -1].map((s) => cap([s * (0.088 - i * 0.004), 0.835, z], [s * (0.092 - i * 0.004), 0.79, z], 0.017, 0.004))))
  const jaw = cap([0, 0.0, 0.0], [0, -0.012, 0.36], 0.082, 0.062)
  const lteeth = uni(...[0.14, 0.21, 0.28, 0.345].flatMap((z, i) => [1, -1].map((s) => cap([s * (0.066 - i * 0.004), 0.04, z], [s * (0.068 - i * 0.004), 0.082, z], 0.014, 0.004))))
  const tie = smin(0.012, box(0, 0.735, 0.196, 0.034, 0.028, 0.018, 0.012), rot(uni(box(0, 0.62, 0.21, 0.03, 0.09, 0.01, 0.008), box(0, 0.53, 0.21, 0.044, 0.06, 0.01, 0.008)), [0, 0.7, 0.2], 'x', 0.02))
  const collar = torus(0, 0.755, 0.01, 0.165, 0.022)
  CAST.keith = {
    parts: [
      join('body', part('b', all, [-0.32, 0.05, -0.85, 0.32, 1.2, 0.6], { a: '#5f9b45', b: '#d9d98a', c: '#3f7434', w, h: 0.0125, f: [(x, y, z) => min(0.15 - hypot(x * 0.85, (y - 0.47) * 0.62), z - 0.02) , (x, y, z) => ridge(x, y, z) < 0.012 ? 0.02 : blotches1(x, y, z)] }),
        part('t', teeth, [-0.14, 0.77, 0.15, 0.14, 0.86, 0.52], { a: '#fff6dd', w: () => [1, 0], h: 0.006 }),
        part('tie', uni(tie), [-0.08, 0.44, 0.1, 0.08, 0.8, 0.27], { a: '#d6352b', b: '#f6c944', w: () => [0.2, 0], h: 0.007, f: [(x, y) => stripes(y + x * 0.7, 0.45, 0.8, 7)] }),
        part('col', collar, [-0.22, 0.7, -0.2, 0.22, 0.8, 0.22], { a: '#fffaf0', w: () => [0.35, 0], h: 0.009 })),
      join('jaw', part('j', jaw, [-0.12, -0.12, -0.12, 0.12, 0.12, 0.46], { a: '#8fb85f', b: '#e58a8a', at: [0, 0.83, 0.1], h: 0.009, f: [(x, y, z) => y - 0.035] }), part('lt', lteeth, [-0.1, 0.01, 0.1, 0.1, 0.1, 0.4], { a: '#fff6dd', at: [0, 0.83, 0.1], h: 0.005 })),
    ],
    eyes: [[0.095, 1.085, 0.09, 0.07], [-0.095, 1.08, 0.092, 0.062]], brow: [0.11, 1.18, 0.1, 0.085], neck: [0, 0.74, 0], hand: '#5f9b45', limb: '#5f9b45', foot: '#4c8238', arm: [0.2, 0.62, 0.06], leg: [0.1, 0.26, 0], r: [0.036, 0.042], height: 1.16, crown: [0, 1.11, -0.06, 0.12], ink: '#22351f', mouthAt: [0, 0.86, 0.5],
  }
}
function blotches1(x, y, z) { return (blotches1.f ??= blotches(7, 46, [-0.3, 0.3, -0.7, 0.3, 1.1, 0.02], 0.014, 0.032, blotches1.on))(x, y, z) }

// ───────────────────────── Brenda, hen
if (want('brenda')) {
  const body = smin(0.16, ell(0, 0.46, -0.03, 0.285, 0.275, 0.31), ell(0, 0.86, 0.06, 0.135, 0.17, 0.135))
  const tail = smin(0.02, ...[-0.5, -0.17, 0.17, 0.5].map((a, i) => cap([a * 0.12, 0.52, -0.24], [a * 0.34, 0.84 - abs(a) * 0.16, -0.46 + abs(a) * 0.03], 0.062, 0.05)))
  const all = smin(0.05, body, tail)
  const comb = smin(0.015, sph(0, 1.045, 0.12, 0.042), sph(0, 1.075, 0.055, 0.052), sph(0, 1.055, -0.015, 0.044))
  const wattle = twin(ell(0.022, 0.755, 0.2, 0.024, 0.045, 0.02))
  const beak = ell(0, 0.0, 0.04, 0.05, 0.034, 0.105)
  const pearls = uni(...Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * PI * 2; return sph(sin(a) * 0.155, 0.7 - cos(a) * 0.018, 0.045 + cos(a) * 0.158, 0.021) }))
  const scal = (x, y, z) => { const a = atan2(x, z + 0.05), r = y * 15 + (((Math.floor(a * 3.2) % 2) + 2) % 2) * 0.5; const u = abs(((a * 3.2) % 1 + 1) % 1 - 0.5), v = ((r % 1) + 1) % 1; return (y < 0.66 ? 1 : -1) * 0.05 * (0.13 - abs(v - 0.25 - u * u * 2.2)) }
  const w = (x, y, z) => [ss(0.62, 0.8, y) * ss(-0.24, -0.1, z), ss(-0.24, -0.42, z)]
  CAST.brenda = {
    parts: [
      join('body', part('b', all, [-0.36, 0.14, -0.6, 0.36, 1.1, 0.36], { a: '#e8743a', b: '#b84a22', c: '#ffe3b0', w, h: 0.0115, err: 0.0005, f: [scal, (x, y, z) => min(0.105 - hypot(x * 0.9, y - 0.83), z - 0.1)] }),
        part('comb', uni(comb, wattle), [-0.08, 0.68, -0.08, 0.08, 1.15, 0.26], { a: '#d9262e', w: () => [1, 0], h: 0.008 }),
        part('pearl', pearls, [-0.2, 0.64, -0.16, 0.2, 0.76, 0.24], { a: '#fffaf0', w: () => [0.35, 0], h: 0.0075 }),
        part('beak', rot(ell(0, 0.862, 0.215, 0.052, 0.032, 0.1), [0, 0.862, 0.215], 'x', -0.12), [-0.08, 0.8, 0.08, 0.08, 0.93, 0.35], { a: '#f6bd2c', w: () => [1, 0], h: 0.007 })),
      part('jaw', ell(0, 0, 0.055, 0.04, 0.022, 0.075), [-0.07, -0.05, -0.05, 0.07, 0.05, 0.16], { a: '#e09a1c', at: [0, 0.835, 0.15], h: 0.006 }),
    ],
    eyes: [[0.072, 0.925, 0.152, 0.05], [-0.075, 0.93, 0.15, 0.057]], brow: [0.075, 1.0, 0.16, 0.055], neck: [0, 0.68, 0.02], hand: '#c9552a', limb: '#e8743a', foot: '#f6bd2c', arm: [0.25, 0.56, 0.0], leg: [0.1, 0.24, 0], r: [0.05, 0.02], wing: 1, height: 1.08, crown: [0, 1.09, 0.02, 0.105], ink: '#4a1a12', mouthAt: [0, 0.85, 0.28],
  }
}

// ───────────────────────── Paul, giraffe
if (want('paul')) {
  const body = ell(0, 0.5, 0, 0.195, 0.24, 0.19), neck = cap([0, 0.62, 0.01], [0, 1.44, 0.05], 0.092, 0.066)
  const head = smin(0.06, ell(0, 1.52, 0.08, 0.1, 0.095, 0.125), ell(0, 1.475, 0.235, 0.088, 0.074, 0.1))
  const all = smin(0.12, body, smin(0.06, neck, head))
  const horns = twin(cap([0.045, 1.58, 0.04], [0.06, 1.7, 0.03], 0.018, 0.015)), tips = twin(sph(0.061, 1.715, 0.03, 0.03))
  const tail = chain([[0, 0.45, -0.17, 0.02], [0.02, 0.32, -0.28, 0.015], [0.02, 0.2, -0.3, 0.012]], 0.01), tuft = ell(0.02, 0.17, -0.3, 0.032, 0.05, 0.03)
  const spots = blotches(23, 60, [-0.24, 0.24, -0.24, 0.24, 1.62, 0.26], 0.026, 0.05, all)
  const roll = smin(0.02, torus(0, 1.0, 0.026, 0.092, 0.032), torus(0, 0.74, 0.012, 0.112, 0.012))
  const w = (x, y, z) => [ss(0.6, 1.42, y), 0]
  const knit = (x, y, z) => min(y - 0.28 + 0.012 * sin(atan2(x, z) * 9), 1.225 - y)
  CAST.paul = {
    parts: [
      join('body', part('b', all, [-0.26, 0.2, -0.26, 0.26, 1.66, 0.38], { a: '#f3bd43', b: '#a9602a', c: '#f7e2ae', w, h: 0.0115, err: 0.0005, f: [(x, y, z) => min(spots(x, y, z), 1.6 - y - z * 0.8), (x, y, z) => min(z - 0.16, 1.51 - y, y - 1.3)] }),
        part('knit', sub(grow(smin(0.12, body, neck), 0.011), (x, y) => min(y - 0.3, 1.0 - y), 0.012), [-0.26, 0.25, -0.26, 0.26, 1.3, 0.26], { a: '#c43a3a', b: '#fff0d8', w, h: 0.0115, f: [(x, y) => stripes(y, 0.3, 1.0, 7)] }),
        part('roll', roll, [-0.16, 0.7, -0.14, 0.16, 1.3, 0.18], { a: '#c43a3a', w, h: 0.009 }),
        part('horn', horns, [-0.1, 1.54, 0, 0.1, 1.74, 0.08], { a: '#f3bd43', w: () => [1, 0], h: 0.007 }), part('tip', tips, [-0.11, 1.67, -0.02, 0.11, 1.76, 0.08], { a: '#5a2f1a', w: () => [1, 0], h: 0.007 }),
        part('tail', tail, [-0.05, 0.15, -0.34, 0.07, 0.5, -0.1], { a: '#f3bd43', w: (x, y) => [0, ss(0.45, 0.2, y)], h: 0.007 }), part('tuft', tuft, [-0.03, 0.1, -0.35, 0.07, 0.24, -0.25], { a: '#5a2f1a', w: () => [0, 1], h: 0.007 })),
      patch('mouth', all, 0, 1.448, 0.15, 0.075, () => [1, 0]),
      part('earL', rot(ell(0.055, 0, 0, 0.062, 0.03, 0.016), [0, 0, 0], 'z', -0.25), [-0.03, -0.06, -0.04, 0.14, 0.08, 0.04], { a: '#f3bd43', b: '#f0a08a', at: [0.085, 1.565, 0.05], h: 0.006, f: [(x, y, z) => min(z, 0.03 - hypot((x - 0.06) * 0.6, y - 0.015))] }),
    ],
    eyes: [[0.066, 1.56, 0.168, 0.046], [-0.066, 1.555, 0.17, 0.052]], brow: [0.066, 1.63, 0.17, 0.05], neck: [0, 0.64, 0.01], hand: '#5a2f1a', limb: '#f3bd43', foot: '#5a2f1a', sleeve: '#c43a3a', arm: [0.165, 0.62, 0.03], leg: [0.09, 0.3, 0], r: [0.032, 0.03], height: 1.72, crown: [0, 1.62, 0.02, 0.09], ink: '#4b2913', mouthAt: [0, 1.46, 0.33], mirror: ['earL'],
  }
}

// ───────────────────────── Norman, moose
if (want('norman')) {
  const body = ell(0, 0.53, 0, 0.27, 0.33, 0.225), skull = ell(0, 0.98, 0.03, 0.15, 0.16, 0.15)
  const muzzle = smin(0.05, cap([0, 0.95, 0.1], [0, 0.85, 0.25], 0.115, 0.12), ell(0, 0.83, 0.27, 0.135, 0.105, 0.115))
  const bell = chain([[0, 0.76, 0.2, 0.05], [0, 0.66, 0.23, 0.03]], 0.02)
  const all = smin(0.05, smin(0.13, body, smin(0.07, skull, muzzle)), bell)
  const palm = uni(smin(0.03, cap([0.09, 1.1, 0.0], [0.24, 1.18, -0.02], 0.026, 0.024), rot(ell(0.37, 1.3, -0.02, 0.17, 0.105, 0.024), [0.37, 1.3, 0], 'z', 0.55),
    ...[[0.22, 1.28, 0.16, 1.36], [0.27, 1.36, 0.22, 1.45], [0.36, 1.42, 0.33, 1.51], [0.45, 1.45, 0.46, 1.54], [0.51, 1.42, 0.58, 1.49], [0.5, 1.32, 0.6, 1.34], [0.27, 1.2, 0.37, 1.13]].map(([a, b, c, d]) => cap([a, b, -0.02], [c, d, 0.012], 0.032, 0.014))))
  const antlers = twin(palm)
  const bulbsAt = [[0.2, 1.17], [0.3, 1.24], [0.38, 1.22], [0.46, 1.3], [0.4, 1.36], [0.3, 1.35], [0.22, 1.28]]
  const wire = uni(...[1, -1].map((s) => chain(bulbsAt.map(([x, y], i) => [x * s, y - 0.01 * (i % 2), 0.022, 0.0065]), 0.004)))
  const bulbs = uni(...[1, -1].flatMap((s) => bulbsAt.map(([x, y]) => ell(x * s, y - 0.028, 0.035, 0.018, 0.027, 0.018))))
  const w = (x, y, z) => [ss(0.7, 0.86, y + z * 0.25), 0]
  const zig = (x, y, z) => { const a = atan2(x, z) * 0.24, t = abs((((a * 11) % 1) + 1) % 1 - 0.5) * 0.09; return 0.016 - abs(y - 0.53 - t) }
  const jumper = sub(grow(body, 0.014), (x, y) => min(y - 0.27, 0.735 - y), 0.014)
  CAST.norman = {
    parts: [
      join('body', part('b', all, [-0.34, 0.15, -0.3, 0.34, 1.18, 0.44], { a: '#8a5638', b: '#c99a72', c: '#3b2016', w, h: 0.0125, err: 0.0006, f: [(x, y, z) => min(0.13 - hypot(x, (y - 0.82) * 1.0), z - 0.15), (x, y, z) => 0.021 - hypot(abs(x) - 0.052, (y - 0.875) * 1.3, max(0, 0.3 - z) * 2)] }),
        part('jumper', jumper, [-0.33, 0.22, -0.28, 0.33, 0.8, 0.28], { a: '#2f5fa8', b: '#fff3dc', w: () => [0, 0], h: 0.0125, err: 0.0005, f: [(x, y, z) => max(zig(x, y, z), 0.011 - abs(y - 0.41), 0.011 - abs(y - 0.68))] }),
        part('neckline', torus(0, 0.735, 0.0, 0.175, 0.026), [-0.23, 0.69, -0.22, 0.23, 0.78, 0.22], { a: '#d6352b', w: () => [0.2, 0], h: 0.01 }),
        part('antler', antlers, [-0.6, 1.04, -0.07, 0.6, 1.6, 0.07], { a: '#dcb985', b: '#b98d56', w: () => [1, 0], h: 0.0095, f: [(x, y) => hypot(x > 0 ? x - 0.35 : x + 0.35, (y - 1.29) * 1.2) - 0.155] }),
        part('wire', wire, [-0.5, 1.12, 0, 0.5, 1.4, 0.05], { a: '#274d2c', w: () => [1, 0], h: 0.0065 })),
      part('bulbs', bulbs, [-0.5, 1.12, 0.01, 0.5, 1.38, 0.06], { a: '#ffd45e', on: 'head', glow: 1, h: 0.0075 }),
      patch('mouth', all, 0, 0.775, 0.21, 0.09, () => [1, 0]),
      part('earL', rot(ell(0.07, 0, 0, 0.078, 0.036, 0.018), [0, 0, 0], 'z', 0.15), [-0.03, -0.06, -0.04, 0.17, 0.07, 0.04], { a: '#8a5638', b: '#d9a184', at: [0.13, 1.03, 0.0], h: 0.007, f: [(x, y, z) => min(z, 0.034 - hypot((x - 0.075) * 0.55, y))] }),
    ],
    eyes: [[0.074, 1.03, 0.158, 0.047], [-0.076, 1.035, 0.157, 0.054]], brow: [0.078, 1.11, 0.16, 0.062], neck: [0, 0.74, 0], hand: '#3b2016', limb: '#8a5638', foot: '#3b2016', sleeve: '#2f5fa8', arm: [0.235, 0.64, 0.03], leg: [0.12, 0.28, 0], r: [0.045, 0.045], height: 1.2, crown: [0, 1.125, 0.02, 0.11], ink: '#2c1510', mouthAt: [0, 0.78, 0.38], mirror: ['earL'],
  }
}

// ───────────────────────── Susan, sheep
if (want('susan')) {
  const P = [], N = 44; for (let i = 0; i < N; i++) { const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996; P.push([sin(a) * r, y, cos(a) * r]) }
  const wool = smin(0.035, ell(0, 0.55, -0.02, 0.29, 0.25, 0.27), ...P.map(([x, y, z], i) => sph(x * 0.27, 0.55 + y * 0.235, -0.02 + z * 0.25, 0.072 + 0.014 * sin(i * 5.1))))
  const tuft = smin(0.03, ...[[0, 0.99, 0.2, 0.075], [0.075, 0.965, 0.2, 0.062], [-0.075, 0.965, 0.2, 0.062], [0.03, 1.02, 0.15, 0.06], [-0.04, 1.015, 0.15, 0.06], [0, 0.95, 0.13, 0.09]].map((q) => sph(...q)))
  const face = smin(0.05, ell(0, 0.86, 0.23, 0.115, 0.13, 0.115), ell(0, 0.77, 0.285, 0.09, 0.075, 0.09)), neck = cap([0, 0.7, 0.1], [0, 0.85, 0.18], 0.1, 0.09)
  const glasses = uni(rot(torus(0.063, 0.875, 0.352, 0.052, 0.0085), [0.063, 0.875, 0.352], 'x', PI / 2), rot(torus(-0.063, 0.875, 0.352, 0.052, 0.0085), [-0.063, 0.875, 0.352], 'x', PI / 2), cap([-0.013, 0.88, 0.356], [0.013, 0.88, 0.356], 0.008), twin(cap([0.114, 0.885, 0.345], [0.125, 0.9, 0.2], 0.007)))
  const tail = smin(0.02, sph(0, 0.56, -0.31, 0.06), sph(0, 0.52, -0.35, 0.05))
  const w = (x, y, z) => [ss(0.72, 0.86, y + z * 0.3) * ss(0.0, 0.14, z), 0], W1 = () => [1, 0]
  CAST.susan = {
    parts: [
      join('body', part('b', smin(0.03, wool, tail), [-0.4, 0.2, -0.44, 0.4, 0.9, 0.34], { a: '#fbe6dc', b: '#f0b9ae', w: () => [0, 0], h: 0.0135, err: 0.0008, f: [(x, y, z) => 0.012 - abs(hypot(x * 11 - Math.round(x * 11), y * 11 - Math.round(y * 11)) - 0.24) * 0.09 - 0.0075] }),
        part('face', smin(0.03, face, neck), [-0.16, 0.6, 0.0, 0.16, 1.02, 0.4], { a: '#6d5468', b: '#8d7086', w, h: 0.0095, f: [(x, y, z) => 0.075 - hypot(x, y - 0.765)] }),
        part('tuft', tuft, [-0.16, 0.84, 0.03, 0.16, 1.1, 0.3], { a: '#fbe6dc', w: W1, h: 0.011 }),
        part('glasses', glasses, [-0.14, 0.8, 0.18, 0.14, 0.95, 0.38], { a: '#e0362f', w: W1, h: 0.006 })),
      patch('mouth', face, 0, 0.752, 0.13, 0.07, W1),
      part('earL', rot(ell(0.075, 0, 0, 0.08, 0.034, 0.02), [0, 0, 0], 'z', 0.35), [-0.03, -0.09, -0.04, 0.17, 0.05, 0.04], { a: '#6d5468', b: '#d99a9a', at: [0.1, 0.92, 0.2], h: 0.007, f: [(x, y, z) => min(z, 0.034 - hypot((x - 0.075) * 0.55, y + 0.02))] }),
    ],
    eyes: [[0.062, 0.875, 0.325, 0.043], [-0.063, 0.873, 0.325, 0.04]], brow: [0.062, 0.95, 0.335, 0.045], neck: [0, 0.72, 0.1], hand: '#4c3848', limb: '#6d5468', foot: '#4c3848', arm: [0.24, 0.6, 0.1], leg: [0.12, 0.34, 0], r: [0.032, 0.036], height: 1.06, crown: [0, 1.04, 0.16, 0.1], ink: '#43303c', mouthAt: [0, 0.77, 0.37], mirror: ['earL'],
  }
}

// ───────────────────────── Doug, frog
if (want('doug')) {
  const body = ell(0, 0.4, -0.01, 0.26, 0.24, 0.215), head = ell(0, 0.64, 0.03, 0.315, 0.19, 0.225)
  const all = smin(0.06, smin(0.13, body, head), twin(sph(0.165, 0.81, 0.07, 0.098)))
  const spots = blotches(91, 34, [-0.34, 0.2, -0.27, 0.34, 0.95, 0.2], 0.02, 0.055, all)
  const bow = uni(...[1, -1].map((s) => smin(0.02, ell(s * 0.065, 0.475, 0.235, 0.05, 0.04, 0.02), ell(s * 0.09, 0.475, 0.23, 0.03, 0.05, 0.018))), sph(0, 0.475, 0.245, 0.026))
  const w = (x, y, z) => [ss(0.46, 0.62, y), 0]
  CAST.doug = {
    parts: [
      join('body', part('b', all, [-0.38, 0.12, -0.3, 0.38, 0.95, 0.32], { a: '#35a5bd', b: '#1d3f66', c: '#d8f0d0', w, h: 0.0125, err: 0.0005, f: [(x, y, z) => min(spots(x, y, z), max(0.1 - z, 0.12 - hypot(x * 0.6, y - 0.9))), (x, y, z) => min(0.2 - hypot(x * 0.85, (y - 0.36) * 0.95), z - 0.06)] }),
        part('bow', bow, [-0.14, 0.4, 0.19, 0.14, 0.55, 0.29], { a: '#ffcf3d', b: '#e0672f', w: () => [0.05, 0], h: 0.0075, f: [(x, y) => 0.012 - hypot(((x * 24) % 1 + 1) % 1 - 0.5, ((y * 24) % 1 + 1) % 1 - 0.5) / 24] })),
      patch('mouth', all, 0, 0.615, 0.47, 0.2, () => [1, 0], 1.2, 30, 16),
    ],
    eyes: [[0.165, 0.835, 0.125, 0.082], [-0.165, 0.84, 0.122, 0.092]], brow: [0.17, 0.965, 0.13, 0.085], neck: [0, 0.5, 0], hand: '#f08a3c', limb: '#35a5bd', foot: '#f08a3c', arm: [0.22, 0.46, 0.06], leg: [0.17, 0.27, -0.02], r: [0.032, 0.04], frog: 1, height: 0.95, crown: [0, 0.83, 0.0, 0.11], ink: '#132a40', mouthAt: [0, 0.62, 0.27],
  }
}

// ───────────────────────── Big Linda: the half that made it into the room
if (want('linda')) {
  const body = ell(0, 1.2, -0.85, 0.99, 1.06, 1.05), chest = ell(0, 1.0, -0.2, 0.72, 0.72, 0.5)
  const head = smin(0.12, ell(0, 1.52, 0.3, 0.5, 0.5, 0.42), twin(ell(0.2, 1.8, 0.26, 0.27, 0.23, 0.26)), ell(0, 1.24, 0.5, 0.3, 0.26, 0.26))
  const legs = twin(smin(0.05, cap([0.47, 0.85, -0.08], [0.5, 0.16, 0.12], 0.25, 0.215), ell(0.5, 0.11, 0.17, 0.245, 0.12, 0.25)))
  const all = smin(0.16, smin(0.2, body, chest, legs), head)
  const nails = uni(...[1, -1].flatMap((s) => [-0.5, 0, 0.5].map((a) => ell(s * 0.5 + sin(a) * 0.2, 0.07, 0.17 + cos(a) * 0.235, 0.05, 0.05, 0.028))))
  const tusks = twin(chain([[0.2, 1.17, 0.62, 0.055], [0.235, 1.07, 0.78, 0.043], [0.225, 1.06, 0.9, 0.02]], 0.02))
  const w = (x, y, z) => [ss(1.0, 1.32, y + z * 0.25) * ss(-0.15, 0.15, z), 0]
  const cheeks = (x, y, z) => min(0.105 - hypot(abs(x) - 0.33, (y - 1.36) * 1.1), z - 0.3)
  const wrinkle = (x, y, z) => max(0.011 - abs(y - 0.55 - 0.02 * sin(x * 14)), 0.011 - abs(y - 0.63 - 0.02 * sin(x * 11 + 1)), 0.009 - abs(y - 1.93 + abs(x) * 0.28)) - 0.003
  const ear = smin(0.08, ell(0.36, 0.02, 0, 0.4, 0.42, 0.045), ell(0.4, -0.25, 0, 0.27, 0.3, 0.04))
  const hat = smin(0.02, chain([[0, 0, 0, 0.17], [0.03, 0.13, -0.01, 0.115], [0.1, 0.25, -0.02, 0.065], [0.2, 0.27, 0.0, 0.032]], 0.05)), trim = torus(0, -0.02, 0, 0.165, 0.045), pom = sph(0.25, 0.25, 0.01, 0.058)
  CAST.linda = {
    parts: [
      join('body', part('b', all, [-1.08, -0.01, -1.95, 1.08, 2.3, 0.85], { a: '#f4efe8', b: '#f3a7a2', c: '#b9b4c0', w, h: 0.032, err: 0.0016, f: [cheeks, wrinkle] }),
        part('nails', nails, [-0.8, 0, 0.1, 0.8, 0.14, 0.46], { a: '#e9cfc0', w: () => [0, 0], h: 0.016 }), part('tusk', tusks, [-0.32, 0.98, 0.5, 0.32, 1.26, 0.95], { a: '#fff3cf', w: () => [1, 0], h: 0.013 })),
      part('earL', ear, [-0.08, -0.6, -0.08, 0.82, 0.5, 0.08], { a: '#ece6e2', b: '#f0a9a9', at: [0.42, 1.68, 0.18], h: 0.022, f: [(x, y, z) => min(z + 0.012, 0.3 - hypot(x - 0.4, (y + 0.06) * 0.82))] }),
      join('hat', part('h', hat, [-0.22, -0.2, -0.22, 0.28, 0.36, 0.22], { a: '#d8332f', at: [0.17, 2.07, 0.22], h: 0.014 }), part('tr', trim, [-0.24, -0.09, -0.24, 0.24, 0.05, 0.24], { a: '#fffaf0', at: [0.17, 2.07, 0.22], h: 0.014 }), part('po', pom, [0.17, 0.17, -0.07, 0.33, 0.33, 0.09], { a: '#fffaf0', at: [0.17, 2.07, 0.22], h: 0.012 })),
      patch('mouth', all, 0, 1.075, 0.36, 0.16, () => [1, 0], 1.4),
    ],
    eyes: [[0.27, 1.615, 0.655, 0.075], [-0.27, 1.61, 0.657, 0.067]], brow: [0.27, 1.75, 0.66, 0.1], neck: [0, 1.3, 0.05], ink: '#4a4454', height: 2.2, mouthAt: [0, 1.1, 0.75], trunk: [0, 1.36, 0.72], mirror: ['earL'],
  }
}

const out = 'public/m/animals.bin'
if (!only) {
  fs.mkdirSync('public/m', { recursive: true })
  const b = pack(CAST); fs.writeFileSync(out, b); console.log(out, (b.length / 1024).toFixed(0) + ' KB')
}
for (const [k, c] of Object.entries(CAST)) console.log(k, c.parts.map((p) => `${p.name} ${p.idx.length / 3}`).join(' · '))
