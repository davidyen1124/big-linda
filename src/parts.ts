// Loads the sculpted animals (Tools/animals.mjs) and builds noodle limbs.
import { BufferAttribute, BufferGeometry, SphereGeometry, Vector3 } from 'three'

export interface PartDef { name: string; at: number[]; on: string; glow: number; geo: BufferGeometry; wd?: number; ht?: number }
export interface AnimalDef {
  parts: PartDef[]; eyes: number[][]; brow: number[]; neck: number[]; ink: string; height: number; mouthAt: number[]; crown: number[]; mirror?: string[]
  hand: string; limb: string; foot: string; sleeve?: string; arm: number[]; leg: number[]; r: number[]; wing?: number; frog?: number; trunk?: number[]
}
export type Who = 'keith' | 'brenda' | 'paul' | 'norman' | 'susan' | 'doug'
export const WHO: Who[] = ['keith', 'brenda', 'paul', 'norman', 'susan', 'doug']
export let DEFS: Record<Who | 'linda', AnimalDef>

export async function loadAnimals() {
  const buf = await (await fetch(new URL('m/animals.bin', document.baseURI))).arrayBuffer()
  const hl = new DataView(buf).getUint32(0, true), base = 4 + hl
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)))
  for (const d of Object.values(head) as any[]) d.parts = d.parts.map((p: any) => {
    const g = new BufferGeometry(), n = p.n, P = new Int16Array(buf, base + p.pos, n * 4), N = new Int8Array(buf, base + p.nor, n * 4)
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), aw = new Float32Array(n * 2)
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 3; c++) { pos[i * 3 + c] = P[i * 4 + c] / 32767 * p.r; nor[i * 3 + c] = N[i * 4 + c] / 127 }
      aw[i * 2] = P[i * 4 + 3] / 32767; aw[i * 2 + 1] = N[i * 4 + 3] / 127
    }
    g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('aw', new BufferAttribute(aw, 2))
    g.setAttribute('af', new BufferAttribute(new Int16Array(buf, base + p.f, n * 2), 2, true))
    for (const c of ['a', 'b', 'c']) {
      const s = new Uint8Array(buf, base + p[c], n * 4), o = new Uint8Array(s) // vec3 in the shader, w ignored
      g.setAttribute('c' + c, new BufferAttribute(o, 4, true))
    }
    if (p.uv !== undefined) g.setAttribute('uv', new BufferAttribute(new Uint16Array(buf, base + p.uv, n * 2), 2, true))
    g.setIndex(new BufferAttribute(p.i32 ? new Uint32Array(buf, base + p.idx, p.ni) : new Uint16Array(buf, base + p.idx, p.ni), 1))
    return { name: p.name, at: p.at, on: p.on, glow: p.glow, geo: g, wd: p.wd, ht: p.ht }
  })
  DEFS = head
  return DEFS
}

const RINGS = 14, SEG = 8
/** Tubes for two arms and two legs plus hands and feet. ak = (limb, t, isEnd). */
export function limbGeometry(kind: 'mitt' | 'wing' | 'hoof' | 'frog', r: number[]) {
  const pos: number[] = [], nor: number[] = [], ak: number[] = [], idx: number[] = []
  for (let L = 0; L < 4; L++) {
    const b = pos.length / 3
    for (let i = 0; i <= RINGS; i++) for (let j = 0; j < SEG; j++) { const a = j / SEG * Math.PI * 2; pos.push(Math.cos(a), Math.sin(a), 0); nor.push(Math.cos(a), Math.sin(a), 0); ak.push(L, i / RINGS, 0) }
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) { const a = b + i * SEG + j, c = b + i * SEG + (j + 1) % SEG; idx.push(a, a + SEG, c, c, a + SEG, c + SEG) }
    const m = L % 2 ? -1 : 1 // the other side is a mirror image
    const blob = (x: number, y: number, z: number, rx: number, ry: number, rz: number, tilt = 0) => {
      const g = new SphereGeometry(1, 12, 9), P = g.attributes.position, k = pos.length / 3, v = new Vector3(), n = new Vector3(), ax = new Vector3(0, 0, 1)
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i); n.set(v.x / rx, v.y / ry, v.z / rz).normalize(); v.set(v.x * rx, v.y * ry, v.z * rz)
        if (tilt) { v.applyAxisAngle(ax, tilt); n.applyAxisAngle(ax, tilt) }
        pos.push((v.x + x) * m, v.y + y, v.z + z); nor.push(n.x * m, n.y, n.z); ak.push(L, 1, 1)
      }
      const I = g.index!.array; for (let i = 0; i < I.length; i += 3) m > 0 ? idx.push(I[i] + k, I[i + 1] + k, I[i + 2] + k) : idx.push(I[i] + k, I[i + 2] + k, I[i + 1] + k)
    }
    const R = r[1]
    if (L < 2) { // hands: y points on along the arm
      if (kind === 'wing') { blob(0, 0.05, 0, 0.075, 0.1, 0.026); blob(0.04, 0.12, 0, 0.034, 0.075, 0.018, -0.5); blob(0, 0.14, 0, 0.034, 0.08, 0.018); blob(-0.04, 0.12, 0, 0.034, 0.075, 0.018, 0.5) }
      else if (kind === 'frog') { blob(0, 0.015, 0, 0.034, 0.034, 0.024); for (const a of [-0.7, 0, 0.7]) { blob(Math.sin(a) * 0.05, 0.045 + Math.cos(a) * 0.03, 0, 0.012, 0.036, 0.012, -a); blob(Math.sin(a) * 0.075, 0.05 + Math.cos(a) * 0.055, 0, 0.022, 0.022, 0.017) } }
      else { const s = kind === 'hoof' ? 0.047 : 0.052; blob(0, 0.02, 0, s, s * 1.15, s * 0.85); if (kind === 'mitt') blob(0.045, 0.012, 0.01, 0.02, 0.032, 0.02, -0.7) }
    } else if (kind === 'wing') { for (const a of [-0.45, 0, 0.45]) blob(Math.sin(a) * 0.05, 0.014, 0.03 + Math.cos(a) * 0.04, 0.017, 0.015, 0.06); blob(0, 0.014, -0.03, 0.015, 0.014, 0.035) }
    else if (kind === 'frog') { blob(0.01, 0.018, 0.04, 0.045, 0.02, 0.07); for (const a of [-0.5, 0.1, 0.7]) blob(Math.sin(a) * 0.09 + 0.01, 0.017, 0.05 + Math.cos(a) * 0.075, 0.024, 0.017, 0.026) }
    else if (kind === 'hoof') blob(0, 0.032, 0.012, 0.052, 0.04, 0.062)
    else { blob(0, 0.032, 0.04, 0.056, 0.038, 0.09); void R }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('ak', new BufferAttribute(new Float32Array(ak), 3)); g.setIndex(idx)
  return g
}
