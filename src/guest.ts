// A party guest: body, hands, bad ideas. The player and the five others are the same class.
import { CapsuleGeometry, CylinderGeometry, Group, Mesh, Quaternion, SphereGeometry, Vector3 } from 'three'
import { Animal, clamp, damp, lerp, rand, wrapA, type FaceName } from './animal'
import { X } from './ctx'
import { flatPaint } from './paint'
import type { Who } from './parts'
import { FIX, GUEST, grp, PROP, RAPIER, ROOM, under, W, type Body, type Col } from './phys'
import { S } from './sound'
import { Thing } from './thing'
const { sin, cos, PI, abs, max, min, hypot, atan2 } = Math
const R = 0.2, CY = 0.42, Y = new Vector3(0, 1, 0)
const a1 = new Vector3(), a2 = new Vector3(), a3 = new Vector3(), qa = new Quaternion(), qb = new Quaternion()
export type Status = 'sob' | 'dance' | 'sleep' | 'freeze' | 'panic' | 'blind' | 'float' | 'foam' | 'stink' | 'bitten' | 'slow'
const VOICE: Record<Who, [string, number]> = { keith: ['croc', 1.15], brenda: ['hen', 1], paul: ['giraffe', 0.9], norman: ['moose', 1], susan: ['sheep', 1.05], doug: ['frog', 1] }
/** Seconds between special moves. */
export const COOL = 3.6
export interface Target { t?: Thing; g?: Guest; d: number }

