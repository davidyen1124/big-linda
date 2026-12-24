// What the other five do with their evening.
import { Vector3 } from 'three'
import { clamp, pick, rand } from './animal'
import type { Co } from './co'
import { X } from './ctx'
import { GIFTS, LOVES } from './gifts'
import type { Guest } from './guest'
import { cast, FIX, GUEST, grp, PROP, ROOM } from './phys'
import { S } from './sound'
import type { Thing } from './thing'
const { sin, cos, PI, hypot, atan2 } = Math
type Go = Generator<number | (() => unknown) | Co, boolean, void>
/** What the party tells them. */
export const AI = {
  /** 'line' = standing about on the title; 'tame' = tutorial; 'party' = no mercy. */
  mode: 'line' as 'line' | 'tame' | 'party' | 'pose', turn: -1, mine: (_: Guest): Thing | null => null, plan: (_: Guest): { open?: Thing; steal?: Thing } | null => null, blocked: (_g: Guest, _t: Thing) => false,
  spots: [] as Vector3[], nextMean: 0, nextUse: 0, nextMe: 0,
}
const v = new Vector3(), d = new Vector3(), o = new Vector3()
const ANG = [0, 0.5, -0.5, 1, -1, 1.7, -1.7]
/** Walks somewhere, round or over whatever is in the way. */
export function* go(g: Guest, to: () => Vector3, near = 0.5, secs = 5, jumpy = false): Go {
  const t0 = X.t, last = g.pos.clone(); let look = 0, side = 0, stuckT = 0, tries = 0
  while (X.t - t0 < secs) {
    if (!g.can) { g.want.set(0, 0, 0); if (g.tug) return false; yield 0.12; continue }
    d.subVectors(to(), g.pos).setY(0); const l = d.length(); if (l < near) { g.want.set(0, 0, 0); return true } d.divideScalar(l)
    if (X.t > look) { look = X.t + 0.1; side = 0; o.set(g.pos.x, g.pos.y + 0.24, g.pos.z); for (const a of ANG) { v.set(d.x * cos(a) + d.z * sin(a), 0, d.z * cos(a) - d.x * sin(a)); const h = cast(o, v, Math.min(0.85, l), grp(GUEST, FIX | PROP), g.body); if (!h || h.timeOfImpact > l - near) { side = a; break } side = a } if (Math.abs(side) > 0.9 && Math.random() < 0.25) g.jumpQ = 0.1; if (g.pos.distanceTo(last) < 0.09) { stuckT += 0.1; if (stuckT > 0.45) { stuckT = 0; g.jumpQ = 0.12; if (++tries > 4) return false } } else { stuckT = 0; last.copy(g.pos) } }
    const slow = clamp(l / 0.9, 0.35, 1); g.want.set((d.x * cos(side) + d.z * sin(side)) * slow, 0, (d.z * cos(side) - d.x * sin(side)) * slow); if (jumpy && g.grounded && Math.random() < 0.02) g.jumpQ = 0.1; yield 0.001
  } g.want.set(0, 0, 0); return false
}
const spot = (g: Guest) => new Vector3(clamp(g.pos.x + rand(-2.2, 2.2), ROOM.x0 + 0.8, ROOM.x1 - 0.8), 0, clamp(g.pos.z + rand(-1.8, 1.8), -2, 2.6))
const others = (g: Guest) => X.guests.filter((q) => q !== g && !q.inside && !q.lifted && q.tum <= 0)
/** Somebody to be horrible to. The player gets a rest between turns at it. */
function victim(g: Guest): Guest | null { const all = others(g).filter((q) => !q.me || X.t > AI.nextMe); if (!all.length) return null; const me = all.find((q) => q.me); const q = me && Math.random() < 0.35 ? me : pick(all); if (q.me) AI.nextMe = X.t + rand(10, 16); return q }

