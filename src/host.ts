// What Linda does with her trunk. One job at a time, in order.
import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three'
import { clamp, pick, rand } from './animal'
import { upTo, type Co } from './co'
import { X } from './ctx'
import { blast, type Guest } from './guest'
import { LINDA_AT } from './linda'
import { ROOM, W } from './phys'
import { S } from './sound'
import type { Thing } from './thing'
const { sin, cos, hypot, max, min } = Math
const now = () => X.t, v = new Vector3()
const jobs: Co[] = []
/** Queues a job. */
export const trunk = (c: Co) => { jobs.push(c); if (!X.co.has('linda')) X.co.run(work(), 'linda') }
export const hostBusy = () => X.co.has('linda')
export function resetHost() { jobs.length = 0; X.co.stop('linda'); const L = X.linda; L.reach = null; L.look = null; L.away = 0; L.neck.set(0, 0, 0); L.mood('calm') }
function* work(): Co { while (jobs.length) { yield jobs.shift()!; X.linda.reach = null } }
const roar = (v = 0.8, r = 1) => { S.play('elephant_trumpet', { v, r, x: 2.3 }); X.linda.talkT = 0.9; X.linda.flap(7) }

/** Follows something with the trunk until it has it. */
function* seize(p: () => Vector3, secs = 1.1): Co { const L = X.linda, r = (L.reach = new Vector3()), t0 = X.t; while (X.t - t0 < secs) { r.copy(p()); L.look = r; if (X.t - t0 > 0.25 && L.there(0.24)) return; yield 0.001 } }
/** Picks a guest up by the head, waves them about, throws them somewhere soft. */
export function* fling(g: Guest, to?: Vector3): Co {
  const L = X.linda; L.face('angry', 3); roar(0.8, 0.9); yield* seize(() => g.animal.headWorld(v)); if (g.inside) return; g.safe = 0; g.pickUp(); S.play('plunger'); g.word('EEP', '#ffffff')
  const r = L.reach!, t0 = X.t, c = new Vector3(clamp(g.pos.x * 0.5 + 0.9, -1.4, 1.8), 2.35, clamp(g.pos.z * 0.4 - 0.4, -1.3, 0.8)); g.animal.neck.set(0, 0, 0)
  while (X.t - t0 < 1.05) { const k = X.t - t0; r.set(c.x + sin(k * 11) * 0.7, c.y + cos(k * 9) * 0.12, c.z + cos(k * 11) * 0.45); g.pos.set(L.tip.x, L.tip.y - g.H + 0.05, L.tip.z); g.yaw += 0.16; yield 0.001 }
  const d = to ?? new Vector3(-2.9, 0, 1.4), T = 0.72; S.play('whoosh', { v: 1, r: 0.7 }); g.cry(1.4); g.putDown(new Vector3((d.x - g.pos.x) / T, (d.y - g.pos.y) / T + 8.5 * T, (d.z - g.pos.z) / T)); L.face('smug', 1.6); r.set(c.x - 0.9, 1.6, c.z + 0.6); yield 0.25
}
export function* slap(g: Guest, why = 'angry' as 'angry' | 'smug'): Co {
  const L = X.linda; L.face(why, 2); const r = (L.reach = new Vector3()); L.look = r; g.chest(v); const sx = v.x > 1.4 ? 1 : -1; r.set(v.x + sx * 1.1, 1.9, v.z - 0.4); yield 0.34; r.copy(g.chest(v)); S.play('whoosh', { r: 0.6 }); yield* upTo(0.4, () => L.tip.distanceTo(g.chest(v)) < 0.5, now); S.play('slap', { v: 1, r: 0.7 }); g.word('WHAP', '#ff6b57', 0.65); g.safe = 0; g.knock(v.set(-sx, 0.5, 0.35).clone(), 8, null, 1.3); X.shake = max(X.shake, 0.3); r.x -= sx * 1.2; yield 0.3; L.face('smug', 1.2)
}
/** Takes a thing and hands it to someone (or drops it at a place). */
export function* fetch(t: Thing, to: Guest | Vector3): Co {
  if (t.dead) return; const L = X.linda; yield* seize(() => t.center(v).setY(v.y + t.size[1] * 0.4)); if (t.dead) return; const h = t.holder; if (h) { h.release(); h.face('shock', 1.2) } t.solid(false); t.data.no = true; S.play('plunger', { v: 0.6 }); const r = L.reach!, t0 = X.t, off = t.size[1] * 0.9
  const goal = () => (to instanceof Vector3 ? v.copy(to) : v.copy(to.pos).setY(to.pos.y + to.H + 0.35)); while (X.t - t0 < 1.3) { const k = X.t - t0; goal(); r.set(v.x, v.y + off + (k < 0.4 ? 0.7 : 0), v.z); t.obj.position.set(L.tip.x, L.tip.y - off, L.tip.z); if (k > 0.5 && hypot(L.tip.x - v.x, L.tip.z - v.z) < 0.3) break; yield 0.001 }
  t.data.no = false; if (to instanceof Vector3 || to.inside || to.lifted || to.tum > 0 || to.holding) { t.solid(true); t.setVel(0, 0, 0) } else to.take(t)
}
let stampTex: CanvasTexture | null = null
/** LOCKED, in red ink, slightly crooked. */
export function* stamp(t: Thing): Co {
  const L = X.linda; L.face('smug', 2); const up = new Vector3(0, 0.55, 0); const r = (L.reach = new Vector3()); L.look = r; r.copy(t.center(v)).add(up); yield 0.5; const t0 = X.t; while (X.t - t0 < 0.16) { r.copy(t.center(v)); yield 0.001 }
  S.play('stamp', { v: 1 }); X.shake = max(X.shake, 0.25); t.wob = 1; t.holder?.animal.thump(7); X.fx.word('LOCKED', t.center(v).setY(v.y + 0.5), '#ff5148', 0.6); lockMark(t); yield 0.2; r.add(up); yield 0.2
}
export function lockMark(t: Thing) {
  if (t.data.lock) return
  if (!stampTex) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; x.lineCap = x.lineJoin = 'round'; x.fillStyle = '#e3352c'; x.beginPath(); x.arc(64, 64, 56, 0, 7); x.fill(); x.lineWidth = 6; x.strokeStyle = '#fff6e6'; x.beginPath(); x.arc(64, 64, 47, 0, 7); x.stroke(); x.lineWidth = 9; x.beginPath(); x.arc(64, 54, 15, Math.PI, 0); x.stroke(); x.fillStyle = '#fff6e6'; x.beginPath(); x.roundRect(42, 54, 44, 34, 7); x.fill(); x.fillStyle = '#e3352c'; x.beginPath(); x.arc(64, 69, 6, 0, 7); x.fill(); x.fillRect(61, 69, 6, 12); stampTex = new CanvasTexture(c); stampTex.colorSpace = SRGBColorSpace }
  const m = new Mesh(new PlaneGeometry(0.24, 0.24), new MeshBasicMaterial({ map: stampTex, transparent: true, toneMapped: false, side: 2, polygonOffset: true, polygonOffsetFactor: -2 })); const [w, h, d] = t.size; m.position.set(w * 0.16, h * 0.5, d / 2 + 0.02); m.rotation.z = -0.2; t.obj.add(m); t.data.lock = m
}
export function* point(at: () => Vector3, secs = 1.2): Co { const L = X.linda, r = (L.reach = new Vector3()), t0 = X.t; while (X.t - t0 < secs) { r.copy(at()).setY(at().y + 0.75 + 0.12 * sin(X.t * 9)); L.look = r; yield 0.001 } }
export function* feed(t: Thing): Co { const L = X.linda; L.look = t.p; yield* seize(() => t.center(v), 0.8); if (t.dead) return; if (t.holder) t.holder.release(); t.solid(false); t.data.no = true; const m = new Vector3(LINDA_AT.x, 1.05, LINDA_AT.z + 1), r = L.reach!, t0 = X.t; L.face('greedy', 1); while (X.t - t0 < 0.45) { r.copy(m); t.obj.position.copy(L.tip); yield 0.001 } t.remove(); S.play('crunch_eat', { r: 0.7, x: 2.3 }); X.fx.spray(m, 'crumb', 12, { v: 1.6 }); L.face('joy', 2.5); L.talkT = 1; L.away = max(L.away, 11); S.play('elephant_rumble', { v: 0.5 }); X.say('Linda is having a pastry. Linda sees nothing.') }