export class Guest {
  animal: Animal; pos = new Vector3(); yaw = 0; vel = new Vector3(); body: Body; col: Col; n = 0; me = false
  /** Where it wants to go, −1…1 each way. */
  want = new Vector3(); jumpQ = 0; jumpHeld = false; grounded = true; private air = 0; private vy = 0; private still = 0
  holding: Thing | null = null; private holdT = 0; private from = new Vector3(); private fromQ = new Quaternion(); private holdYaw = 0; front = 0; private frontK = 0
  st: Record<Status, number> = { sob: 0, dance: 0, sleep: 0, freeze: 0, panic: 0, blind: 0, float: 0, foam: 0, stink: 0, bitten: 0, slow: 0 }
  tum = 0; private up = 0; private q = new Quaternion(); safe = 0; tug: Tug | null = null; cool = 0; busy = 0; inside = false; fat = 0; private slipT = 0; swingT = 0; private stepT = 0
  /** In Linda's trunk: moved by hand. */
  lifted = false
  dash: null | { v: number; steer: number; hit: (g: Guest) => void; wall: () => void } = null; roll = 0; private rollA = 0; stuck: { t: Thing; o: Vector3; q: Quaternion }[] = []; turn = 0; private turnK = 0; lookAt: Vector3 | null = null
  /** Something stuck on the face: plunger, cake. */
  mask: Thing | null = null; private lastAx = new Vector3(); happy = 0; rides: Thing | null = null; lift = 0
  private tongue?: Group; private tongueTip?: Mesh; private tongueRod?: Mesh; private tk = 0; private tAt = new Vector3()
  constructor(public who: Who) {
    this.animal = new Animal(who); X.scene.add(this.animal.root)
    this.body = W.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, CY, 0).lockRotations().setLinearDamping(0.05).setAngularDamping(1.2).setCanSleep(false))
    this.col = W.createCollider(RAPIER.ColliderDesc.capsule(CY - R, R).setMass(11).setFriction(0).setRestitution(0.05).setCollisionGroups(grp(GUEST, FIX | PROP | GUEST)), this.body)
    X.guests.push(this)
  }
  get name() { return this.animal.def && NAMES[this.who] }
  get H() { return this.animal.H }
  /** Can it do things on purpose right now? */
  get can() { const s = this.st; return !this.inside && !this.lifted && this.tum <= 0 && this.up <= 0.2 && !this.tug && this.busy <= 0 && !s.sleep && !s.freeze && !s.float && !s.bitten && !this.dash && !this.roll }
  chest(o = new Vector3()) { return this.tum > 0 ? o.copy(this.pos).add(a3.set(0, CY, 0).applyQuaternion(this.q)) : o.set(this.pos.x, this.pos.y + 0.55, this.pos.z) }
  /** A point in front, on the floor. */
  point(d: number, o = new Vector3()) { return o.set(this.pos.x + sin(this.yaw) * d, this.pos.y, this.pos.z + cos(this.yaw) * d) }
  ahead(o = new Vector3()) { return o.set(sin(this.yaw), 0, cos(this.yaw)) }
  dist(p: Vector3) { return hypot(p.x - this.pos.x, p.z - this.pos.z) }
  cry(r = 1, v = 0.75) { const [n, k] = VOICE[this.who]; S.play(n, { v, r: r * k * rand(0.94, 1.08), x: this.pos.x }); this.animal.talk(0.45) }
  face(n: FaceName, s = 1.2) { this.animal.face(n, s) }
  word(t: string, c = '#ffd23f', s = 0.5) { X.fx.word(t, this.animal.headWorld(new Vector3()).add(a3.set(0, 0.35, 0)), c, s) }
  place(x: number, z: number, yaw = 0, y = 0) { this.pos.set(x, y, z); this.yaw = yaw; this.body.setEnabled(true); this.upright(); this.body.setTranslation({ x, y: y + CY + 0.01, z }, true); this.body.setLinvel({ x: 0, y: 0, z: 0 }, true); this.vel.set(0, 0, 0); this.up = 0; this.inside = false; this.lifted = false; this.animal.root.visible = true; this.animal.settle() }
  /** Clean slate for a new party. */
  reset() { if (this.holding) this.release(); this.clearMask(); this.tug = null; this.dash = null; this.roll = 0; this.stuck = []; this.tum = 0; this.busy = 0; this.cool = 0; this.fat = 0; this.happy = 0; this.turn = 0; this.front = 0; this.lift = 0; this.rides = null; this.lookAt = null; this.want.set(0, 0, 0); for (const k in this.st) this.st[k as Status] = 0; const a = this.animal; a.dance = 0; a.asleep = false; a.neck.set(0, 0, 0); a.headUp = 0; a.wave = 0; a.spinArms = 0; a.paddle = 0; a.mood('calm') }
  private upright() { this.tum = 0; this.body.setEnabledRotations(false, false, false, true); this.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true); this.body.setAngvel({ x: 0, y: 0, z: 0 }, true); this.col.setFriction(0) }
  setVel(x: number, y: number, z: number) { this.body.setLinvel({ x, y, z }, true); this.vel.set(x, y, z) }
  // ───────── hands
  /** What E would act on. */
  find(): Target | null {
    let best: Target | null = null, bs = 9; const see = (p: Vector3) => { const a = abs(wrapA(atan2(p.x - this.pos.x, p.z - this.pos.z) - this.yaw)); return a }
    for (const t of X.things) {
      if (t.holder || !t.lift || !t.body.isEnabled() || t.data.no) continue
      const c = t.center(a1), half = max(t.size[0], t.size[2]) * 0.4 * t.obj.scale.x, d = this.dist(c) - half, dy = c.y - this.pos.y; if (d > 0.85 || dy < -0.7 || dy > 1.75) continue
      const s = max(0, d) + see(c) * 0.32 - (t.kind === 'prop' ? 0 : 0.45) + t.mass * 0.004; if (s < bs) { bs = s; best = { t, d } }
    }
    for (const g of X.guests) { if (g === this || g.inside) continue; const d = this.dist(g.pos) - 0.25; if (d > 0.85 || abs(g.pos.y - this.pos.y) > 1) continue; const s = max(0, d) + see(g.pos) * 0.32 - (g.holding ? 0.3 : -0.15); if (s < bs) { bs = s; best = { g, d } } }
    return best
  }
  /** The E button. */
  act() {
    if (this.tug) { this.tug.pull(this); return }
    if (!this.can) return
    if (this.holding) { this.throwIt(); return }
    const f = this.find(); if (!f) { this.animal.thump(1.4); S.play('whoosh', { v: 0.25, r: 1.5 }); return }
    if (f.t) { if (X.grab(this, f.t)) this.take(f.t) } else if (f.g!.holding) X.steal(this, f.g!); else this.shove(f.g!)
  }
  shove(g: Guest) { this.faceTo(g.pos); this.animal.thump(3); S.play('slap', { x: this.pos.x }); g.knock(this.ahead(a2), 4.2, this, 0.8); this.face('smug') }
  faceTo(p: Vector3) { this.yaw = atan2(p.x - this.pos.x, p.z - this.pos.z) }
  take(t: Thing) {
    if (this.holding) this.release(); if (t.holder) { t.holder.holding = null } if (this.mask === t) this.clearMask()
    this.holding = t; t.holder = this; t.thrower = null; t.hot = 0; t.solid(false); this.from.copy(t.obj.position); this.fromQ.copy(t.obj.quaternion); this.holdT = 0; this.holdYaw = rand(-0.12, 0.12); this.animal.thump(3); S.play('whoosh', { v: 0.35, r: t.mass > 14 ? 0.7 : 1.2, x: this.pos.x })
    if (t.mass > 14) { this.face('strain', 1.5); S.play('strain', { v: 0.5, max: 0.8 }) } else this.face('happy', 0.7); X.onTake(this, t)
  }
  /** Lets go; the thing drops where it is. */
  release() { const t = this.holding; if (!t) return null; this.holding = null; t.holder = null; t.obj.visible = true; t.solid(true); return t }
  /** Throws at whoever is roughly in front. */
  throwIt(at?: Vector3, pow = 1) {
    const heavy = this.holding ? clamp(this.holding.mass / 40) : 0, t = this.release(); if (!t) return null
    const sp = lerp(9.5, 5.6, heavy) * pow; let to = at; if (!to) { let b = 9; for (const g of X.guests) { if (g === this || g.inside) continue; const d = this.dist(g.pos), w = abs(wrapA(atan2(g.pos.x - this.pos.x, g.pos.z - this.pos.z) - this.yaw)); if (d < 6 && w < 0.62 && d + w * 4 < b) { b = d + w * 4; to = g.chest(a1).addScaledVector(g.vel, d / sp * 0.8) } } }
    if (!to) to = this.point(3.4 - heavy * 1.6, a1).setY(this.pos.y + 0.3); else this.faceTo(to)
    const p = t.obj.position, dx = to.x - p.x, dz = to.z - p.z, d = max(0.4, hypot(dx, dz)), T = d / sp, c = t.size[1] / 2; t.setVel(dx / T, clamp((to.y - c - p.y + 0.5 * 17 * T * T) / T, -5, 8), dz / T); t.body.setAngvel({ x: rand(-6, 6), y: rand(-6, 6), z: rand(-6, 6) }, true)
    t.hot = 1.3; t.thrower = this; this.animal.thump(-4); this.animal.jiggle(0, 1); this.face('smug', 0.8); S.play('whoosh', { x: this.pos.x, r: lerp(1.1, 0.7, heavy) }); X.onThrow(this, t); return t
  }
  /** The F button. */
  useIt() { const t = this.holding; if (!t || !this.can) return; if (t.kind === 'wrapped') { X.rip(this, t); return } if (t.use) { t.use(this); X.onUse(this, t) } else { t.wob = 1; S.play('shake_box'); this.face('o', 0.6) } }
  eat(t: Thing) { t.remove(); this.fat = min(0.3, this.fat + 0.1); this.face('joy', 1); this.animal.talk(0.9); S.play('crunch_eat', { x: this.pos.x }); X.fx.spray(this.animal.mouthWorld(new Vector3()), 'crumb', 10, { v: 1.4 }); this.happy += 0.2; if (this.fat > 0.25 && Math.random() < 0.6) X.co.run(this.burp()) }
  private *burp() { yield 0.9; S.play('burp', { x: this.pos.x }); this.word('BURP', '#9bd06a', 0.4); X.fx.spray(this.animal.mouthWorld(new Vector3()), 'stink', 3, { up: 1 }) }
  /** Swings what it's holding (a cushion). */
  swing(t: Thing) { if (this.swingT > 0) return; this.swingT = 0.34; S.play('whoosh', { x: this.pos.x }); for (const g of X.guests) if (g !== this && this.dist(g.pos) < 1.5 && abs(wrapA(atan2(g.pos.x - this.pos.x, g.pos.z - this.pos.z) - this.yaw)) < 1.2) { S.play('pillow'); X.fx.spray(g.chest(a1), 'feather', 9, { g: 1.2, drag: 2.5 }); g.knock(a2.subVectors(g.pos, this.pos).normalize(), 4.6, this, 0.7) } void t }
  tugWith(v: Guest, done?: (won: boolean) => void) { if (this.tug || v.tug || !v.holding) return null; return new Tug(this, v, done) }
  // ───────── things that happen to it
  knock(dir: Vector3, power = 4, by: Guest | null = null, secs = 1.1) {
    if (this.inside || this.lifted || this.safe > 0 || this.st.freeze > 0 && power < 5) return false
    const s = this.st; s.sleep = 0; s.freeze = 0; s.bitten = 0; this.dash = null; this.roll && this.unroll(); if (this.tug) this.tug.end(this.tug.a === this ? this.tug.b : this.tug.a, true)
    const t = this.release(); if (t) { t.setVel(dir.x * 1.6 + rand(-0.8, 0.8), 3.4, dir.z * 1.6 + rand(-0.8, 0.8)); t.thrower = this; t.hot = 0 }
    if (this.me) secs *= 0.75; this.tum = secs; this.q.setFromAxisAngle(Y, this.yaw); this.body.setRotation(this.q, true); this.body.setEnabledRotations(true, true, true, true); this.col.setFriction(0.5)
    const l = hypot(dir.x, dir.z) || 1; this.setVel(dir.x / l * power, 2.2 + power * 0.42 + max(0, dir.y) * 2, dir.z / l * power); this.body.setAngvel({ x: dir.z / l * power * 1.7 + rand(-1, 1), y: rand(-4, 4), z: -dir.x / l * power * 1.7 + rand(-1, 1) }, true)
    this.face(power > 6 ? 'dizzy' : 'shock', secs + 0.4); this.cry(power > 6 ? 1.2 : 1.05); this.animal.flash('#ffffff', 0.55); X.fx.spray(this.chest(a1), 'star', power > 6 ? 8 : 5, { v: 2.2, s: 0.2 }); if (by?.me || this.me) X.shake = max(X.shake, min(0.55, power * 0.06)); X.onHit(this, by); return true
  }
  set(s: Status, secs: number) { if (this.inside) return; if (this.me && (s === 'sleep' || s === 'freeze' || s === 'panic' || s === 'sob' || s === 'dance')) secs *= 0.55; this.st[s] = max(this.st[s], secs); if (s === 'sleep') { const t = this.release(); t?.setVel(0, 1, 0) } }
  wear(t: Thing, secs = 5) { this.clearMask(); if (t.holder) t.holder.release(); this.mask = t; t.solid(false); t.data.no = true; this.set('blind', secs); this.face('shock', 1) }
  clearMask() { const t = this.mask; if (!t) return; this.mask = null; t.data.no = false; this.st.blind = 0; t.solid(true); this.ahead(a1); t.setVel(a1.x * 2.6, 3, a1.z * 2.6); S.play('pop', { x: this.pos.x }) }
  /** Picked up by the trunk. */
  pickUp() { const t = this.release(); t?.setVel(0, 1, 0); if (this.tug) this.tug.end(this.tug.a === this ? this.tug.b : this.tug.a, true); this.dash = null; if (this.roll) this.unroll(); if (this.tum > 0) this.getUp(); for (const k in this.st) this.st[k as Status] = 0; this.lifted = true; this.body.setEnabled(false); this.face('scared', 3); this.cry(1.3) }
  putDown(v: Vector3) { if (!this.lifted) return; this.lifted = false; const p = this.pos; this.place(clamp(p.x, ROOM.x0 + 0.3, ROOM.x1 - 0.3), clamp(p.z, ROOM.z0 + 0.3, ROOM.z1 - 0.3), this.yaw, max(0, p.y)); this.safe = 0; this.knock(v, 4, null, 1); this.setVel(v.x, v.y, v.z) }
  /** Shuts it away inside something (chest, chimney). */
  hide() { this.release(); this.clearMask(); this.inside = true; this.body.setEnabled(false); this.animal.root.visible = false }
  unhide(p: Vector3, v: Vector3) { this.inside = false; this.animal.root.visible = true; this.place(clamp(p.x, ROOM.x0 + 0.4, ROOM.x1 - 0.4), clamp(p.z, ROOM.z0 + 0.4, ROOM.z1 - 0.3), this.yaw, p.y); this.safe = 0; this.knock(v, hypot(v.x, v.z), null, 1); this.setVel(v.x, v.y, v.z) }
  // ───────── special moves
  special() { if (this.tug) { this.tug.pull(this); return false } if (!this.can || this.cool > 0) return false; this.cool = COOL; X.co.run(MOVES[this.who](this)); X.onMove(this); return true }
  /** Nearest guest roughly in front. */
  foe(range = 4, cone = 0.9): Guest | null { let b: Guest | null = null, bs = 99; for (const g of X.guests) { if (g === this || g.inside) continue; const d = this.dist(g.pos), w = abs(wrapA(atan2(g.pos.x - this.pos.x, g.pos.z - this.pos.z) - this.yaw)); if (d < range && w < cone && d + w * 2 < bs) { bs = d + w * 2; b = g } } return b }
  unroll() { this.roll = 0; this.rollA = 0; this.animal.paddle = 0; this.animal.tilt.position.set(0, 0, 0); for (const s of this.stuck) { s.t.data.no = false; s.t.solid(true); s.t.setVel(rand(-5, 5), rand(3, 5), rand(-5, 5)); s.t.hot = 0.9; s.t.thrower = this } if (this.stuck.length) { S.play('pop'); this.word('PLOP', '#ffffff') } this.stuck = [] }
  tongueTo(k: number, at: Vector3) { if (!this.tongue) { const m = flatPaint('#ef6b86'), g = this.tongue = new Group(); this.tongueRod = new Mesh(new CylinderGeometry(0.035, 0.05, 1, 8).translate(0, 0.5, 0).rotateX(PI / 2), m); this.tongueTip = new Mesh(new SphereGeometry(0.085, 12, 9), m); g.add(this.tongueRod, this.tongueTip); X.scene.add(g) } this.tk = k; this.tAt.copy(at) }

  // ───────── every physics step
  step(h: number) {
    const s = this.st; for (const k in s) s[k as Status] = max(0, s[k as Status] - h); this.busy = max(0, this.busy - h); this.cool = max(0, this.cool - h); this.safe = max(0, this.safe - h); this.jumpQ = max(0, this.jumpQ - h); this.slipT = max(0, this.slipT - h); this.swingT = max(0, this.swingT - h); this.front = max(0, this.front - h); this.up = max(0, this.up - h); if (!s.float) this.fat = max(0, this.fat - h * 0.006)
    if (this.inside || this.lifted) return
    const b = this.body, lv = b.linvel(), V = this.vel.set(lv.x, lv.y, lv.z)
    if (this.tum > 0) { this.tum -= h; if (this.tum <= 0 && V.length() > 2.4 && this.tum > -0.9) this.tum = 0.05; if (this.tum <= 0) this.getUp(); return }
    if (this.tug) { this.tug.hold(this, h); return }
    // ── ground
    const g = under(this.pos.x, this.pos.y + 0.32, this.pos.z, 0.42, undefined, b), was = this.grounded; this.still = abs(V.y) < 0.25 ? this.still + h : 0; this.grounded = (!!g && g.y < this.pos.y + 0.28 && V.y < 1.2) || this.still > 0.12
    if (this.grounded) { if (!was) this.land(g?.col ?? null) } else this.vy = V.y; this.air = this.grounded ? 0 : this.air + h
    if (s.float > 0) { const l = this.lift; b.applyImpulse({ x: this.want.x * 7 * h, y: (17 + (l - this.pos.y) * 9 - V.y * 4) * 11 * h, z: this.want.z * 7 * h }, true); b.setLinvel({ x: V.x * (1 - h), y: b.linvel().y, z: V.z * (1 - h) }, true); return }
    // ── run
    let wx = this.want.x, wz = this.want.z, sp = this.speed(); const w = hypot(wx, wz); if (w > 1) { wx /= w; wz /= w }
    if (s.sleep || s.freeze || this.busy > 0) wx = wz = 0
    if (s.panic) { const a = X.t * 5 + this.n * 2; wx = clamp(wx * 0.5 + sin(a * 0.7) + 0.5 * sin(a * 1.9), -1, 1); wz = clamp(wz * 0.5 + cos(a * 0.6 + this.n), -1, 1); sp *= 1.35; if (this.grounded && Math.random() < h * 2) this.jumpQ = 0.1 }
    if (s.blind) { const a = X.t * 2.2 + this.n; const c = cos(0.9 * sin(a)), d = sin(0.9 * sin(a)); [wx, wz] = [wx * c - wz * d, wx * d + wz * c]; if (!this.me && w < 0.2) { wx = sin(a * 1.3); wz = cos(a) } }
    if (this.dash) { const D = this.dash; if (w > 0.2) this.yaw += clamp(wrapA(atan2(wx, wz) - this.yaw), -D.steer * h, D.steer * h); wx = sin(this.yaw); wz = cos(this.yaw); sp = D.v
      for (const o of X.guests) if (o !== this && !o.inside && o.tum <= 0 && this.dist(o.pos) < 0.62 && abs(o.pos.y - this.pos.y) < 0.9) D.hit(o)
      if (this.dash && hypot(V.x, V.z) < D.v * 0.3 && this.dashT > 0.14) { const f = this.dash; this.dash = null; this.dashT = 0; f.wall() } this.dashT += h } else this.dashT = 0
    const slick = this.grounded && (s.foam > 0 || (this.pos.y < 0.12 && !!X.fx.slippery(this.pos.x, this.pos.z)))
    if (slick && s.foam <= 0 && this.slipT <= 0 && hypot(V.x, V.z) > 1.4) { this.slipT = 1.6; S.play('slip', { x: this.pos.x }); this.word('WOOP', '#8fd3ff'); this.knock(a1.set(V.x, 0, V.z), 5, null, 0.9); return }
    const acc = this.dash ? 60 : slick ? 5 : this.grounded ? 42 : 17, dx = wx * sp + X.tilt.x * 0.34 - V.x, dz = wz * sp + X.tilt.z * 0.34 - V.z, dl = hypot(dx, dz) || 1, k = min(1, acc * h / dl); let vy = V.y
    if (this.jumpQ > 0 && (this.grounded || this.air < 0.1) && !s.sleep && !s.freeze) { vy = this.who === 'doug' ? 7.9 : 6.5; this.jumpQ = 0; this.grounded = false; this.air = 0.2; this.still = 0; this.animal.thump(-5); S.play('whoosh', { v: 0.25, r: 1.4, x: this.pos.x }) }
    if (this.who === 'brenda' && this.jumpHeld && vy < -1.5 && !this.grounded) vy = -1.5
    b.setLinvel({ x: V.x + dx * k, y: vy, z: V.z + dz * k }, true); this.lastAx.set(dx * k / h, 0, dz * k / h)
    if (this.dash === null && hypot(wx, wz) > 0.12 && this.busy <= 0) this.yaw += clamp(wrapA(atan2(wx, wz) - this.yaw), -13 * h, 13 * h)
    this.hits()
  }
  private dashT = 0
  speed() { const s = this.st, m = this.holding ? clamp(this.holding.mass / 50) : 0; return 3.7 * (1 - m * 0.5) * (s.sob ? 0.55 : 1) * (s.dance ? 0.5 : 1) * (s.slow ? 0.5 : 1) * (this.roll ? 1.75 : 1) * (1 - this.fat * 0.6) * (this.rides ? 1.8 : 1) }
  private land(c: Col | null) {
    const v = -this.vy; this.vy = 0; if (v < 1.2) return; const t = c && X.things.find((q) => q.body.handle === c.parent()?.handle); this.animal.thump(min(7, v * 0.7))
    if (t && t.trampoline && v > 1.4) { const up = t.trampoline * (this.jumpHeld ? 1.12 : 0.94) * (this.st.sleep ? 0 : 1); this.setVel(this.vel.x, up, this.vel.z); this.grounded = false; this.air = 0.3; this.still = 0; t.wob = 0.7; S.play('boing', { x: this.pos.x, r: rand(0.9, 1.15) }); this.face('joy', 0.8); X.fx.puff(this.pos, 3, 0.06, '#e8dcc4'); X.onPoke('bounce:' + (this.me ? 'me' : this.who)); if (Math.random() < 0.2) this.cry(1.1, 0.5); return }
    S.play(v > 6 ? 'fall' : 'step_wood', { v: clamp(v / 9, 0.12, 0.7), x: this.pos.x }); if (v > 4) X.fx.puff(this.pos, 4, 0.07)
  }
  private hits() {
    for (const t of X.things) { if (t.hot <= 0 || t.holder || t.thrower === this || !t.body.isEnabled()) continue; const v = t.vel(a1), sp = v.length(); if (sp < 2.4) continue; const c = t.center(a2), r = 0.24 + max(t.size[0], t.size[1], t.size[2]) * 0.42 * t.obj.scale.x, dy = clamp(c.y, this.pos.y, this.pos.y + this.H) - c.y; if (hypot(c.x - this.pos.x, dy, c.z - this.pos.z) > r) continue
      if (t.data.hit && t.data.hit(this, t)) return
      const p = clamp(sp * 0.42 + Math.sqrt(t.mass) * 0.75, 2.6, 8.5); t.setVel(-v.x * 0.25, 2.2, -v.z * 0.25); t.hot = 0; S.play(t.mat === 'soft' ? 'pillow' : t.mat === 'food' ? 'splat' : t.mat === 'metal' || t.mat === 'stone' ? 'bonk' : 'slap', { x: this.pos.x }); if (t.mat === 'soft') X.fx.spray(c, 'feather', 9, { g: 1.2, drag: 2.5 }); if (Math.random() < 0.45) this.word(['BONK', 'OOF', 'THWACK', 'DOINK'][Math.floor(rand(4))]); this.knock(a3.copy(v).setY(0), p, t.thrower, 0.7 + p * 0.07); return }
  }
  private getUp() {
    const c = this.body.translation(), f = a1.set(0, 0, 1).applyQuaternion(this.q); if (hypot(f.x, f.z) > 0.3) this.yaw = atan2(f.x, f.z); const g = under(c.x, c.y + 0.1, c.z, 2.5, undefined, this.body), y = g ? min(g.y, c.y) : max(0, c.y - CY)
    this.upright(); this.body.setTranslation({ x: clamp(c.x, ROOM.x0 + R, ROOM.x1 - R), y: y + CY + 0.02, z: clamp(c.z, ROOM.z0 + R, ROOM.z1 - R) }, true); qb.setFromAxisAngle(Y, -this.yaw); this.animal.tilt.quaternion.copy(qb.multiply(this.q)); this.up = 0.38; this.safe = this.me ? 2.4 : 0.7; this.animal.thump(-3)
  }
  /** After the physics moved it. */
  after() {
    if (this.inside || this.lifted) return; const c = this.body.translation()
    if (this.tum > 0) { const r = this.body.rotation(); this.q.set(r.x, r.y, r.z, r.w); this.pos.copy(a1.set(0, -CY, 0).applyQuaternion(this.q)).add(a2.set(c.x, c.y, c.z)) } else this.pos.set(c.x, c.y - CY, c.z)
    if (c.y < -1 || abs(c.x) > 5.4 || c.z > 4.6 || c.z < -4 || c.y > 5) this.place(rand(-1, 1), 1.6, 0, 1.4)
  }
  // ───────── every frame
  update(dt: number) {
    const a = this.animal, s = this.st, sp = hypot(this.vel.x, this.vel.z); if (this.inside) return
    this.turnK = damp(this.turnK, this.turn, 16, dt); a.root.position.copy(this.pos); a.root.rotation.y = this.yaw + this.turnK; a.speed = this.tum > 0 || this.roll ? 0 : this.tug ? 1.2 : sp; a.grounded = this.grounded || !!this.tug; a.tumbling = this.tum > 0 || s.float > 0 || this.lifted; const cy = cos(-this.yaw), sy = sin(-this.yaw); a.accX = this.lastAx.x * cy + this.lastAx.z * sy; a.accZ = -this.lastAx.x * sy + this.lastAx.z * cy
    if (this.tum > 0) { qb.setFromAxisAngle(Y, -this.yaw); a.tilt.quaternion.copy(qb.multiply(this.q)); a.tilt.position.set(0, 0, 0) }
    else if (this.roll) { this.rollA += sp * dt / 0.46; qa.setFromAxisAngle(a1.set(1, 0, 0), this.rollA); a.tilt.quaternion.copy(qa); a.tilt.position.set(0, 0.5, 0).sub(a2.set(0, 0.5, 0.05).applyQuaternion(qa)); a.paddle = 1; for (const q of this.stuck) { q.t.obj.position.copy(q.o); a.tilt.localToWorld(q.t.obj.position); q.t.obj.quaternion.copy(a.tilt.getWorldQuaternion(qb)).multiply(q.q) } }
    else if (s.float) { qa.setFromAxisAngle(a1.set(sin(X.t * 0.9), 0, cos(X.t * 0.7)).normalize(), 0.35 * sin(X.t * 1.4 + this.n)); a.tilt.quaternion.slerp(qa, 1 - Math.exp(-4 * dt)) }
    else if (s.sleep) { qa.setFromAxisAngle(a1.set(0, 0, 1), PI / 2 * 0.92); a.tilt.quaternion.slerp(qa, 1 - Math.exp(-6 * dt)); a.tilt.position.lerp(a1.set(0, 0.2, 0), 1 - Math.exp(-6 * dt)) }
    else { a.tilt.quaternion.slerp(qa.identity(), 1 - Math.exp(-15 * dt)); a.tilt.position.multiplyScalar(Math.exp(-15 * dt)) }
    a.asleep = s.sleep > 0; a.dance = s.dance > 0 ? 1 : 0; a.fat = this.fat; a.spinArms = s.panic > 0 ? 1 : 0
    if (s.sob) { a.face('sob', 0.3); if (Math.random() < dt * 14) X.fx.spray(a.headWorld(a1), 'tear', 1, { v: 1.6, up: 1.2, s: 0.09 }); if (Math.random() < dt * 0.9) S.play('sob', { v: 0.4, x: this.pos.x, r: rand(0.8, 1.3) }) }
    if (s.panic) { a.face('scared', 0.3); if (Math.random() < dt * 1.4) this.cry(1.35, 0.5) } if (s.dance) a.face('joy', 0.3); if (s.bitten) { a.face('scared', 0.3); a.spinArms = 1 } if (s.freeze) { a.face('scared', 0.2); a.shake = 0.25 }
    if (s.sleep && Math.random() < dt * 1.3) { X.fx.spray(a.headWorld(a1), 'zed', 1, { v: 0.2, up: 0.5, g: -0.35, life: 2, s: 0.16 }); if (Math.random() < 0.4) S.play('snore', { v: 0.3, x: this.pos.x }) }
    if (s.stink && Math.random() < dt * 5) X.fx.spray(this.chest(a1), Math.random() < 0.4 ? 'fly' : 'stink', 1, { v: 0.4, up: 0.6, g: -0.4, life: 1.6, s: 0.16 }); if (s.foam && Math.random() < dt * 9) X.fx.spray(this.pos, 'foam', 1, { v: 0.4, s: 0.12, g: 0.5 }); if (this.roll) a.face('dizzy', 0.2)
    // steps
    if (this.grounded && sp > 0.8 && !this.tug && !this.tum && !this.roll) { this.stepT -= dt * sp; if (this.stepT < 0) { this.stepT = 0.86; const rug = abs(this.pos.x) < 1.9 && abs(this.pos.z - 0.4) < 1.4 && this.pos.y < 0.1; S.play(rug ? 'step_rug' : 'step_wood', { v: this.me ? 0.16 : 0.07, x: this.pos.x, r: this.who === 'norman' ? 0.8 : rand(0.95, 1.15) }); if (sp > 3) X.fx.puff(this.pos, 1, 0.045, '#e6d9bf', 0.3, 0.3) } }
    a.look = this.lookAt; a.update(dt)
    this.carry(dt); if (this.mask) { const m = this.mask, hq = a.headG.getWorldQuaternion(qa); a.mouthWorld(m.obj.position); m.obj.quaternion.copy(hq); const f = m.data.face ?? [0, 0.12, 0, 0]; m.obj.quaternion.multiply(qb.setFromAxisAngle(a1.set(1, 0, 0), f[0])); m.obj.position.add(a1.set(0, f[1], f[2]).applyQuaternion(hq)); if (s.blind <= 0) this.clearMask() }
    if (this.tongue) { const on = this.tk > 0.02; this.tongue.visible = on; if (on) { a.mouthWorld(a1); a2.copy(this.tAt); const L = a1.distanceTo(a2); this.tongueRod!.position.copy(a1); this.tongueRod!.lookAt(a2); this.tongueRod!.scale.set(1, 1, L); this.tongueTip!.position.copy(a2) } }
  }
  private carry(dt: number) {
    const t = this.holding, a = this.animal; if (!t || this.tug) { if (!this.tug) a.hands = null; return }
    this.holdT += dt; this.frontK = damp(this.frontK, this.front > 0 ? 1 : 0, 14, dt); const [w, h, d] = t.size, sc = t.obj.scale.x
    const k = clamp(this.holdT / 0.2), e = 1 - (1 - k) ** 3; a.carryLocal(a1); a1.y += (a.squash.scale.y - 1) * 0.6 + a.squash.position.y; const fr = this.frontK; a2.set(0, a.def.arm[1] - h * sc * (t.data.grip ?? 0.4), 0.26 + d * sc / 2 + (t.data.out ?? 0)); a1.lerp(a2, fr)
    if (this.swingT > 0) { const q = 1 - this.swingT / 0.34; a1.set(sin(q * PI * 1.4 - 0.9) * 0.55, 0.55, 0.5) }
    if (t.data.worn) a1.set(0, a.def.crown[1] + 0.02, 0)
    a.world(a1.x, a1.y, a1.z, a3); qb.setFromAxisAngle(Y, this.yaw + this.turnK + this.holdYaw * (1 - fr)).multiply(qa.setFromAxisAngle(a2.set(0, 0, 1), a.accX * 0.004 + 0.05 * sin(X.t * 9) * clamp(a.speed / 3))); if (t.data.aim && fr > 0.01) qb.multiply(qa.setFromAxisAngle(a2.set(1, 0, 0), t.data.aim * fr))
    t.obj.position.lerpVectors(this.from, a3, e); t.obj.position.y += sin(k * PI) * 0.12 * (1 - k); t.obj.quaternion.slerpQuaternions(this.fromQ, qb, e)
    const hw = min(w * sc / 2 + 0.01, 0.42), hy = min(h * sc * 0.3, 0.16); a.hands = this.hv; for (const i of [0, 1] as const) { this.hv[i].set((i ? -1 : 1) * hw, hy + (fr > 0.5 ? h * sc * 0.15 : 0), 0); if (t.data.ride) this.hv[i].y += 0.1; this.hv[i].applyQuaternion(t.obj.quaternion).add(t.obj.position) }
  }
  private hv: [Vector3, Vector3] = [new Vector3(), new Vector3()]
  get handsV() { return this.hv }
}
export const NAMES: Record<Who, string> = { keith: 'Keith', brenda: 'Brenda', paul: 'Paul', norman: 'Norman', susan: 'Susan', doug: 'Doug' }

