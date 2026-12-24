// Anything that can be shoved, picked up or thrown.
import { Box3, Group, Mesh, Object3D, Quaternion, Vector3 } from 'three'
import { RAPIER, W, GR, grp, FIX, PROP, GUEST, type Body, type Col, ROOM } from './phys'
import { X } from './ctx'
import { S } from './sound'
import type { Guest } from './guest'
import { clamp, rand } from './animal'
export type Mat = 'wood' | 'metal' | 'soft' | 'glass' | 'china' | 'paper' | 'stone' | 'plastic' | 'food' | 'book'
const HIT: Record<Mat, string> = { wood: 'wood_knock', metal: 'bonk', soft: 'pillow', glass: 'baubles', china: 'china', paper: 'thud_box', stone: 'stone_slam', plastic: 'wood_knock', food: 'squish', book: 'book' }
const v = new Vector3(), q = new Quaternion()
export interface ThingOpts { mass?: number; mat?: Mat; name?: string; shape?: 'box' | 'ball' | 'cyl' | 'hull' | RAPIER.ColliderDesc[]; size?: [number, number, number]; kind?: Thing['kind']; lift?: boolean; damp?: number; bounce?: number; low?: number }
export class Thing {
  body: Body; cols: Col[] = []; size: [number, number, number]; mass: number; mat: Mat; name: string; kind: 'prop' | 'gift' | 'wrapped' | 'toy'; lift: boolean
  holder: Guest | null = null; thrower: Guest | null = null; hot = 0; private pv = new Vector3(); private quiet = 0.6; home = new Vector3(); homeQ = new Quaternion(); wob = 0; dead = false; baseScale = 1
  /** Interactions. poke = tapped or bumped by hand; use = the holder pressed the button; tick = every frame. */
  poke?: () => void; use?: (g: Guest) => void; tick?: (dt: number) => void; bump?: (speed: number) => void; useName = 'Use'; trampoline = 0; owner: Guest | null = null; data: any = {}
  constructor(public obj: Object3D, o: ThingOpts = {}) {
    this.mass = o.mass ?? 3; this.mat = o.mat ?? 'wood'; this.name = o.name ?? 'a thing'; this.kind = o.kind ?? 'prop'; this.lift = o.lift ?? true
    const p = obj.position, r = obj.quaternion; this.home.copy(p); this.homeQ.copy(r)
    if (o.size) this.size = o.size; else { const keep = [p.clone(), r.clone()] as const; p.set(0, 0, 0); r.identity(); obj.updateMatrixWorld(true); const b = new Box3().setFromObject(obj); this.size = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z]; this.data.c = [(b.max.x + b.min.x) / 2, (b.max.y + b.min.y) / 2, (b.max.z + b.min.z) / 2]; p.copy(keep[0]); r.copy(keep[1]) }
    this.body = W.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(r).setLinearDamping(o.damp ?? 0.35).setAngularDamping(o.damp ?? 0.7).setCanSleep(true))
    const [w, h, d] = this.size, c = this.data.c ?? [0, h / 2, 0], D = RAPIER.ColliderDesc
    let ds: RAPIER.ColliderDesc[]
    if (Array.isArray(o.shape)) ds = o.shape
    else if (o.shape === 'ball') ds = [D.ball(Math.max(w, h, d) / 2).setTranslation(c[0], c[1], c[2])]
    else if (o.shape === 'cyl') ds = [D.cylinder(h / 2, Math.min(w, d) / 2).setTranslation(c[0], c[1], c[2])]
    else if (o.shape === 'hull') ds = [hull(obj) ?? D.cuboid(w / 2, h / 2, d / 2).setTranslation(c[0], c[1], c[2])]
    else ds = [D.cuboid(w / 2, h / 2, d / 2).setTranslation(c[0], c[1], c[2])]
    for (const x of ds) this.cols.push(W.createCollider(x.setMass(this.mass / ds.length).setFriction(0.7).setRestitution(o.bounce ?? 0.18).setCollisionGroups(grp(PROP, FIX | PROP | GUEST)), this.body))
    if (o.low) { const [a, b, e] = [this.mass * w * w / 6, this.mass * w * w / 6, this.mass * d * d / 6]; for (const x of this.cols) x.setMass(0.001); this.body.setAdditionalMassProperties(this.mass, { x: c[0], y: h * o.low, z: c[2] }, { x: a, y: b, z: e }, { x: 0, y: 0, z: 0, w: 1 }, true) }
    obj.traverse((m) => { Object.defineProperty(m.userData, 'thing', { value: this, configurable: true, writable: true, enumerable: false }) }); this.body.sleep(); X.things.push(this)
  }
  get p() { return this.obj.position }
  center(o = new Vector3()) { const c = this.data.c; return o.set(c?.[0] ?? 0, c?.[1] ?? this.size[1] / 2, c?.[2] ?? 0).multiplyScalar(this.obj.scale.x).applyQuaternion(this.obj.quaternion).add(this.obj.position) }
  push(x: number, y: number, z: number, spin = 0) { if (this.holder || !this.body.isEnabled()) return; const m = this.mass; this.body.applyImpulse({ x: x * m, y: y * m, z: z * m }, true); if (spin) { const k = this.mass * this.size[0] * this.size[1] * 0.4 * spin; this.body.applyTorqueImpulse({ x: rand(-k, k), y: rand(-k, k), z: rand(-k, k) }, true) } }
  vel(o = v) { const l = this.body.linvel(); return o.set(l.x, l.y, l.z) }
  setVel(x: number, y: number, z: number) { this.body.setLinvel({ x, y, z }, true) }
  place(p: Vector3, r?: Quaternion) { this.obj.position.copy(p); if (r) this.obj.quaternion.copy(r); this.body.setTranslation(p, true); this.body.setRotation(this.obj.quaternion, true); this.body.setLinvel({ x: 0, y: 0, z: 0 }, true); this.body.setAngvel({ x: 0, y: 0, z: 0 }, true); this.pv.set(0, 0, 0); this.quiet = 0.15 }
  /** Off = carried or hidden: no collisions, moved by hand. */
  solid(on: boolean) { if (this.body.isEnabled() === on) return; if (on) { this.body.setEnabled(true); this.body.setTranslation(this.obj.position, true); this.body.setRotation(this.obj.quaternion, true); this.quiet = 0.1 } else this.body.setEnabled(false) }
  update(dt: number) {
    if (this.wob > 0) { this.wob = Math.max(0, this.wob - dt * 2.4); const k = 1 + 0.14 * this.wob * Math.sin(this.wob * 26); this.obj.scale.set(this.baseScale * (2 - k), this.baseScale * k, this.baseScale * (2 - k)) }
    this.hot = Math.max(0, this.hot - dt); this.quiet = Math.max(0, this.quiet - dt)
    if (this.body.isEnabled() && !this.body.isSleeping()) {
      const t = this.body.translation(), r = this.body.rotation(); this.obj.position.set(t.x, t.y, t.z); this.obj.quaternion.set(r.x, r.y, r.z, r.w)
      this.vel(); const dv = v.distanceTo(this.pv); if (dv > 2.1 && this.quiet <= 0) { const k = clamp((dv - 1.6) / 7), big = this.mass > 14; S.play(big ? (this.mass > 40 && dv > 5 ? 'piano_smash' : 'wood_crash') : HIT[this.mat], { v: 0.18 + k * 0.75, r: big ? rand(0.8, 1) : rand(0.9, 1.15), x: t.x }); this.quiet = 0.16; this.bump?.(dv); if (big && dv > 4) X.fx.puff(this.p, 5, 0.1) }
      this.pv.copy(v)
      // never lose anything: back into the room if it gets out
      if (t.y < -1 || Math.abs(t.x) > 5.2 || t.z < -4.2 || t.z > 5 || t.y > 6) { this.place(q1.set(clamp(t.x, ROOM.x0 + 0.8, ROOM.x1 - 0.8), 1.8, clamp(t.z, -2, 2.4))); this.setVel(0, 0, 0) }
      void GR
    }
    this.tick?.(dt)
  }
  remove() { this.dead = true; if (this.holder) this.holder.holding = null; this.holder = null; this.obj.removeFromParent(); W.removeRigidBody(this.body); X.things.splice(X.things.indexOf(this), 1) }
  /** Shadow footprint on the ground, in the thing's own yaw. */
  foot() { v.set(0, 0, 1).applyQuaternion(this.obj.quaternion); const up = Math.abs(new Vector3(0, 1, 0).applyQuaternion(q.copy(this.obj.quaternion)).y); const [w, h, d] = this.size, s = this.obj.scale.x; return { yaw: Math.atan2(v.x, v.z), hx: w / 2 * s, hz: (d * up + h * (1 - up)) / 2 * s } }
}
const q1 = new Vector3()
function hull(o: Object3D) {
  const keep = [o.position.clone(), o.quaternion.clone()] as const; o.position.set(0, 0, 0); o.quaternion.identity(); o.updateMatrixWorld(true)
  const p: number[] = []; o.traverse((m) => { if (!(m instanceof Mesh)) return; const a = m.geometry.attributes.position, s = Math.max(1, Math.floor(a.count / 160)); for (let i = 0; i < a.count; i += s) { v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); p.push(v.x, v.y, v.z) } })
  o.position.copy(keep[0]); o.quaternion.copy(keep[1]); return RAPIER.ColliderDesc.convexHull(new Float32Array(p))
}
export { hull }
void Group