export function* sneeze(): Co {
  const L = X.linda; L.face('o', 2.6); L.neck.x = -0.25; X.say('Ah…'); const r = (L.reach = new Vector3()); L.look = null; const c = new Vector3(LINDA_AT.x - 0.2, 1.15, LINDA_AT.z + 1.5), t0 = X.t; S.play('snow_gust', { v: 0.5, r: 1.4 }); let said = false
  while (X.t - t0 < 1.9) { const k = (X.t - t0) / 1.9; r.copy(c).add(v.set(sin(X.t * 30) * 0.03 * k, k * 0.35, -k * 0.3)); L.puffs = k; L.neck.x = -0.25 - k * 0.2; if (k > 0.5 && !said) { said = true; X.say('Ah… ah…') } for (const t of X.things) if (!t.holder && t.mass < 2.5 && t.body.isEnabled() && Math.random() < 0.06) { v.subVectors(c, t.p).normalize(); t.push(v.x * 0.9, 0.8, v.z * 0.9) } yield 0.001 }
  L.neck.x = 0.4; L.face('sob', 0.5); L.puffs = 1.6; r.copy(c).add(v.set(-0.2, -0.3, 0.6)); S.play('elephant_sneeze', { v: 1 }); S.duck(1.4); X.shake = 1; X.say('CHOO.'); X.fx.word('CHOO', v.set(1.6, 1.6, -0.9), '#9bd06a', 1.1)
  for (let i = 0; i < 4; i++) { X.fx.spray(c, 'drop', 16, { dir: v.set(-0.35, 0.05, 1).clone(), v: 8, spread: 0.45, s: 0.12, g: 5 }); X.fx.puff(c, 5, 0.2, '#e9f2e4', 4); yield 0.04 }
  for (const g of X.guests) { const d = new Vector3().subVectors(g.pos, LINDA_AT).setY(0), l = d.length(); if (l < 6.5) { g.safe = 0; g.knock(d, 9 - l * 0.7, null, 1.4) } } for (const t of X.things) if (!t.holder && t.body.isEnabled()) { v.subVectors(t.p, LINDA_AT).setY(0); const l = v.length(), k = max(0, 9 - l) / Math.sqrt(max(1, t.mass)) * 1.1; v.normalize(); t.push(v.x * k, k * 0.35, v.z * k, 0.5) }
  X.room.poke('chandelier', v.set(0, 2.5, 0), 1); X.room.poke('walls', v.set(-2, 1.5, -3), 1); for (const n of ['candle_1', 'candle_2']) if (X.room.thing[n]) X.fx.puff(X.room.thing[n].p, 3, 0.05, '#cfcac2'); L.neck.x = 0; yield 0.5; L.face('happy', 1.6); L.flap(5)
}
/** She shifts her weight. Everything that isn't nailed down hops. */
export function* sit(): Co {
  const L = X.linda; X.say('Linda gets comfortable.'); S.play('elephant_rumble'); L.face('sleepy', 1.6); L.thump(-1.4); yield 0.7; L.thump(5); S.play('stone_slam', { v: 1, r: 0.6 }); S.play('wood_crash', { r: 0.7 }); X.shake = 1; X.room.nudgeShelf(3); X.room.poke('walls', v.set(0, 2, -3), 1); X.fx.puff(v.set(2.3, 0.2, -2), 10, 0.2, '#e8dcc4', 2.2)
  for (const t of X.things) if (!t.holder && t.body.isEnabled()) t.push(rand(-0.7, 0.7), rand(2.4, 4.4) / (t.mass > 25 ? 1.8 : 1), rand(-0.7, 0.7), 0.3); for (const g of X.guests) if (!g.tug) { if (g.grounded && Math.random() < 0.6) g.knock(v.set(rand(-1, 1), 0, rand(-1, 1)).clone(), 2, null, 0.7); else g.jumpQ = 0.1 } X.room.poke('ceiling', v.set(0, 3.2, 0), 1); yield 0.5; L.face('smug', 1)
}
export function* liftTree(): Co { const L = X.linda; L.face('angry', 1.6); yield* seize(() => X.room.treeTip, 1.4); S.play('elephant_rumble'); const r = L.reach!; X.room.treeUp(); const t0 = X.t; while (X.t - t0 < 0.7) { r.copy(X.room.treeTip); yield 0.001 } X.room.shakeTree(0.6); L.face('smug', 1) }
/** The house leans. */
export function* tilt(): Co { const s = pick([-1, 1]); X.say('The house leans. It is a lot of elephant for one house.'); S.play('creak', { v: 1, r: 0.6 }); S.play('wall_crack', { v: 0.5 }); for (const t of X.things) t.body.wakeUp(); const t0 = X.t, L = X.linda; L.neck.z = s * 0.2; L.face('eww', 3)
  while (X.t - t0 < 4) { const k = X.t - t0; X.tilt.x = s * 8.5 * min(1, k / 0.7, (4 - k) / 0.6); W.gravity = { x: X.tilt.x, y: -17, z: 0 }; if (Math.random() < 0.02) X.room.nudgeShelf(1); yield 0.001 } X.tilt.x = 0; W.gravity = { x: 0, y: -17, z: 0 }; L.neck.z = 0; S.play('furniture_scrape') }
export { roar, blast }
void [cos, ROOM]