/** Two guests, one gift. */
export class Tug {
  p = 0; t = 0; thing: Thing; private c = new Vector3(); private ax = new Vector3(); over = false; private ai: [number, number]; private shout = 0.2
  constructor(public a: Guest, public b: Guest, private done?: (won: boolean) => void) {
    this.thing = b.holding!; a.release(); a.tug = b.tug = this; for (const g of [a, b]) { g.dash = null; if (g.roll) g.unroll(); g.animal.thump(3) }
    this.c.copy(a.pos).add(b.pos).multiplyScalar(0.5); this.ax.subVectors(a.pos, b.pos).setY(0); if (this.ax.lengthSq() < 0.01) this.ax.set(1, 0, 0); this.ax.normalize(); const mine = a.me || b.me; this.ai = mine ? [0.34, 0.3] : [0.72, 0.28]
    S.play('gasp', { v: 0.4 }); a.cry(1.1); X.fx.word('MINE', a.animal.headWorld(new Vector3()).setY(a.pos.y + a.H + 0.25), '#ffd23f', 0.45); S.loop('strain', 0.35)
  }
  /** One heave. */
  pull(g: Guest) { this.p += g === this.a ? 0.12 : -0.12; g.animal.thump(2.4); g.animal.jiggle(0.6, 0.6); if (Math.random() < 0.4) S.play('stretch', { v: 0.4, r: 1 + abs(this.p) * 0.4 }); X.fx.spray(g.animal.headWorld(a1), 'drop', 1, { v: 1.4, s: 0.08 }) }
  /** Keeps a tugger in its place. */
  hold(g: Guest, h: number) { const s = g === this.a ? 1 : -1, sep = 0.52 + min(0.3, this.thing.size[0] * 0.3), w = sin(X.t * 26 + s) * 0.03; const x = this.c.x + this.ax.x * (sep * s + this.p * 0.55 + w), z = this.c.z + this.ax.z * (sep * s + this.p * 0.55 + w); const cx = clamp(x, ROOM.x0 + 0.3, ROOM.x1 - 0.3), cz = clamp(z, ROOM.z0 + 0.5, ROOM.z1 - 0.3); g.body.setLinvel({ x: clamp((cx - g.pos.x) * 12, -6, 6), y: g.body.linvel().y, z: clamp((cz - g.pos.z) * 12, -6, 6) }, true); g.yaw = atan2(-this.ax.x * s, -this.ax.z * s); void h }
  update(dt: number) {
    if (this.over) return; this.t += dt; const wob = 0.5 + 0.5 * sin(X.t * 2.3 + this.a.n); if (!this.a.me) this.p += this.ai[0] * (0.6 + 0.8 * wob) * dt; if (!this.b.me) this.p -= this.ai[1] * (0.6 + 0.8 * (1 - wob)) * dt
    this.shout -= dt; if (this.shout < 0) { this.shout = rand(0.4, 0.9); const g = Math.random() < 0.5 ? this.a : this.b; g.cry(rand(1.05, 1.3), 0.45); g.animal.thump(1.6) }
    const T = this.thing, m = a1.copy(this.a.pos).add(this.b.pos).multiplyScalar(0.5); T.obj.position.set(m.x + sin(X.t * 31) * 0.012, m.y + 0.62 - T.size[1] * 0.4, m.z + cos(X.t * 27) * 0.012); T.obj.quaternion.setFromAxisAngle(Y, atan2(this.ax.x, this.ax.z) + PI / 2).multiply(qa.setFromAxisAngle(a2.set(0, 0, 1), 0.09 * sin(X.t * 19)))
    for (const g of [this.a, this.b]) { const win = g === this.a ? this.p : -this.p; g.face(win > 0.45 ? 'greedy' : win < -0.45 ? 'scared' : 'strain', 0.3); const s = g === this.a ? 1 : -1; g.animal.hands = g.handsV; for (const i of [0, 1] as const) { const o = (i ? -1 : 1) * 0.1; g.handsV[i].set(T.obj.position.x + this.ax.x * s * min(0.3, T.size[0] / 2), T.obj.position.y + T.size[1] * 0.35 + o * 0.4, T.obj.position.z + this.ax.z * s * min(0.3, T.size[0] / 2)); g.handsV[i].x += this.ax.z * o; g.handsV[i].z -= this.ax.x * o } g.lookAt = (g === this.a ? this.b : this.a).animal.headWorld(new Vector3()) }
    if (abs(this.p) >= 1 || this.t > 5) this.end(this.p > 0 ? this.a : this.b)
  }
  end(w: Guest, knocked = false) {
    if (this.over) return; this.over = true; const l = w === this.a ? this.b : this.a; this.a.tug = this.b.tug = null; this.b.holding = null; this.thing.holder = null; S.loop('strain', 0); S.play('snap'); S.play('pop'); w.take(this.thing); w.face('joy', 1.6); w.cry(1.1)
    if (!knocked) { const d = a2.subVectors(l.pos, w.pos).setY(0); l.knock(d, 5.4, w, 1) } this.done?.(w === this.a)
  }
}

