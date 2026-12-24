// Big Linda, the half of her that got in: head, ears, hat and a trunk that reaches the whole room.
import { BufferAttribute, BufferGeometry, CapsuleGeometry, Group, Mesh, SphereGeometry, Vector2, Vector3, Vector4, type ShaderMaterial } from 'three'
import { DEFS, type AnimalDef } from './parts'
import { bodyMaterial, bodyUniforms, eyeMaterial, flatPaint, mouthMaterial, rgb, trunkMaterial } from './paint'
import { clamp, damp, FACES, lerp, rand, Spring, type FaceName } from './animal'
const { sin, cos, PI, max, min, abs } = Math
const v1 = new Vector3(), v2 = new Vector3()
export const LINDA_AT = new Vector3(2.3, 0, -2.86)

function trunkGeo() { const R = 34, S = 14, p: number[] = [], n: number[] = [], id: number[] = []; for (let i = 0; i <= R; i++) for (let j = 0; j < S; j++) { const a = j / S * PI * 2; p.push(cos(a), sin(a), i / R * 0.999); n.push(cos(a), sin(a), 0) } for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + (j + 1) % S; id.push(a, b, a + S, b, b + S, a + S) }
  const k = p.length / 3; p.push(0, 0, 1); n.push(0, 0, 1); for (let j = 0; j < S; j++) { const a = j / S * PI * 2; p.push(cos(a) * 0.98, sin(a) * 0.98, 1); n.push(0, 0, 1) } for (let j = 0; j < S; j++) id.push(k, k + 1 + j, k + 1 + (j + 1) % S)
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); g.setIndex(id); return g }