export function* life(g: Guest): Co {
  yield rand(0.2, 1.6)
  for (;;) {
    if (g.me) { yield 1; continue }
    if (AI.mode === 'line') { yield* line(g); continue } if (AI.mode === 'pose') { g.want.set(0, 0, 0); yield 0.1; continue }
    if (AI.mode === 'tame') { yield* tame(g); continue }
    if (!g.can) { yield 0.15; continue }
    if (AI.turn === g.n) { yield* turn(g); yield 0.2; continue }
    const t = AI.mine(g); if (t && !g.holding && !t.data.no) { if (!t.holder) { if (yield* go(g, () => t.p, 0.62, 4)) if (!t.holder && g.can && !AI.blocked(g, t)) g.take(t) } else if (t.holder !== g && t.holder.n !== AI.turn) { const h = t.holder; g.face('rage', 2); if (yield* go(g, () => h.pos, 0.85, 4)) if (h.holding === t && g.can) { g.word('MINE', '#ff6b57'); X.steal(g, h); yield 0.5 } } yield 0.3; continue }
    yield* pastime(g); g.want.set(0, 0, 0); yield rand(0.2, 1)
  }
}
/** On the title: standing in line, badly. */
function* line(g: Guest): Co {
  const home = AI.spots[g.n]; if (home && g.dist(home) > 0.25) { yield* go(g, () => home, 0.16, 4); return } g.want.set(0, 0, 0); const r = Math.random(), a = g.animal; if (Math.abs(g.yaw) > 0.2 && !g.tum) g.yaw *= 0.5
  if (r < 0.25) { const q = pick(X.guests); g.lookAt = q === g ? null : q.animal.headWorld(new Vector3()) } else if (r < 0.36) { a.wave = 1; g.face('joy', 1.4); yield 1.4; a.wave = 0 } else if (r < 0.5) { g.jumpQ = 0.1 } else if (r < 0.62) { g.face(pick(['smug', 'greedy', 'sleepy', 'o', 'eww']), 1.6) } else if (r < 0.68) { g.st.dance = 1.6; yield 1.6 } else if (r < 0.71) { const q = X.guests.find((k) => k !== g && !k.me && g.dist(k.pos) < 1.3); if (q && !q.tum) { g.shove(q); yield 1 } } else g.lookAt = null
  yield rand(0.6, 2.2); g.lookAt = null
}
function* tame(g: Guest): Co {
  const u = X.me; if (u && g.can && u.want.lengthSq() > 0.1 && g.dist(u.pos) < 0.62) { v.subVectors(g.pos, u.pos).setY(0).normalize(); const w = v.x * u.want.z - v.z * u.want.x > 0 ? -1 : 1; g.want.set(v.x * 0.5 - u.want.z * w * 0.8, 0, v.z * 0.5 + u.want.x * w * 0.8); yield 0.35; return }
  const home = AI.spots[g.n]; if (home && g.can && g.dist(home) > 0.5) { yield* go(g, () => home, 0.3, 1.2); return } g.want.set(0, 0, 0); const me = X.me; if (me && g.can) { g.lookAt = me.animal.headWorld(new Vector3()); const a = atan2(me.pos.x - g.pos.x, me.pos.z - g.pos.z); g.yaw += Math.atan2(sin(a - g.yaw), cos(a - g.yaw)) * 0.5 } if (Math.random() < 0.2) g.face(pick(['happy', 'smug', 'o']), 1.2); yield rand(0.15, 0.4)
}
const POKE: [string, Vector3][] = [['tree', new Vector3(-2.55, 0, -1.7)], ['fire', new Vector3(-1.3, 0, -2.3)], ['sash', new Vector3(-3.7, 0, -0.9)], ['switch', new Vector3(3.95, 0, -1.75)], ['shelf', new Vector3(0.45, 0, -2.35)], ['stocking_2', new Vector3(-1.2, 0, -2.3)]]
function* pastime(g: Guest): Co {
  const r = Math.random(), held = g.holding, T = X.room.thing
  // use what they've got
  if (held?.kind === 'gift' && X.t > AI.nextUse && r < 0.5) { const id = held.data.id as string, q = victim(g); if (!q) return; AI.nextUse = X.t + rand(2.6, 5); const near = ({ pump: 1.3, chest: 1.5, megaphone: 2.6, mousetrap: 1.6, wetfloor: 1.8, cat: 1.7, gnome: 2.4, rat: 2.4, onion: 2 } as Record<string, number>)[id] ?? 3; g.face('greedy', 2); yield* go(g, () => q.pos, near, 3.5); if (g.holding !== held || !g.can) return; g.faceTo(q.pos); yield 0.12; const n = id === 'duck' ? 5 : id === 'pump' ? 5 : id === 'cake' ? 2 : 1; for (let i = 0; i < n && g.holding === held; i++) { g.faceTo(q.pos); g.useIt(); if (n > 1) yield 0.32 } yield rand(0.8, 1.6); return }
  if (r < 0.62 && X.t > AI.nextMean && g.cool <= 0) { const q = victim(g); if (q) { AI.nextMean = X.t + rand(2, 4.5); g.face('angry', 1.6); yield* go(g, () => q.pos, g.who === 'doug' ? 3 : g.who === 'norman' ? 2.6 : g.who === 'paul' ? 1.2 : 1.9, 3); if (g.can) { g.faceTo(q.pos); g.special(); yield 1.4 } } return }
  if (r < 0.7) { const s = pick([T.sofa, T.armchair, T.ottoman]); if (!s) return; if (yield* go(g, () => s.p, s === T.sofa ? 0.95 : 0.75, 5)) { g.face('joy', 3); g.jumpQ = 0.12; const c = s.center(new Vector3()), t0 = X.t; g.jumpHeld = true; while (X.t - t0 < 3 && g.can) { v.subVectors(c, g.pos); g.want.set(clamp(v.x * 2, -1, 1), 0, clamp(v.z * 2, -1, 1)); yield 0.05 } g.jumpHeld = false } return }
  if (!held && r < 0.86) { const t = X.things.filter((q) => !q.holder && q.lift && q.kind === 'prop' && q.mass < 14 && q.body.isEnabled() && !q.data.no && q.p.y < 1.3 && g.dist(q.p) < 4).sort(() => Math.random() - 0.5)[0]; if (!t) return; if (!(yield* go(g, () => t.p, 0.55 + t.size[0] * 0.3, 4)) || t.holder || !g.can) return; g.take(t); yield rand(0.3, 0.8); if (t.mat === 'food') { if (Math.random() < 0.7) g.useIt(); else { yield* go(g, () => v.set(2.2, 0, -1.5), 0.9, 4); g.release() } return } const q = victim(g); if (q && g.holding === t) { yield* go(g, () => q.pos, 2.6, 2.5); if (g.holding === t && g.can) { g.faceTo(q.pos); if (t.name === 'a cushion' && g.dist(q.pos) < 1.7) g.useIt(); else g.throwIt() } } return }
  if (r < 0.93) { const [n, at] = pick(POKE); if (yield* go(g, () => at, 0.45, 5)) { if (n === 'switch' && Math.random() < 0.5) return; g.animal.thump(2); g.animal.wave = 1; X.room.poke(n, v.set(at.x, 1, at.z - 0.5), 1); g.face('smug', 1); yield 0.4; g.animal.wave = 0 } return }
  if (r < 0.95 && T.tv) { if (yield* go(g, () => T.tv.p, 1.1, 4)) { X.room.zap(); g.face('joy') } return }
  // or just hang about and stare
  const s = spot(g); yield* go(g, () => s, 0.4, 3); const w = X.guests.find((q) => q.n === AI.turn); if (w) { g.lookAt = w.animal.headWorld(new Vector3()); g.faceTo(w.pos) } yield rand(0.5, 1.5); g.lookAt = null; if (Math.random() < 0.15) { g.animal.wave = 1; g.cry(1, 0.35); yield 0.8; g.animal.wave = 0 }
}
/** Its number is up: open one, or rob someone. */
function* turn(g: Guest): Co {
  yield rand(0.5, 1.2); let lost = 0
  while (AI.turn === g.n) {
    if (!g.can) { yield 0.15; continue } const p = AI.plan(g); if (!p) { yield 0.3; continue }
    if (p.steal && lost < 2) {
      const t = p.steal; if (g.holding && g.holding !== t) { g.release(); yield 0.2 } g.face('greedy', 3); const at = () => (t.holder ? t.holder.pos : t.p); g.lookAt = at(); const ok = yield* go(g, at, t.holder ? 0.85 : 0.65, 7, true); g.lookAt = null; if (AI.turn !== g.n) return; if (!ok) { lost++; continue }
      if (g.can) { if (t.holder) { X.steal(g, t.holder); yield 0.1; yield () => !g.tug; if (AI.turn === g.n) { lost++; yield 0.8 } } else if (!t.data.no && X.grab(g, t)) g.take(t) } yield 0.3; continue
    }
    const w = p.open; if (!w || w.dead) { yield 0.3; continue }
    if (g.holding !== w) { if (g.holding) { g.release(); yield 0.2 } if (w.holder) { const h = w.holder; if (yield* go(g, () => h.pos, 0.85, 5)) { X.steal(g, h); yield () => !g.tug } continue } if (!(yield* go(g, () => w.p, 0.62, 6))) { w.place(g.point(0.5, new Vector3()).setY(0.4)) } if (w.holder || !g.can) continue; g.take(w); yield 0.45; const s = spot(g); s.z = Math.max(-0.8, s.z); yield* go(g, () => s, 0.3, 0.8) }
    if (g.holding === w && g.can) { g.face('greedy', 1); X.rip(g, w); yield rand(0.28, 0.5) } else yield 0.2
  }
}
/** How much a guest wants a gift, 0…7 hearts. */
export function love(g: Guest, id: string) { const d = GIFTS[id]; return d.hearts + (d.tags.includes(LOVES[g.who]) ? 2 : 0) }
void [PI, hypot, S]