type Co = import('./co').Co
/** Egg: a small prop that breaks. */
const eggGeo = new SphereGeometry(0.075, 14, 10).scale(1, 1.28, 1).translate(0, 0.09, 0)
function layEgg(g: Guest, dir: Vector3, up: number) {
  const o = new Group(); o.add(new Mesh(eggGeo, flatPaint('#fff3dc')), new Mesh(eggGeo, flatPaint('#6b4a36', { outline: true }))); g.chest(o.position).addScaledVector(dir, 0.35); X.scene.add(o)
  const t = new Thing(o, { mass: 0.5, mat: 'china', name: 'an egg', shape: 'ball', kind: 'toy', bounce: 0.2 }); t.body.wakeUp(); t.setVel(dir.x * rand(4.5, 6.5), up, dir.z * rand(4.5, 6.5)); t.hot = 1.6; t.thrower = g; let life = 5
  const smash = () => { if (t.dead) return; S.play('splat', { x: o.position.x, r: 1.4 }); X.fx.spray(o.position, 'crumb', 5); X.fx.puddle(o.position.x, o.position.z, 0.34, 'egg', 12); t.remove() }
  t.bump = (s) => { if (s > 2.6) life = min(life, 0.02) }; t.data.hit = (v: Guest) => { v.knock(t.vel(new Vector3()), 3.8, g, 0.8); v.word('EGG', '#ffe07a'); life = 0; return true }; t.poke = () => { life = 0 }; t.tick = (dt) => { life -= dt; if (life <= 0) smash() }
}
/** Everything loose near a point flies away from it. */
export function blast(p: Vector3, r: number, pow: number, by: Guest | null, skip?: Thing) {
  for (const t of [...X.things]) { if (t === skip || t.holder || !t.body.isEnabled()) continue; const c = t.center(a1), d = c.distanceTo(p); if (d > r) continue; const k = (1 - d / r) * pow / Math.sqrt(max(1, t.mass) * 0.5); a2.subVectors(c, p).setY(0).normalize(); t.push(a2.x * k, k * 0.7 + 0.5, a2.z * k, 0.5); t.hot = 0.8; t.thrower = by }
  for (const g of X.guests) { if (g === by || g.inside) continue; const d = g.chest(a1).distanceTo(p); if (d < r) g.knock(new Vector3().subVectors(g.pos, p).setY(0), 3 + (1 - d / r) * pow * 0.7, by, 1.1) }
}

