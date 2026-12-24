// One picture-book animal: bendy body, noodle limbs, springs, faces. The game moves it; this file makes it act.
import { BufferAttribute, BufferGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, Quaternion, SphereGeometry, CapsuleGeometry, Vector2, Vector3, Vector4, type ShaderMaterial, DoubleSide, SRGBColorSpace, Color } from 'three'
import { DEFS, limbGeometry, type AnimalDef, type Who } from './parts'
import { bodyMaterial, bodyUniforms, eyeMaterial, flatPaint, limbMaterial, mouthMaterial, rgb } from './paint'

const { sin, cos, PI, max, min, abs, exp, sqrt } = Math
export const clamp = (x: number, a = 0, b = 1) => max(a, min(b, x)), lerp = (a: number, b: number, t: number) => a + (b - a) * t, ss = (a: number, b: number, x: number) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }
export const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - exp(-k * dt))
export const wrapA = (a: number) => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a }
export const rand = (a = 1, b?: number) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)]
/** Damped spring. */
export class Spring { v = 0; constructor(public x = 0, public k = 160, public c = 14) {} to(t: number, dt: number) { const n = max(1, Math.ceil(dt / 0.012)); for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * dt / n; this.x += this.v * dt / n } return this.x } }

/** lid = how far the upper lid is open (1.3 wide … −1 shut), la = lid slant (− angry, + sad), pupil, brow height, brow slant, smile, open, teeth. */
type Face = [lid: number, la: number, pupil: number, by: number, ba: number, smile: number, open: number, teeth: number]
export const FACES = {
  calm: [0.85, 0, 0.42, 0, 0, 0.35, 0, 0], happy: [1.3, 0, 0.46, 0.35, 0.05, 0.95, 0.35, 1], joy: [1.3, 0, 0.5, 0.6, 0.1, 1, 0.9, 1], greedy: [0.55, -0.25, 0.52, 0.1, -0.35, 0.9, 0.2, 1], shock: [1.5, 0, 0.17, 1, 0.12, -0.2, 0.75, 0],
  angry: [0.42, -0.62, 0.36, -0.35, -0.6, -0.8, 0.12, 1], rage: [0.6, -0.75, 0.24, -0.3, -0.7, -0.5, 0.75, 1], sad: [0.55, 0.5, 0.5, 0.35, 0.5, -0.9, 0, 0], sob: [0.1, 0.55, 0.5, 0.45, 0.6, -0.8, 0.7, 0], smug: [0.18, -0.1, 0.42, 0.25, -0.15, 0.7, 0, 0],
  scared: [1.5, 0.2, 0.14, 0.7, 0.45, -0.7, 0.35, 1], sleepy: [-0.1, 0.1, 0.45, -0.05, 0.1, 0, 0.06, 0], asleep: [-1.3, 0, 0.4, -0.1, 0.1, 0.1, 0.18, 0], eww: [0.25, 0.25, 0.3, 0.1, 0.35, -0.9, 0.08, 1], dizzy: [1.4, 0, 0.3, 0.5, 0.3, 0, 0.4, 0], strain: [-0.2, -0.45, 0.3, -0.4, -0.55, -0.3, 0.3, 1], o: [1.2, 0, 0.36, 0.6, 0.1, 0, 0.42, 0],
} satisfies Record<string, Face>
export type FaceName = keyof typeof FACES

const EYE = new SphereGeometry(1, 20, 14), V = () => new Vector3()
const t1 = V(), t2 = V(), t3 = V(), q1 = new Quaternion()
const crownGeo = (() => { // paper crown from a cracker: r = 1, points up
  const p: number[] = [], id: number[] = [], N = 10
  for (let i = 0; i < N * 2; i++) { const a = i / (N * 2) * PI * 2, r = 1; p.push(sin(a) * r, 0, cos(a) * r, sin(a) * r * 1.12, i % 2 ? 0.55 : 1.15, cos(a) * r * 1.12) }
  for (let i = 0; i < N * 2; i++) { const a = i * 2, b = (i + 1) % (N * 2) * 2; id.push(a, b, a + 1, b, b + 1, a + 1) }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(id); g.computeVertexNormals(); return g
})()
const badgeGeo = (() => { const p: number[] = [], uv: number[] = [], id: number[] = []; for (let i = 0; i <= 6; i++) { const a = (i / 6 - 0.5) * 1.3; for (let j = 0; j < 2; j++) { p.push(sin(a) * 1.08, 0.02 + j * 0.62, cos(a) * 1.08); uv.push(i / 6, j) } } for (let i = 0; i < 6; i++) id.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 2, i * 2 + 3, i * 2 + 1); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(id); return g })()