export class Linda {
  root = new Group(); headG = new Group(); u = bodyUniforms(); def: AnimalDef
  /** Trunk tip, world space. Set `reach` to send it somewhere; null = swinging about. */
  tip = new Vector3(); reach: Vector3 | null = null; private tipV = new Vector3(); puffs = 0
  look: Vector3 | null = null; neck = new Vector3(); private earS = new Spring(0, 70, 5); private hx = new Spring(0, 60, 11); private hy = new Spring(0, 60, 11); private hz = new Spring(0, 60, 9); private sq = new Spring(1, 120, 9); private op = new Spring(0, 200, 16)
  private ears: Mesh[][] = []; private hat: Mesh[] = []; private eyes: Mesh<SphereGeometry, ShaderMaterial>[] = []; private brows: Mesh[] = []; private browAt: Vector3[] = []; private mouth!: ShaderMaterial
  private f = [...FACES.calm] as number[]; private want: FaceName = 'calm'; private base: FaceName = 'calm'; private faceT = 0; private blink = 2; private blinkV = 0; private t = 0; talkT = 0
  private tu = { uP: { value: [new Vector3(), new Vector3(), new Vector3(), new Vector3()] }, uR: { value: new Vector2(0.2, 0.078) }, uPuff: { value: 0 }, uC: { value: rgb('#efeae4') }, uInk: { value: rgb('#4a4454') } }
  /** Seconds she is looking elsewhere and sees no crimes. */
  away = 0; shiver = 0
  constructor() {
    const d = this.def = DEFS.linda, u = this.u; this.root.position.copy(LINDA_AT); u.uNeck.value.fromArray(d.neck); u.uInk.value = rgb(d.ink); u.uTop.value = d.height; this.headG.position.fromArray(d.neck); this.root.add(this.headG)
    const mb = bodyMaterial(u), mo = bodyMaterial(u, { outline: true }), rb = bodyMaterial(u, { rigid: true }), ro = bodyMaterial(u, { rigid: true, outline: true })
    for (const p of d.parts) {
      if (p.name === 'body') { for (const m of [mb, mo]) { const x = new Mesh(p.geo, m); x.frustumCulled = false; this.root.add(x) } continue }
      if (p.name === 'mouth') { this.mouth = mouthMaterial(u); this.mouth.uniforms.uAsp.value = p.wd! / p.ht!; const x = new Mesh(p.geo, this.mouth); x.renderOrder = 3; x.frustumCulled = false; this.root.add(x); continue }
      const add = (g: BufferGeometry, s: number) => [rb, ro].map((m) => { const x = new Mesh(g, m); x.position.set(p.at[0] * s, p.at[1] - d.neck[1], p.at[2] - d.neck[2]); this.headG.add(x); return x })
      if (p.name === 'hat') { this.hat = add(p.geo, 1); this.hat.forEach((h) => (h.rotation.z = -0.28)); continue }
      this.ears.push(add(p.geo, 1)); const g = p.geo.clone(), P = g.attributes.position.array as Float32Array, N = g.attributes.normal.array as Float32Array, I = g.index!.array as Uint16Array
      for (let i = 0; i < P.length; i += 3) { P[i] *= -1; N[i] *= -1 } for (let i = 0; i < I.length; i += 3) { const s = I[i]; I[i] = I[i + 1]; I[i + 1] = s } this.ears.push(add(g, -1))
    }
    const E = new SphereGeometry(1, 20, 14)
    d.eyes.forEach((e, i) => { const m = new Mesh(E, eyeMaterial()); m.position.set(e[0], e[1] - d.neck[1], e[2] - d.neck[2]); m.scale.set(e[3], e[3] * 1.1, e[3] * 0.6); m.rotation.y = (i ? -1 : 1) * 0.3; m.material.uniforms.uSkin.value = rgb('#d9cfd6'); m.material.uniforms.uInk.value = u.uInk.value; this.headG.add(m); this.eyes.push(m)
      const b = new Mesh(new CapsuleGeometry(0.02, d.brow[3], 3, 6).rotateZ(PI / 2), flatPaint(d.ink)), at = new Vector3((i ? -1 : 1) * d.brow[0], d.brow[1] - d.neck[1], d.brow[2] - d.neck[2] + 0.02); b.position.copy(at); this.browAt.push(at); this.headG.add(b); this.brows.push(b) })
    const tg = trunkGeo(); for (const o of [false, true]) { const m = new Mesh(tg, trunkMaterial(o, this.tu)); m.frustumCulled = false; this.root.add(m) }
    this.tip.copy(LINDA_AT).add(v1.set(0, 0.4, 1.3)); this.root.traverse((o) => { o.userData.linda = this })
  }
  face(n: FaceName, secs = 1.4) { this.want = n; this.faceT = secs }
  mood(n: FaceName) { this.base = n }
  thump(v: number) { this.sq.v -= v }
  flap(v = 6) { this.earS.v += v }
  /** Is the end of the trunk where it was sent? */
  there(d = 0.16) { return !!this.reach && this.tip.distanceTo(this.reach) < d }
  update(dt: number) {
    const t = this.t += dt, d = this.def, u = this.u; this.away = max(0, this.away - dt); this.shiver = max(0, this.shiver - dt)
    const q = this.sq.to(1 + 0.008 * sin(t * 1.7), dt); this.root.scale.set(1 / Math.sqrt(q), q, 1); this.root.rotation.z = this.shiver > 0 ? sin(t * 44) * 0.012 : 0
    let yaw = 0.12 * sin(t * 0.5), pit = 0.03 * sin(t * 0.8); if (this.look) { this.root.worldToLocal(v1.copy(this.look)); yaw = clamp(Math.atan2(v1.x, v1.z + 0.4), -0.75, 0.75); pit = clamp(-Math.atan2(v1.y - 1.5, Math.hypot(v1.x, v1.z)), -0.3, 0.35) }
    this.hy.to(yaw * 0.7 + this.neck.y, dt); this.hx.to(pit * 0.6 + this.neck.x, dt); this.hz.to(this.neck.z + 0.05 * sin(t * 0.6), dt); u.uHead.value.set(this.hx.x, this.hy.x, this.hz.x); const a = u.uHead.value.length(); this.headG.quaternion.setFromAxisAngle(v1.copy(u.uHead.value).multiplyScalar(a > 1e-4 ? 1 / a : 0), a)
    this.earS.to(0.12 * sin(t * 1.3) - this.hy.v * 0.1, dt); this.ears.forEach((e, i) => e.forEach((m) => { const s = i ? -1 : 1; m.rotation.set(0, -s * (0.42 + this.earS.x * 0.9), s * (this.earS.x * 0.18)) })); this.hat.forEach((h) => (h.rotation.z = -0.28 - this.hz.v * 0.06 + this.hy.v * 0.03))
    // trunk tip chases its target like a heavy hose
    if (!this.reach) v2.set(sin(t * 0.9) * 0.42, 0.42 + 0.14 * sin(t * 1.7), 1.18 + 0.12 * cos(t * 0.9)).add(this.root.position); else v2.copy(this.reach)
    const k = this.reach ? 130 : 34, c = this.reach ? 19 : 8; for (let i = 0; i < 3; i++) { this.tipV.addScaledVector(v1.subVectors(v2, this.tip), k * dt / 3).multiplyScalar(Math.exp(-c * dt / 3)); this.tip.addScaledVector(this.tipV, dt / 3) } this.tip.y = max(0.08, this.tip.y)
    const P = this.tu.uP.value; this.headG.updateMatrix(); P[0].set(0, d.trunk![1] - d.neck[1], d.trunk![2] - d.neck[2] - 0.12).applyMatrix4(this.headG.matrix); this.root.worldToLocal(P[3].copy(this.tip)); const far = P[3].distanceTo(P[0])
    P[1].copy(P[0]).add(v1.set(this.hy.x * 0.3, -0.12, 0.42 + far * 0.12)); P[2].copy(P[3]).lerp(P[0], 0.18); P[2].y += this.reach ? 0.3 + far * 0.12 : -0.05; P[2].z += this.reach ? 0 : 0.34
    this.tu.uR.value.set(0.205, clamp(0.088 - far * 0.006, 0.05, 0.09)); this.puffs = damp(this.puffs, 0, 3, dt); this.tu.uPuff.value = this.puffs
    // face
    this.faceT -= dt; const F = FACES[this.faceT > 0 ? this.want : this.base]; for (let i = 0; i < 8; i++) this.f[i] = i === 7 ? F[i] : damp(this.f[i], F[i], 13, dt)
    this.blink -= dt; if (this.blink < 0) { this.blink = rand(1.8, 5); this.blinkV = 1 } this.blinkV = max(0, this.blinkV - dt * 6)
    let ex = 0.3 * sin(t * 0.7), ey = 0; if (this.look) { this.headG.worldToLocal(v1.copy(this.look)); const l = v1.length() + 0.01; ex = clamp(v1.x / l * 1.6, -0.85, 0.85); ey = clamp((v1.y - 0.3) / l * 1.5, -0.8, 0.6) }
    this.eyes.forEach((m, i) => { const U = m.material.uniforms, s = i ? -1 : 1, L = U.uLook.value as Vector2; L.set(damp(L.x, ex, 9, dt), damp(L.y, ey, 9, dt)); U.uPupil.value = this.f[2] * 1.1; (U.uLid.value as Vector4).set(lerp(this.f[0], -1.3, min(1, this.blinkV * 2)), -this.f[1] * s, -1.4, 0); U.uSwirl.value = F === FACES.dizzy ? 1 : 0; const b = this.brows[i]; b.position.set(this.browAt[i].x, this.browAt[i].y + this.f[3] * 0.07, this.browAt[i].z); b.rotation.set(0, s * 0.25, -this.f[4] * s) })
    this.talkT = max(0, this.talkT - dt); const o = this.op.to(max(this.f[6], this.talkT > 0 ? 0.5 + 0.4 * abs(sin(t * 17)) : 0), dt); (this.mouth.uniforms.uMouth.value as Vector4).set(this.f[5], clamp(o), 0.72, 0)
  }
}