export const MOVES: Record<Who, (g: Guest) => Co> = {
  *keith(g) {
    g.busy = 0.22; g.face('shock', 0.5); g.animal.neck.x = -0.5; S.play('croc', { r: 0.8 }); const f = g.foe(3.2); if (f) g.faceTo(f.pos); yield 0.2; g.animal.neck.x = 0.15; g.animal.face('rage', 0.6); let bit: Guest | null = null; const d = g.ahead(); g.setVel(d.x * 7, 2.6, d.z * 7); g.busy = 0; g.dash = { v: 7, steer: 2, hit: (o) => { bit = o; g.dash = null }, wall: () => { S.play('bonk'); g.word('BONK'); X.room.poke('walls', g.chest(), 1) } }
    const t0 = X.t; yield () => bit || !g.dash || X.t - t0 > 0.42; g.dash = null; S.play('chomp', { x: g.pos.x }); g.word('CHOMP', '#ff6b57', 0.62); g.animal.neck.x = 0
    if (!bit) { const t = X.things.find((q) => !q.holder && q.mat === 'food' && g.dist(q.p) < 0.8 && q.kind === 'prop'); if (t) g.eat(t); return }
    const v = bit as Guest; const lost = v.release(); lost?.setVel(rand(-1, 1), 3, rand(-1, 1)); v.set('bitten', 1.5); v.cry(1.4); v.word('OW', '#ffffff'); const t1 = X.t; X.onHit(v, g)
    while (X.t - t1 < 1.4 && !g.tum && !v.tum && !v.inside) { const a = X.t * 7; v.want.set(sin(a), 0, cos(a)); v.setVel(sin(a) * 3.2, v.vel.y, cos(a) * 3.2); g.busy = 0.1; g.faceTo(v.pos); g.setVel((v.pos.x - sin(g.yaw) * 0.55 - g.pos.x) * 14, 0.4, (v.pos.z - cos(g.yaw) * 0.55 - g.pos.z) * 14); g.animal.neck.x = 0.3; g.animal.face('greedy', 0.2); yield 0.001 }
    g.animal.neck.x = 0; if (!v.tum) v.knock(new Vector3().subVectors(v.pos, g.pos), 4.5, g, 0.9); S.play('pop'); g.face('smug', 1.4)
  },
  *brenda(g) {
    const f = g.foe(5, 1); if (f) g.faceTo(f.pos); g.busy = 1.15; g.turn = PI; g.face('strain', 0.7); S.play('hen_panic', { x: g.pos.x }); g.animal.thump(4); yield 0.34
    for (let i = 0; i < 4; i++) { g.face('shock', 0.2); g.animal.thump(-5); g.animal.jiggle(0, 2); S.play('pop', { x: g.pos.x, r: 1 + i * 0.12 }); const d = g.ahead(); d.applyAxisAngle(Y, rand(-0.16, 0.16)); layEgg(g, d, rand(2.2, 3.4)); yield 0.17 }
    g.turn = 0; g.face('smug', 1.2); S.play('hen', { r: 1.1 }); X.fx.spray(g.chest(), 'feather', 4, { g: 1, drag: 3 })
  },
  *paul(g) {
    g.busy = 1.1; g.face('smug', 0.4); g.animal.neck.set(-0.4, 0, 0); S.play('stretch', { r: 0.7 }); yield 0.24; g.animal.neck.set(1.35, 0, 0); g.animal.headUp = -0.05; S.play('whoosh', { r: 0.6, v: 1 }); const y0 = g.yaw, t0 = X.t, hit = new Set<unknown>(); g.face('rage', 0.8)
    while (X.t - t0 < 0.62 && !g.tum) { const k = (X.t - t0) / 0.62; g.yaw = y0 + k * PI * 4; for (const o of X.guests) if (o !== g && !hit.has(o) && !o.inside && g.dist(o.pos) < 1.75) { hit.add(o); S.play('bonk', { x: o.pos.x }); o.word('NECK', '#ffb02e'); o.knock(a1.subVectors(o.pos, g.pos).applyAxisAngle(Y, 0.7).clone(), 6.4, g, 1.2) } for (const t of X.things) if (!hit.has(t) && !t.holder && t.mass < 30 && g.dist(t.center(a1)) < 1.6 && t.p.y < 2) { hit.add(t); a1.sub(g.pos).setY(0).normalize(); t.push(a1.x * 4, 2.4, a1.z * 4, 1); t.hot = 0.8; t.thrower = g } g.busy = 0.1; yield 0.001 }
    g.animal.neck.set(0, 0, 0); g.animal.headUp = 0; g.yaw = y0; if (hit.size > 3) g.face('dizzy', 1.2); else g.face('smug', 1)
  },
  *norman(g) {
    g.busy = 0.5; g.face('angry', 1.8); g.animal.neck.x = 0.35; S.play('moose', { r: 0.8 }); const f = g.foe(6, 1.2); if (f) g.faceTo(f.pos); for (let i = 0; i < 3; i++) { g.animal.thump(2.5); X.fx.puff(g.pos, 2, 0.07); S.play('step_wood', { v: 0.6 }); yield 0.13 } g.busy = 0; g.animal.neck.x = 0.75; let crash = false
    g.dash = { v: 8.6, steer: 1.6, hit: (o) => { S.play('bonk', { x: o.pos.x }); o.word('BIFF', '#ff6b57', 0.6); o.knock(g.ahead(new Vector3()), 7.6, g, 1.3) }, wall: () => { crash = true } }; const t0 = X.t; let pf = 0
    while (g.dash && X.t - t0 < 0.95) { for (const t of X.things) if (!t.holder && t.body.isEnabled() && g.dist(t.center(a1)) < 0.62 + max(t.size[0], t.size[2]) * 0.4 && t.p.y < 1.1 && t.hot < 0.3) { g.ahead(a2); const k = 9 / Math.sqrt(max(1, t.mass)); t.push(a2.x * k, 1.2 + k * 0.3, a2.z * k, 0.6); t.hot = 0.8; t.thrower = g } pf -= 1; if (pf < 0) { pf = 4; X.fx.puff(g.pos, 1, 0.07) } yield 0.001 }
    g.dash = null; g.animal.neck.x = 0; if (crash && !g.tum) { X.shake = max(X.shake, 0.6); S.play('wall_crack'); S.play('plaster'); X.room.poke('walls', g.chest(), 1); X.room.poke('chandelier', g.chest(), 1); X.fx.puff(g.chest(), 6, 0.1, '#efe8da'); if (hypot(g.pos.x + 3.45, g.pos.z + 2.45) < 1.3) X.room.timber(); g.word('DOINK', '#ffd23f', 0.6); g.ahead(a1).multiplyScalar(-1); g.knock(a1.clone(), 3, null, 0.9); g.face('dizzy', 1.6) }
  },
  *susan(g) {
    g.busy = 0.25; g.face('smug', 0.3); S.play('sheep', { r: 1.2 }); g.animal.thump(5); yield 0.2; g.roll = 1; S.loop('rocking', 0.3); const f = g.foe(6, 1.4); if (f && !g.me) g.faceTo(f.pos); const t0 = X.t
    g.dash = { v: 6.4, steer: 5, hit: (o) => { S.play('pillow', { x: o.pos.x }); o.word('BOWLED', '#ffffff', 0.5); o.knock(g.ahead(new Vector3()), 6.2, g, 1.1) }, wall: () => { S.play('boing'); g.yaw += PI + rand(-0.6, 0.6); if (g.roll && X.t - t0 < 2) g.dash = keep } }; const keep = g.dash
    while (g.roll && X.t - t0 < 2.4 && !g.tum) { for (const t of X.things) { if (g.stuck.length >= 9 || t.holder || t.mass > 4.5 || t.kind === 'wrapped' || !t.body.isEnabled() || t.data.no) continue; const c = t.center(a1); if (g.dist(c) > 0.75 || c.y > g.pos.y + 1.2) continue; t.solid(false); t.data.no = true; const T = g.animal.tilt; T.updateWorldMatrix(true, false); const o = T.worldToLocal(t.obj.position.clone()); o.sub(a2.set(0, 0.5, 0)); if (o.length() < 0.3) o.setLength(0.36); g.stuck.push({ t, o: o.add(a2), q: T.getWorldQuaternion(new Quaternion()).invert().multiply(t.obj.quaternion) }); S.play('pop', { v: 0.5, r: 1 + g.stuck.length * 0.08 }) } yield 0.001 }
    S.loop('rocking', 0); g.dash = null; if (g.roll) g.unroll(); g.face('dizzy', 1); X.fx.puff(g.pos, 5, 0.09, '#fff')
  },
  *doug(g) {
    g.busy = 0.9; let to: Thing | Guest | null = null, bs = 99; const look = (p: Vector3, o: Thing | Guest, bonus: number) => { const d = g.dist(p), w = abs(wrapA(atan2(p.x - g.pos.x, p.z - g.pos.z) - g.yaw)); if (d > 5 || w > 0.8 || d < 0.5) return; const s = d * 0.5 + w * 3 + bonus; if (s < bs) { bs = s; to = o } }
    for (const o of X.guests) if (o !== g && !o.inside) look(o.pos, o, o.holding ? -0.5 : 0.8); for (const t of X.things) if (!t.holder && t.lift && t.mass < 12 && t.body.isEnabled() && !t.data.no) look(t.center(a1), t, t.kind === 'prop' ? 0.6 : 0)
    const tip = new Vector3(), end = () => (to instanceof Thing ? to.center(tip) : to ? to.chest(tip) : g.point(3.2, tip).setY(g.pos.y + 0.7)); g.faceTo(end()); g.face('shock', 0.8); S.play('tongue', { x: g.pos.x }); const m = new Vector3(), t0 = X.t
    while (X.t - t0 < 0.14) { g.tongueTo(1, g.animal.mouthWorld(m).clone().lerp(end(), (X.t - t0) / 0.14)); yield 0.001 }
    const got = to as Thing | Guest | null; if (got) { S.play('splat', { v: 0.5, r: 1.5 }); g.word('SHLUP', '#ef6fae', 0.5) }
    if (got instanceof Thing && !got.holder && !got.dead) { if (X.grab(g, got)) { got.solid(false); got.data.no = true; const p0 = got.obj.position.clone(), t1 = X.t; while (X.t - t1 < 0.2) { const k = (X.t - t1) / 0.2; got.obj.position.lerpVectors(p0, g.animal.mouthWorld(m), k); g.tongueTo(1, got.center(a1)); yield 0.001 } got.data.no = false; g.busy = 0; if (g.holding) got.solid(true); else g.take(got) } }
    else if (got instanceof Guest) { got.safe = 0; if (got.holding && !g.holding && got.dist(g.pos) > 0.5) { const T = got.holding; got.face('shock', 1); X.steal(g, got); if (!g.tug && got.holding === T) { /* rules said no */ } } else { a1.subVectors(g.pos, got.pos).setY(0); const d = a1.length(); got.knock(a1.clone(), min(8, 3 + d * 1.4), g, 1) } const t1 = X.t; while (X.t - t1 < 0.18) { g.tongueTo(1, got.chest(a1).clone().lerp(g.animal.mouthWorld(m), (X.t - t1) / 0.18)); yield 0.001 } }
    const t2 = X.t, e = end().clone(); if (!got) while (X.t - t2 < 0.13) { g.tongueTo(1, e.clone().lerp(g.animal.mouthWorld(m), (X.t - t2) / 0.13)); yield 0.001 }
    g.tongueTo(0, e); g.face('smug', 0.8); S.play('gulp', { v: 0.4 }); g.busy = 0
  },
}
void CapsuleGeometry