export const CROWN: Record<Who, string> = { keith: '#f6c944', brenda: '#4fb3e8', paul: '#4ca65a', norman: '#ef5a4c', susan: '#7a5bd0', doug: '#ef6fae' }
export const NAME: Record<Who, string> = { keith: 'Keith', brenda: 'Brenda', paul: 'Paul', norman: 'Norman', susan: 'Susan', doug: 'Doug' }

export class Animal {
  root = new Group(); tilt = new Group(); squash = new Group(); headG = new Group()
  def: AnimalDef; u = bodyUniforms(); H: number
  // the game sets these every frame
  speed = 0; grounded = true; tumbling = false; accX = 0; accZ = 0
  look: Vector3 | null = null; hands: [Vector3, Vector3] | null = null; wave = 0; dance = 0; asleep = false; paddle = 0
  /** Extra head rotation from special moves (pitch, yaw, roll). */
  neck = new Vector3(); headUp = 0; fat = 0; shake = 0; spinArms = 0
  private eyes: Mesh<SphereGeometry, ShaderMaterial>[] = []; private brows: Mesh[] = []; private ears: Mesh[][] = []; private jaw: Mesh[] = []; private mouth?: ShaderMaterial; private browAt: Vector3[] = []
  private limb: { uP: { value: Vector3[] }; uRad: { value: Vector4 }; uFoot: { value: Vector2 }; uFlash: { value: number } }
  private f: Face = [...FACES.calm] as Face; private want: FaceName = 'calm'; private base: FaceName = 'calm'; private faceT = 0; private blink = rand(1, 4); private blinkV = 0
  private ph = rand(6); private sq = new Spring(1, 190, 11); private lx = new Spring(0, 90, 9); private lz = new Spring(0, 90, 9); private hy = new Spring(0, 90, 13); private hx = new Spring(0, 90, 13); private hz = new Spring(0, 80, 9)
  private ear = new Spring(0, 120, 7); private tail = new Spring(0, 60, 5); private jx = new Spring(0, 220, 9); private jy = new Spring(0, 260, 9); private op = new Spring(0, 260, 18)
  private hand = [V(), V()]; private foot = [V(), V()]; private t = rand(10); private sac = new Vector2(); private sacT = 0; private crown?: Group; private talkT = 0
  constructor(public who: Who) {
    const d = this.def = DEFS[who]; this.H = d.height; const u = this.u
    this.root.add(this.tilt); this.tilt.add(this.squash)
    u.uNeck.value.fromArray(d.neck); u.uInk.value = rgb(d.ink); u.uTop.value = d.height
    this.headG.position.fromArray(d.neck); this.squash.add(this.headG)
    const mb = bodyMaterial(u), mo = bodyMaterial(u, { outline: true }), rb = bodyMaterial(u, { rigid: true }), ro = bodyMaterial(u, { rigid: true, outline: true })
    for (const p of d.parts) {
      if (p.name === 'body') { for (const m of [mb, mo]) { const x = new Mesh(p.geo, m); x.frustumCulled = false; this.squash.add(x) } continue }
      if (p.name === 'mouth') { this.mouth = mouthMaterial(u); this.mouth.uniforms.uAsp.value = p.wd! / p.ht!; const x = new Mesh(p.geo, this.mouth); x.frustumCulled = false; x.renderOrder = 3; this.squash.add(x); continue }
      const mats = p.glow ? [bodyMaterial(u, { rigid: true, glow: true }), ro] : [rb, ro]
      const add = (sx: number) => mats.map((m) => { const x = new Mesh(p.geo, m); x.position.set(p.at[0] * sx - d.neck[0], p.at[1] - d.neck[1], p.at[2] - d.neck[2]); if (sx < 0) x.rotation.y = 0; this.headG.add(x); return x })
      if (p.name === 'earL') { this.ears.push(add(1)); const g = p.geo.clone(), P = g.attributes.position.array as Float32Array, N = g.attributes.normal.array as Float32Array, I = g.index!.array as Uint16Array; for (let i = 0; i < P.length; i += 3) { P[i] *= -1; N[i] *= -1 } for (let i = 0; i < I.length; i += 3) { const s = I[i]; I[i] = I[i + 1]; I[i + 1] = s } this.ears.push(mats.map((m) => { const x = new Mesh(g, m); x.position.set(-p.at[0] - d.neck[0], p.at[1] - d.neck[1], p.at[2] - d.neck[2]); this.headG.add(x); return x })) }
      else { const a = add(1); if (p.name === 'jaw') this.jaw = a }
    }
    const skin = rgb(d.limb).multiplyScalar(0.92)
    d.eyes.forEach((e, i) => {
      const m = new Mesh(EYE, eyeMaterial()); m.position.set(e[0], e[1] - d.neck[1], e[2] - d.neck[2]); m.scale.set(e[3], e[3] * 1.08, e[3] * 0.62); m.rotation.y = (i ? -1 : 1) * (who === 'doug' || who === 'keith' ? 0.22 : who === 'susan' ? 0.12 : 0.42); m.rotation.x = -0.06
      m.material.uniforms.uSkin.value = who === 'brenda' ? rgb('#c9552a') : skin; m.material.uniforms.uInk.value = u.uInk.value; this.headG.add(m); this.eyes.push(m)
      const b = new Mesh(new CapsuleGeometry(0.011, d.brow[3], 3, 6).rotateZ(PI / 2), flatPaint(d.ink)); const at = new Vector3((i ? -1 : 1) * d.brow[0], d.brow[1] - d.neck[1], d.brow[2] - d.neck[2] + 0.02); this.browAt.push(at); b.position.copy(at); this.headG.add(b); this.brows.push(b)
    })
    this.limb = { uP: { value: Array.from({ length: 16 }, V) }, uRad: { value: new Vector4(d.r[0], d.r[0] * 0.92, d.r[1], d.r[1] * 0.9) }, uFoot: { value: new Vector2() }, uFlash: { value: 0 } }
    const lu = { ...this.limb, uInk: u.uInk, uLimb: { value: rgb(d.limb) }, uSleeve: { value: rgb(d.sleeve ?? d.limb) }, uHandC: { value: rgb(d.hand) }, uFootC: { value: rgb(d.foot) }, uGrip: { value: 0 }, uFlashC: u.uFlashC }
    const lg = limbGeometry(d.wing ? 'wing' : d.frog ? 'frog' : who === 'keith' ? 'mitt' : 'hoof', d.r)
    for (const o of [false, true]) { const m = new Mesh(lg, limbMaterial(o, lu)); m.frustumCulled = false; this.tilt.add(m) }
    this.root.traverse((o) => { o.userData.animal = this })
  }
  /** Paper crown with the drawn number. */
  number(n: number | null) {
    if (this.crown) { this.crown.removeFromParent(); this.crown = undefined }
    if (n === null) return
    const c = this.def.crown, g = this.crown = new Group(), hex = CROWN[this.who]
    g.add(new Mesh(crownGeo, flatPaint(hex, { side: 2 })), new Mesh(crownGeo, flatPaint(this.def.ink, { outline: true })))
    const cv = document.createElement('canvas'); cv.width = 192; cv.height = 96; const x = cv.getContext('2d')!; x.font = '900 92px "Londrina Solid", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 14; x.strokeStyle = this.def.ink; x.lineJoin = 'round'; x.strokeText(String(n), 96, 52); x.fillStyle = '#fffaf0'; x.fillText(String(n), 96, 52)
    const tx = new CanvasTexture(cv); tx.colorSpace = SRGBColorSpace
    g.add(new Mesh(badgeGeo, new MeshBasicMaterial({ map: tx, transparent: true, side: DoubleSide, toneMapped: false, depthWrite: false })))
    g.position.set(c[0], c[1] - this.def.neck[1], c[2] - this.def.neck[2]); g.scale.setScalar(c[3]); g.rotation.set(-0.08, 0, 0.1); this.headG.add(g)
    g.traverse((o) => { o.userData.animal = this })
  }
  crownOff() { const c = this.crown; if (c) { c.userData.free = true; this.crown = undefined; c.removeFromParent() } return c }
  /** Shows a face for a while, then goes back to the mood. */
  face(n: FaceName, secs = 1.2) { this.want = n; this.faceT = secs }
  mood(n: FaceName) { this.base = n }
  /** Mouth flaps while it makes a noise. */
  talk(secs = 0.5) { this.talkT = max(this.talkT, secs) }
  thump(v: number) { this.sq.v -= v }
  jiggle(x: number, y: number) { this.jx.v += x; this.jy.v += y }
  flash(c: string, v = 0.7) { (this.u.uFlashC.value as Color).copy(rgb(c)); this.u.uFlash.value = v }
  /** Point in the animal's own space → world. */
  world(x: number, y: number, z: number, o = V()) { return this.tilt.localToWorld(o.set(x, y, z)) }
  /** Where a carried thing's base sits, own space. */
  carryLocal(o: Vector3) { return this.who === 'paul' ? o.set(0, 0.86, 0.3) : o.set(0, this.H + (this.crown ? 0.1 : 0.04), 0.03) }
  headWorld(o = V()) { return this.headG.localToWorld(o.set(0, this.def.eyes[0][1] - this.def.neck[1], this.def.eyes[0][2] - this.def.neck[2])) }
  mouthWorld(o = V()) { return this.headG.localToWorld(o.set(this.def.mouthAt[0], this.def.mouthAt[1] - this.def.neck[1], this.def.mouthAt[2] - this.def.neck[2])) }

  update(dt: number) {
    const d = this.def, t = this.t += dt, sp = this.speed, run = clamp(sp / 3.2), u = this.u
    // ── stride
    const stride = 0.2 + run * 0.2, rate = sp / (stride * 2) * PI * 2 * 0.62
    this.ph += dt * (this.grounded ? (sp > 0.15 ? max(rate, 5) : 0) : 0)
    const go = clamp(sp / 0.6), bob = this.grounded ? abs(sin(this.ph)) * 0.055 * go : 0
    const dn = this.dance ? sin(t * 8.4 * 0.5 * 2) : 0
    // ── springs
    const s = this.sq.to(1 + (this.dance ? 0.07 * dn : 0) + (this.asleep ? 0.03 * sin(t * 2) - 0.05 : 0.012 * sin(t * 3.1)), dt); const sy = clamp(s, 0.45, 1.5), sx = 1 / sqrt(sy)
    this.squash.scale.set(sx, sy, sx)
    const lean = this.tumbling ? 0 : 1
    this.lx.to(clamp(this.accZ * 0.05 + run * 0.16, -0.5, 0.5) * lean, dt); this.lz.to((clamp(-this.accX * 0.045, -0.4, 0.4) + sin(this.ph) * 0.09 * go + (this.dance ? 0.16 * sin(t * 4.2) : 0)) * lean, dt)
    this.squash.rotation.set(this.lx.x, this.dance ? 0.3 * sin(t * 4.2) : 0, this.lz.x); this.squash.position.y = bob + (this.dance ? 0.05 * abs(dn) : 0)
    this.jx.to(0, dt); this.jy.to(0, dt); u.uJig.value.set(clamp(this.jx.x, -0.12, 0.12), clamp(this.jy.x, -0.12, 0.12), 0)
    u.uFat.value = damp(u.uFat.value, this.fat, 7, dt); u.uFlash.value = this.limb.uFlash.value = max(0, u.uFlash.value - dt * 3)
    // ── head: looks where it wants, never past the shoulder
    let yaw = 0, pit = 0
    if (this.look && !this.tumbling && !this.asleep) {
      this.root.worldToLocal(t1.copy(this.look)); const fy = d.eyes[0][1]
      const h = Math.hypot(t1.x, t1.z); yaw = clamp(Math.atan2(t1.x, t1.z), -1.15, 1.15); if (abs(Math.atan2(t1.x, t1.z)) > 2.4) yaw *= 0.3; pit = clamp(-Math.atan2(t1.y - fy, h + 0.2), -0.6, 0.6)
    }
    if (this.asleep) pit = 0.35 + 0.04 * sin(t * 2)
    this.hy.to(yaw * 0.85 + this.neck.y, dt); this.hx.to(pit * 0.7 + this.neck.x - this.lx.x * 0.7, dt); this.hz.to(this.neck.z - this.lz.x * 0.6 + (this.asleep ? 0.2 : 0) + sin(t * 0.7 + this.H) * 0.03, dt)
    const sk = this.shake > 0 ? sin(t * 60) * 0.12 * this.shake : 0; this.shake = max(0, this.shake - dt * 1.6)
    u.uHead.value.set(this.hx.x, this.hy.x + sk, this.hz.x); u.uUp.value = damp(u.uUp.value, this.headUp, 14, dt)
    this.headG.position.set(d.neck[0], d.neck[1] + u.uUp.value, d.neck[2]); const hr = u.uHead.value, a = hr.length(); this.headG.quaternion.setFromAxisAngle(t2.copy(hr).multiplyScalar(a > 1e-4 ? 1 / a : 0), a)
    // ── ears and tail trail behind
    this.ear.to(clamp(-this.hy.v * 0.05 - this.lz.v * 0.05, -0.8, 0.8), dt); const er = this.sq.v * 0.06 + run * 0.35 * sin(this.ph * 2)
    this.ears.forEach((m, i) => m.forEach((x) => { const k = i ? -1 : 1; x.rotation.set(0, -k * (0.25 + run * 0.5), k * clamp(-er, -0.9, 0.9) + this.ear.x * 0.6 + (this.asleep ? -k * 0.5 : 0)) }))
    this.tail.to(sin(this.ph) * 0.14 * go + sin(t * 2.3) * 0.05 - clamp(this.accX * 0.02, -0.2, 0.2) + (this.dance ? 0.2 * sin(t * 8.4) : 0), dt); u.uTail.value.set(this.tail.x, run * 0.1 + 0.02 * sin(t * 3))
    // ── face
    this.faceT -= dt; const F = FACES[this.asleep ? 'asleep' : this.tumbling && this.faceT <= 0 ? 'shock' : this.faceT > 0 ? this.want : this.base], k = 1 - exp(-16 * dt)
    for (let i = 0; i < 8; i++) this.f[i] += (F[i] - this.f[i]) * (i === 7 ? 1 : k)
    this.blink -= dt; if (this.blink < 0) { this.blink = rand(1.2, 4.5); this.blinkV = 1 } this.blinkV = max(0, this.blinkV - dt * 7)
    this.sacT -= dt; if (this.sacT < 0) { this.sacT = rand(0.4, 1.8); this.sac.set(rand(-0.35, 0.35), rand(-0.25, 0.25)) }
    let ex = this.sac.x, ey = this.sac.y; if (this.look) { this.headG.worldToLocal(t1.copy(this.look)); t1.y -= d.eyes[0][1] - d.neck[1]; const l = t1.length() + 0.01; ex = clamp(t1.x / l * 1.5, -0.85, 0.85) + this.sac.x * 0.15; ey = clamp(t1.y / l * 1.5, -0.75, 0.75) }
    this.eyes.forEach((m, i) => {
      const U = m.material.uniforms, sgn = i ? -1 : 1, v = U.uLook.value as Vector2; v.set(damp(v.x, ex, 18, dt), damp(v.y, ey, 18, dt)); U.uPupil.value = this.f[2] * (i ? 0.92 : 1.05)
      const lid = lerp(this.f[0], -1.3, max(this.blinkV > 0.5 ? 1 : this.blinkV * 2, 0)); (U.uLid.value as Vector4).set(lid, -this.f[1] * sgn, -1.4 + (this.f[5] > 0.8 ? 0.35 : 0), 0); U.uSwirl.value = F === FACES.dizzy ? 1 : 0
      const e = d.eyes[i][3] * (this.f[0] > 1.35 ? 1.14 : 1); m.scale.set(e, e * 1.08, e * 0.62)
      const b = this.brows[i], A = this.browAt[i]; b.position.set(A.x, A.y + this.f[3] * 0.045, A.z); b.rotation.set(0, sgn * 0.3, -this.f[4] * sgn)
    })
    this.talkT = max(0, this.talkT - dt); const op = this.op.to(max(this.f[6], this.talkT > 0 ? 0.35 + 0.55 * abs(sin(t * 22)) : 0), dt)
    if (this.mouth) (this.mouth.uniforms.uMouth.value as Vector4).set(this.f[5], clamp(op), 0.62 + 0.3 * abs(this.f[5]) - (this.f[6] > 0.35 && abs(this.f[5]) < 0.3 ? 0.35 : 0), this.f[7])
    for (const j of this.jaw) j.rotation.x = clamp(op, -0.05, 1.2) * (this.who === 'keith' ? 0.62 : 0.75)
    this.limbs(dt, go, run)
  }
  private limbs(dt: number, go: number, run: number) {
    const d = this.def, P = this.limb.uP.value, t = this.t, sqy = this.squash.scale.y, fl = this.tumbling || !this.grounded
    for (let i = 0; i < 2; i++) {
      const k = i ? -1 : 1, ph = this.ph + (i ? PI : 0), sh = P[i * 4].set(d.arm[0] * k * this.squash.scale.x * (1 + this.u.uFat.value * 1.5), d.arm[1] * sqy, d.arm[2]).applyEuler(this.squash.rotation); sh.y += this.squash.position.y
      const H = this.hand[i]
      if (this.hands) this.tilt.worldToLocal(t3.copy(this.hands[i]))
      else if (this.spinArms) t3.set(sh.x + k * 0.2, sh.y + cos(t * 24 + i) * 0.28, sh.z + sin(t * 24 + i) * 0.28)
      else if (fl) t3.set(sh.x + k * (0.2 + 0.06 * sin(t * 23 + i * 2)), sh.y + 0.16 + 0.12 * sin(t * 19 + i * 3), sh.z + 0.12 * cos(t * 21 + i))
      else if (this.paddle) t3.set(sh.x + k * 0.06, sh.y + 0.08 + 0.1 * sin(t * 18 + i * PI), sh.z + 0.26)
      else if (this.wave && !i) t3.set(sh.x + 0.18 + 0.09 * sin(t * 13), sh.y + 0.3, sh.z + 0.08)
      else if (this.dance) t3.set(sh.x + k * 0.17, sh.y + (sin(t * 4.2 + i * PI) > 0 ? 0.28 : -0.08), sh.z + 0.12)
      else t3.set(sh.x + k * (0.07 + run * 0.07), sh.y - 0.2 + 0.12 * run + 0.02 * sin(t * 2 + i), sh.z + 0.05 - sin(ph) * (0.1 + 0.13 * run) * go)
      const kk = 1 - exp(-(this.hands ? 30 : 17) * dt); H.lerp(t3, kk); const h = P[i * 4 + 3].copy(H)
      const len = t1.subVectors(h, sh).length(), sag = max(0, 0.34 - len) * 0.7 + 0.03; P[i * 4 + 1].copy(sh).lerp(h, 0.33); P[i * 4 + 1].x += k * sag * 0.9; P[i * 4 + 1].y -= sag * 0.35; P[i * 4 + 2].copy(sh).lerp(h, 0.7); P[i * 4 + 2].x += k * sag * 0.7; P[i * 4 + 2].y -= sag * 0.5
      // legs
      const L = 8 + i * 4, hip = P[L].set(d.leg[0] * k, d.leg[1] * sqy, d.leg[2]).applyEuler(this.squash.rotation); hip.y += this.squash.position.y
      const F = this.foot[i], st = 0.1 + run * 0.13
      if (fl) t3.set(hip.x + k * 0.05, hip.y - d.leg[1] * 0.75 + 0.05 * sin(t * 17 + i * 2), hip.z + 0.14 * sin(t * 20 + i * PI))
      else { const c = sin(ph), up = max(0, cos(ph)); t3.set(d.leg[0] * k * (1.05 + (this.dance ? 0.25 : 0)), up * (0.06 + run * 0.1) * go + (this.dance ? max(0, sin(t * 8.4 + i * PI)) * 0.08 : 0), d.leg[2] + c * st * go + (i ? -0.02 : 0.02)) }
      F.lerp(t3, 1 - exp(-(go > 0.1 || fl ? 40 : 12) * dt)); P[L + 3].copy(F); const kn = d.frog ? 0.17 : 0.03; const fwd = d.frog ? 0.05 : 0.07
      P[L + 1].copy(hip).lerp(F, 0.35); P[L + 1].x += k * kn; P[L + 1].z += fwd; if (d.frog) P[L + 1].y += 0.08; P[L + 2].copy(hip).lerp(F, 0.75); P[L + 2].x += k * kn * 0.6; P[L + 2].z += fwd * 0.3
      const pitch = fl ? 0.7 : max(0, cos(ph)) * 0.55 * go - max(0, sin(ph)) * 0.25 * go; if (i) this.limb.uFoot.value.y = pitch; else this.limb.uFoot.value.x = pitch
    }
  }
  /** Puts hands and feet where they belong at once (after a teleport). */
  settle() { for (let i = 0; i < 2; i++) { this.hand[i].set((i ? -1 : 1) * (this.def.arm[0] + 0.07), this.def.arm[1] - 0.2, 0.05); this.foot[i].set((i ? -1 : 1) * this.def.leg[0], 0, this.def.leg[2]) } }
  quat(o = q1) { return this.root.getWorldQuaternion(o) }
}
