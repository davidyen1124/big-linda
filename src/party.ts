// The evening itself: turns, crimes, disasters, the photo. And Linda's lesson.
import { Vector3 } from 'three'
import { AI, life, love } from './ai'
import { clamp, pick, rand, type FaceName } from './animal'
import { upTo, type Co } from './co'
import { X } from './ctx'
import { disco, GIFT_IDS, GIFTS, giftThing, loadGift, present, rip } from './gifts'
import { type Guest } from './guest'
import { feed, fetch as bring, fling, hostBusy, liftTree, point, resetHost, sit, slap, sneeze, stamp, tilt, trunk } from './host'
import { LINDA_AT } from './linda'
import { W } from './phys'
import { Rules } from './rules'
import { S } from './sound'
import type { Thing } from './thing'
const { sin, cos, PI, hypot, max, min } = Math
export type Mode = 'title' | 'party' | 'tutorial' | 'photo' | 'stay'
export type Hint = '' | 'move' | 'jump' | 'grab' | 'use' | 'special'
export const TURN = 25
const v = new Vector3(), now = () => X.t
const clear = new Vector3(2.0, 0, 1.2)

export const P = {
  mode: 'title' as Mode, rules: null as Rules | null, things: [] as Thing[], left: 0, between: false, hint: '' as Hint, step: 0, steps: 0,
  /** What the arrow points at. */
  mark: null as null | (() => Vector3 | null), result: null as null | Result[], used: [] as string[],
  // the screen listens to these
  onTurn: () => {}, onMode: () => {}, onOwners: () => {}, onPhoto: (_: () => void) => {}, onCard: () => {}, big: (_: string, _c?: string) => {},
}
export interface Result { g: Guest; id: string; love: number }
const G = (n: number) => X.guests.find((g) => g.n === n)!
/** Guests by seat; n = seat. */
const turnOf = () => (P.rules && P.rules.phase !== 'done' && !P.between ? P.rules.turn : -1)
export const myTurn = () => !!X.me && turnOf() === X.me.n
const idx = (t: Thing) => (t.data.gi ?? -1) as number
const owned = (g: Guest) => { const r = P.rules; if (!r) return null; const i = r.of(g.n); return i < 0 ? null : P.things[i] }

// ───────── the narrator: one line at a time, never in a hurry
let lines: string[] = [], lineT = 0, quiet = 0
export const tell = { show: (_: string) => {} }
X.say = (s) => { if (lines.length > 2) lines = lines.slice(-2); lines.push(s) }
X.hush = () => { lines = []; lineT = 0; tell.show('') }
let chatT = 0
X.chatter = (s) => { if (X.t > chatT && !lines.length && lineT < 0.6 && (P.mode === 'party' || P.mode === 'stay')) { chatT = X.t + 7; X.say(s) } }
export function narrate(dt: number) { lineT -= dt; quiet += dt; if (lineT <= 0 && lines.length) { const s = lines.shift()!; tell.show(s); lineT = lines.length ? 1.7 : clamp(1.1 + s.length * 0.032, 1.8, 4); quiet = 0 } else if (quiet > 5.5 && P.mode !== 'tutorial') { tell.show(''); quiet = -1e9 } }
let sticky = ''
/** A tutorial line: stays until the next one. */
function teach(s: string) { if (sticky === s) return; sticky = s; lines = []; lineT = 0; X.say(s) }

// ───────── everything off the floor, everyone back
function wipe() {
  X.co.stop(); resetHost(); X.tilt.set(0, 0, 0); W.gravity = { x: 0, y: -17, z: 0 }; S.stopLoops(); lines = []; lineT = 0; sticky = ''; P.mark = null; P.hint = ''; P.result = null; P.left = 0; P.between = false; P.rules = null; AI.turn = -1; AI.nextMe = X.t + 9; AI.nextMean = X.t + 4; AI.nextUse = X.t + 3
  for (const g of X.guests) { g.reset(); g.tongueTo(0, g.pos) } for (const t of [...X.things]) if (t.kind !== 'prop') t.remove(); P.things = []; X.room.reset()
  for (const g of X.guests) X.co.run(life(g), 'ai')
}
const SPOT = [[-1.9, 0.2], [-1.15, 1.0], [-0.42, 0.35], [0.45, 1.05], [1.2, 0.4], [1.95, 1.0]]
export function title() {
  wipe(); P.mode = 'title'; AI.mode = 'line'; lineUp(); X.guests.forEach((g, i) => { g.place(AI.spots[i].x, AI.spots[i].z, 0); g.animal.number(null) }); X.room.thing.table?.place(v.set(0.1, 0, -0.75)); X.room.thing.ottoman?.place(v.set(3.1, 0, 1.0)); X.song = 'music_title'; S.song('music_title'); P.onMode()
}
const LINE = [-2.05, -1.22, -0.42, 0.42, 1.24, 2.05], ROWS = [[0.9, 2.1], [0.02, 0.75], [0.72, 0.5], [1.78, 0.6], [1.72, 1.95], [0.08, 2.0]]
/** Where they stand on the title: a line, or two rows on an upright phone. */
export function lineUp() { const tall = innerWidth / innerHeight < 0.8; X.guests.forEach((_, i) => (AI.spots[i] = tall ? new Vector3(ROWS[i][0], 0, ROWS[i][1]) : new Vector3(LINE[i], 0, 1.75 + (i % 2) * 0.16))) }

// ───────── the party
/** Picks six presents nobody has seen yet. */
export function choose(first = false) { let pool = GIFT_IDS.filter((g) => !P.used.includes(g)); if (pool.length < 6) { P.used = []; pool = [...GIFT_IDS] } const stars = ['megaphone', 'cannon', 'cake', 'chest', 'boombox', 'extinguisher', 'fan', 'duck', 'horse', 'cat', 'microwave', 'ukulele'], duds = ['onion', 'trash', 'bust', 'plunger', 'rat', 'wetfloor']; const take = (from: string[], n: number) => { const o: string[] = []; const p = from.filter((g) => pool.includes(g)); while (o.length < n && p.length) o.push(p.splice(Math.floor(rand(p.length)), 1)[0]); return o }; const a = take(stars, first ? 4 : 3), b = take(duds, 1); const rest = pool.filter((g) => !a.includes(g) && !b.includes(g)); while (a.length + b.length < 6 && rest.length) a.push(rest.splice(Math.floor(rand(rest.length)), 1)[0]); const ids = [...a, ...b].sort(() => Math.random() - 0.5); P.used.push(...ids); return ids }
let next: string[] | null = null
/** Fetches the next party's presents ahead of time. */
/** The presents picked for the next party. */
export const coming = () => next ?? []
export const preload = async () => { next ??= choose(P.used.length === 0); await Promise.all(next.map(loadGift)) }
export async function party() {
  await preload(); const ids = next!; next = null; wipe(); P.mode = 'party'; AI.mode = 'line'; X.song = 'music_party'; S.song('music_party'); const seats = X.guests.map((g) => g.n).sort(() => Math.random() - 0.5)
  const me = X.me!.n, k = seats.indexOf(me); if (k > 3) { const j = Math.floor(rand(1, 4)); [seats[k], seats[j]] = [seats[j], seats[k]] } P.rules = new Rules(seats, ids); P.between = true
  X.guests.forEach((g, i) => { g.place(SPOT[i][0], SPOT[i][1], rand(-0.3, 0.3)); AI.spots[i] = new Vector3(SPOT[i][0], 0, SPOT[i][1]); g.animal.number(null) }); if (X.me) X.me.lookAt = null
  ids.forEach((id, i) => { const a = i / 6 * 2 * PI, t = present(id, v.set(-2.05 + sin(a) * 0.62 * (1 + (i % 2) * 0.35), 0.02 + (i % 3) * 0.02, -1.15 + cos(a) * 0.5), i); t.data.gi = i; P.things[i] = t; t.body.wakeUp() })
  P.onMode(); P.onOwners(); X.co.run(evening(), 'party'); void preload()
}
function* evening(): Co {
  const r = P.rules!; yield 0.3; S.play('doorbell', { v: 0.6 }); yield 0.3; X.linda.look = X.me!.pos; X.say('Big Linda’s house. Six guests, six presents, one doorway.'); yield 2; S.play('drumroll', { v: 0.6, max: 1.6 }); X.say('Everyone gets a number. Nobody gets a choice.'); yield 0.9
  for (let i = 0; i < 6; i++) { const g = G(r.order[i]); g.animal.number(i + 1); S.play('number', { r: 1 + i * 0.06 }); g.animal.thump(3); X.fx.word(String(i + 1), g.animal.headWorld(new Vector3()).setY(g.H + 0.45), '#ffffff', 0.55); g.face(i > 3 ? 'smug' : i === 0 ? 'eww' : 'happy', 1.4); yield 0.24 }
  P.onOwners(); yield 1; AI.mode = 'party'; AI.nextMean = X.t + 3; AI.nextMe = X.t + 8; X.co.run(trouble(), 'trouble'); yield* begin()
  while (r.phase !== 'done') { yield 0.1; if (P.between || P.mode !== 'party') continue; const g = G(r.turn); if (!g.tug && !hostBusy()) P.left -= 0.1; S.loop('clock_tick_loop', g.me && P.left < 9 && P.left > 0 ? 0.6 : 0); if (P.left <= 0) yield* late(g) }
  yield 2.2; yield* photo()
}
/** Next one, please. */
function* begin(): Co {
  const r = P.rules!; lines = lines.slice(0, 1).filter((l) => l.startsWith('Stolen')); P.between = false; P.left = TURN; const g = G(r.turn), last = r.phase === 'last'; AI.turn = g.n; g.st.sleep = g.st.freeze = 0; P.onTurn(); P.onOwners(); S.play('bell_small'); if (r.stage >= 5 || last) { X.song = 'music_chase'; if (X.room.disco <= 0) S.song('music_chase') } X.linda.look = g.pos
  if (g.me) { S.play('tada', { v: 0.7 }); P.big(last ? 'Last swap' : r.back >= 0 ? 'Go again!' : 'Your turn!'); X.say(last ? 'Number one may swap with anyone. Or keep it, and pretend.' : r.options.length ? 'Open a present, or take someone else’s.' : 'You’re first. Open a present.') }
  else { X.say(last ? `${g.name} was number one, so ${g.name} gets the last swap.` : r.back >= 0 ? pick([`${g.name} has been robbed, and goes again.`, `${g.name} is fine. ${g.name} is completely fine.`, `Now ${g.name} needs a new favourite thing.`]) : `Number ${r.stage + 1}. ${g.name}.`); g.face('greedy', 1.6) } if (!hostBusy() && X.linda.away <= 0) trunk(point(() => g.animal.headWorld(v), 0.9)); yield 0.1
}
function after(secs: number) { P.between = true; AI.turn = -1; S.loop('clock_tick_loop', 0); P.onTurn(); P.onOwners(); X.co.run((function* () { yield secs; yield* upTo(4, () => !hostBusy(), now); if (P.rules && P.rules.phase !== 'done') yield* begin() })(), 'party') }
/** Twenty-five seconds is plenty. */
function* late(g: Guest): Co {
  const r = P.rules!; S.loop('clock_tick_loop', 0); S.play('timer_end'); if (g.me) S.play('fail', { v: 0.7, delay: 0.5 }); if (r.phase === 'last') { r.keep(); X.say(`${g.name} keeps it.`); P.onOwners(); return } X.say(g.me ? 'Linda has waited long enough.' : `${g.name} is thinking. Linda is not.`); P.left = 8; const i = r.gifts.findIndex((q) => !q.opened), w = P.things[i]; trunk(fling(g, new Vector3(-1.9, 0.3, -0.9))); yield () => !hostBusy(); yield 0.7; if (r.turn !== g.n || r.phase !== 'round' || !w || w.dead) return; if (w.holder && w.holder !== g) w.holder.release(); if (g.tum) yield* upTo(2, () => !g.tum, now); if (g.holding && g.holding !== w) g.release(); g.st.panic = g.st.dance = 0; if (!w.holder) g.take(w); for (let k = 0; k < 5 && !w.dead; k++) { open(g, w); yield 0.24 }
}
/** Tears at a present, if it's allowed. */
function open(g: Guest, t: Thing) {
  const r = P.rules, i = idx(t); g.animal.thump(3); g.animal.jiggle(rand(-1, 1), 1)
  if (P.mode === 'tutorial') { const k = rip(t); if (k) { k.owner = g; Tut.got(k) } return } if (i < 0) { const k = rip(t); if (k) { k.data.gi = -1; k.owner = null; X.say(`${GIFTS[k.data.id].name}. From nobody, to anybody.`); S.play('tada', { v: 0.6 }) } return }
  if (!r || P.mode !== 'party') return; if (turnOf() !== g.n) { S.play(['shake_box', 'shake_soft', 'shake_glass'][i % 3]); t.wob = 1; if (g.me) deny('Not your turn. Shaking is allowed.'); return } if (!r.canOpen(i)) { if (g.me) deny('Number one already has one.'); return }
  const k = rip(t); if (!k) return; k.owner = g; k.data.gi = i; P.things[i] = k; r.open(i); const d = GIFTS[k.data.id], l = love(g, k.data.id); S.duck(1.6); S.play('tada'); S.play(l >= 5 ? 'cheer' : l <= 2 ? 'laugh' : pick(['aww', 'cheer', 'laugh']), { v: 0.6, delay: 0.25 }); if (l >= 5) { S.play('clap_paws', { v: 0.5, delay: 0.5 }); S.play('party_horn', { v: 0.4, delay: 0.35 }) } g.face((l >= 5 ? 'joy' : l >= 3 ? 'happy' : l === 2 ? 'eww' : 'sob') as FaceName, 3); g.cry(l >= 4 ? 1.15 : 0.85); P.big(d.name, '#fff6e6'); X.say(d.line); for (const o of X.guests) if (o !== g && !o.tum) { o.lookAt = k.p; o.face(l >= 5 ? 'shock' : l <= 2 ? 'smug' : 'happy', 1.8) } X.co.run((function* () { yield 2; for (const o of X.guests) o.lookAt = null })()); after(g.me ? 2.6 : 2)
}
let denyT = 0
function deny(s: string) { if (X.t < denyT) return; denyT = X.t + 1.2; S.play('ui_tap', { r: 0.7 }); X.hush(); X.say(s) }
/** A clean, legal robbery. */
function claim(g: Guest, t: Thing) {
  const r = P.rules!, i = idx(t), last = r.phase === 'last', old = last ? owned(g) : null; const vn = G(r.steal(i)); t.owner = g; const d = GIFTS[t.data.id]; S.play('win', { v: 0.5 }); g.face('greedy', 2.4); vn.face('rage', 1); X.co.run((function* () { yield 1; if (!vn.tum) { vn.set('sob', 1.6) } })()); S.play('gasp', { v: 0.7 }); if (vn.me) { X.shake = max(X.shake, 0.3); P.big('Robbed!', '#ff6b57') }
  X.say(last ? `${g.name} swaps with ${vn.name}. That’s that.` : pick([`${g.name} takes ${low(d.name)} from ${vn.name}.`, `${low(d.name, true)} belongs to ${g.name} now. Ask ${g.name}.`, `${vn.name} had ${low(d.name)}. Briefly.`])); if (last && old) { old.owner = vn; trunk(bring(old, vn)) }
  if (r.locked(i)) { X.say(`Stolen three times. Linda says ${low(d.name)} stays with ${g.name}.`); trunk(stamp(t)) } if (r.phase === 'done') { P.onOwners(); AI.turn = -1; P.onTurn() } else after(1.5)
}
const low = (s: string, cap = false) => s.replace(/^(A|An|The|One|Somebody’s) /, cap ? 'The ' : 'the ')
/** Took it when it wasn't your turn. */
function naughty(g: Guest, t: Thing) {
  const o = t.owner; if (!o || o === g) return; const r = P.rules!
  if (X.linda.away > 0) { const mine = owned(g); if (mine && !r.locked(idx(t)) && !r.locked(idx(mine))) { r.swap(g.n, o.n); t.owner = g; mine.owner = o; if (mine.holder === g) g.release(); o.face('shock', 2); S.play('gasp'); X.say('Linda was looking the other way. That’s a swap.'); P.onOwners(); AI.nextMe = 0 } else X.say(mine ? 'Locked is locked. Even in the dark.' : `Nothing to swap for it yet. ${o.name} would like a word.`); return }
  X.co.run((function* () { yield 0.9; if (t.holder !== g && g.holding !== t) return; X.hush(); X.say(pick(['Linda saw that.', 'It wasn’t your turn. Linda can count.', 'There are rules. They are enormous and standing in the doorway.'])); trunk(fling(g, new Vector3(-3.2, 0.5, 1.4))); trunk(bring(t, o)) })())
}

X.grab = (g, t) => {
  if (P.mode === 'tutorial') return Tut.grab(g, t); const r = P.rules, i = idx(t); if (!r || P.mode !== 'party' || i < 0 || t.kind !== 'gift' || t.owner === g || !t.owner) return true
  if (turnOf() === g.n) { const w = r.whyNot(i); if (!w) { X.co.run((function* () { yield 0.05; if (g.holding === t && !P.rules!.whyNot(i) && turnOf() === g.n) claim(g, t) })()); return true } if (g.me) deny(w === 'locked' ? 'Locked. Linda stamped it.' : w === 'back' ? 'Not straight back. Somebody else’s, or a new one.' : 'No.'); t.wob = 0.8; return false }
  if (!g.me && g.who !== 'doug') return false; if (!g.me) return false; X.co.run((function* () { yield 0.05; if (g.holding === t) naughty(g, t) })()); return true
}
X.steal = (g, o) => {
  const t = o.holding; if (!t) return; if (P.mode === 'tutorial') { Tut.steal(g, o); return } const r = P.rules, i = idx(t)
  if (!r || P.mode !== 'party' || i < 0 || t.kind !== 'gift' || t.owner === g) { g.tugWith(o); return } if (turnOf() === g.n) { const w = r.whyNot(i); if (w && w !== 'own') { if (g.me) deny(w === 'locked' ? 'Locked. Linda stamped it.' : 'Not straight back. Somebody else’s, or a new one.'); t.wob = 0.8; return } g.tugWith(o, (won) => { if (won && turnOf() === g.n && t.owner !== g && !r.whyNot(i)) claim(g, t); else if (!won && g.me) X.say(`${o.name} held on. Pull harder.`) }); return }
  if (!g.me) { if (t.owner !== g) return } g.tugWith(o, (won) => { if (won) naughty(g, t) })
}
X.rip = (g, t) => open(g, t)
X.onTake = (g, t) => { Tut.took(g, t) }
X.onThrow = () => {}
X.onHit = (g, by) => { Tut.hit(g, by); if (by?.me && g !== by && Math.random() < 0.12) X.chatter(pick([`${g.name} will remember this.`, `${g.name} is lying down now.`, 'Season’s greetings.', `${g.name} had only just got up.`])) }
X.onPoke = (w) => Tut.poke(w)
X.onMove = (g) => Tut.move(g)
AI.mine = (g) => (P.mode === 'party' ? owned(g) : null)
AI.blocked = (g, t) => t.kind === 'gift' && !!t.owner && t.owner !== g
AI.plan = (g) => {
  const r = P.rules; if (!r || turnOf() !== g.n) return null; const w = r.gifts.map((_, i) => i).filter((i) => r.canOpen(i)).map((i) => P.things[i]).filter((t) => t && !t.dead).sort((a, b) => g.dist(a.p) - g.dist(b.p)); const best = r.options.map((i) => ({ i, l: love(g, r.gifts[i].id) + (r.gifts[i].owner === X.me?.n ? 0.5 : 0) })).sort((a, b) => b.l - a.l)[0]; g.happy = 0
  if (r.phase === 'last') { const mine = r.of(g.n), l = mine >= 0 ? love(g, r.gifts[mine].id) : 0; if (best && best.l > l + 0.6) return { steal: P.things[best.i] }; r.keep(); X.say(`${g.name} keeps ${low(GIFTS[r.gifts[mine]?.id]?.name ?? 'it')}. ${g.name} would like everyone to stop asking.`); P.onOwners(); AI.turn = -1; P.onTurn(); return null }
  const key = `${r.stage}:${r.turn}`; if (AIkey !== key) { AIkey = key; AIwant = Math.random() } const go = best && (best.l >= 5 ? AIwant < 0.85 : best.l >= 4 ? AIwant < 0.6 : AIwant < 0.18); return go ? { steal: P.things[best.i], open: w[0] } : { open: w[0] }
}
let AIkey = '', AIwant = 0

// ───────── the house joins in
function* trouble(): Co {
  let bag: number[] = []; yield rand(9, 13)
  for (;;) {
    yield () => !hostBusy() && !X.guests.some((g) => g.tug) && P.mode !== 'photo'; if (!bag.length) bag = [0, 1, 2, 3, 4, 5, 6, 7].sort(() => Math.random() - 0.5); const n = bag.pop()!
    if (n === 0) trunk(sneeze()); else if (n === 1) { X.say('The lights have gone for a walk.'); X.room.setPower(false); X.linda.away = 6; for (const g of X.guests) if (Math.random() < 0.5) g.cry(1.3); yield () => X.room.power } else if (n === 2) yield* tilt(); else if (n === 3) { if (X.room.timber()) { X.say('The tree would like to lie down.'); yield 5 } } else if (n === 4) { X.say('Linda has put a song on. Linda has put THE song on.'); S.play('tv_channel', { v: 0.4 }); disco(6) } else if (n === 5) yield* chimney(); else if (n === 6) { X.room.openWindow(true); X.chatter('The weather has invited itself.'); yield 7; X.room.openWindow(false) } else trunk(sit())
    yield rand(12, 19)
  }
}
/** Something comes down it. Not who you think. */
function* chimney(): Co { X.say('Something is coming down the chimney.'); for (let i = 0; i < 4; i++) { S.play('plaster', { v: 0.5 + i * 0.1 }); X.fx.puff(v.set(-1.3 + rand(-0.3, 0.3), 1, -2.8), 3, 0.1, '#4a4146', 0.6, -0.6); X.room.poke('walls', v, 1); yield 0.35 } const id = pick(GIFT_IDS.filter((g) => !P.rules?.gifts.some((q) => q.id === g))); let ok = false; loadGift(id).then(() => (ok = true)).catch(() => {}); yield* upTo(4, () => ok, now); const at = new Vector3(-1.3, 0.9, -2.45); if (ok) { const t = present(id, at, 3); t.data.gi = -1; t.body.wakeUp(); t.setVel(rand(-0.6, 0.8), 2.5, 4.6) } S.play('wood_crash'); S.play('fire_whoosh'); X.shake = 0.7; X.fx.puff(at, 16, 0.24, '#4a4146', 2.6, 0.5); X.fx.puddle(-1.3, -2.1, 0.6, 'soot', 30); for (const g of X.guests) if (hypot(g.pos.x + 1.3, g.pos.z + 2.3) < 1.9) { g.animal.flash('#2b2230', 1); g.knock(v.subVectors(g.pos, at).clone(), 4.6) } yield 0.6; X.say('A present for nobody. First come, first served.') }

// ───────── the photograph
function* photo(): Co {
  P.mode = 'photo'; AI.mode = 'pose'; AI.turn = -1; X.co.stop('trouble'); X.co.stop('gift'); X.co.stop('ai'); S.stopLoops(); resetHost(); S.song('music_title'); X.song = 'music_title'; const r = P.rules!; X.room.setPower(true); P.onMode(); X.say('Family photo. Everybody look like you meant it.'); yield 0.7; S.play('whoosh')
  X.guests.forEach((g, i) => { for (const k in g.st) g.st[k as 'sob'] = 0; g.fat = 0; g.want.set(0, 0, 0); g.turn = 0; g.dash = null; if (g.tug) g.tug.end(g); if (g.roll) g.unroll(); g.animal.neck.set(0, 0, 0); g.animal.headUp = 0; g.animal.wave = 0; g.clearMask(); if (g.inside) g.inside = false; const t = owned(g); if (g.holding && g.holding !== t) g.release(); const a = (i - 2.5); g.place(1.0 + a * 0.62, i % 2 ? -0.55 : 0.05, -a * 0.05); if (t && g.holding !== t) { if (t.holder) t.holder.release(); g.take(t) } g.lookAt = X.cam.position }); for (const n of ['table', 'ottoman']) X.room.thing[n]?.place(v.set(n === 'table' ? -2.4 : 3.2, 0, 1.2)); for (const t of X.things) if (!t.holder && t.body.isEnabled() && t.p.x > -1.2 && t.p.x < 3.2 && t.p.z > -1.4 && t.p.z < 3 && t.p.y < 0.8 && t.mass < 30) t.place(v.set(rand(-3.8, -2.2), 0.4, rand(-0.6, 2.4)))
  X.linda.look = X.cam.position; X.linda.mood('happy'); yield 0.5
  P.result = X.guests.map((g) => ({ g, id: r.gifts[r.of(g.n)]?.id ?? 'onion', love: 0 })).map((q) => ({ ...q, love: min(7, love(q.g, q.id)) })).sort((a, b) => b.love - a.love); for (const q of P.result) q.g.animal.mood(q.love >= 5 ? 'joy' : q.love >= 3 ? 'happy' : q.love === 2 ? 'eww' : 'sad'); yield 1.4
  for (const s of ['Three.', 'Two.']) { X.hush(); X.say(s); S.play('timer_tick'); yield 0.75 } X.linda.look = null; trunk(sneeze()); yield 2.24; let shot = false; P.onPhoto(() => (shot = true)); S.play('camera'); S.play('flash', { v: 0.7 }); yield () => shot; X.hush(); X.say('Lovely.'); yield 0.9; AI.mode = 'party'; X.linda.mood('calm'); P.mode = 'stay'; for (const g of X.guests) X.co.run(life(g), 'ai'); for (const g of X.guests) { g.lookAt = null; g.animal.mood('calm') } P.onMode(); P.onCard()
}
/** Stay and play with everything, no turns. */
export function stay() { P.rules = null; P.mode = 'stay'; X.song = 'music_party'; S.song('music_party'); for (const g of X.guests) g.animal.number(null); for (const t of X.things) t.owner = null; X.co.run(trouble(), 'trouble'); P.onMode(); P.onOwners() }

// ───────── Linda's lesson
const Tut = {
  gift: null as Thing | null, bounced: 0, hitBy: {} as Record<string, number>, moved: 0, special: 0, allow: null as Thing | null, held: false,
  got(k: Thing) { this.gift = k }, grab(g: Guest, t: Thing) { return g.me || !t.owner || t.owner === g }, steal(g: Guest, o: Guest) { if (g.me) g.tugWith(o); }, took(g: Guest, _t: Thing) { if (g.me) this.held = true }, hit(g: Guest, by: Guest | null) { if (by?.me) this.hitBy[g.who] = (this.hitBy[g.who] ?? 0) + 1 }, poke(w: string) { if (w === 'bounce:me') this.bounced++ }, move(g: Guest) { if (g.me) this.special++ },
}
const TSPOT = [[-2.9, -0.55], [1.5, -1.35], [-1.3, -0.75], [-0.35, -1.35], [2.95, -0.55], [2.65, 1.55]]
export async function tutorial() {
  await Promise.all(['megaphone', 'cake'].map(loadGift)); wipe(); P.mode = 'tutorial'; AI.mode = 'tame'; P.steps = 9; P.step = 0; X.song = 'music_title'; S.song('music_title'); Object.assign(Tut, { gift: null, bounced: 0, hitBy: {}, special: 0, held: false }); let k = 0
  for (const g of X.guests) { g.animal.number(null); if (g.me) g.place(0.3, 2.3, PI); else { AI.spots[g.n] = new Vector3(TSPOT[k][0], 0, TSPOT[k][1]); g.place(TSPOT[k][0], TSPOT[k][1], 0); k++ } } P.onMode(); X.co.run(lesson(), 'party')
}
function* lesson(): Co {
  const me = X.me!, L = X.linda, them = X.guests.filter((g) => !g.me), A = them[1], B = them[3], C = them[4], D = them[0], head = (g: Guest) => () => g.animal.headWorld(new Vector3()).setY(g.pos.y + g.H + 0.3); const step = (n: number, h: Hint, s: string, mark: null | (() => Vector3 | null)) => { P.step = n; P.hint = h; P.mark = mark; teach(s); S.play('ui_page', { v: 0.6 }); P.onTurn() }; const done = () => { S.play('win', { v: 0.6 }); P.mark = null; P.hint = ''; X.fx.confetti(me.chest(new Vector3()), 10); me.face('joy', 1) }
  yield 0.6; L.face('happy', 2); L.talkT = 1; S.play('elephant_rumble'); const star = new Vector3(2.0, 0, -1.0)
  step(1, 'move', 'This is Linda. She’s stuck in the doorway. Go and say hello.', () => star.clone().setY(0.5)); yield () => me.dist(star) < 0.8; done(); L.flap(9); L.face('joy', 2); S.play('elephant_trumpet', { v: 0.7 }); teach('She likes you. Probably.'); yield 1.5
  const sofa = X.room.thing.sofa; Tut.bounced = 0; step(2, 'jump', 'That’s the sofa. Jump on it. Properly.', () => sofa.center(new Vector3()).setY(1.35)); yield () => Tut.bounced >= 3; done(); yield 0.7
  const p = present('megaphone', new Vector3(1.0, 0.9, -1.4), 0); p.data.gi = -1; p.body.wakeUp(); step(3, 'grab', 'Linda has a present for you. Pick it up.', () => (p.dead || p.holder ? null : p.center(new Vector3()).setY(p.p.y + 0.8))); trunk(bring(p, new Vector3(0.2, 0.05, 0.75))); yield () => me.holding === p || p.dead; done()
  step(4, 'use', 'Now rip it open. Keep ripping.', null); while (!Tut.gift) { P.hint = me.holding === p ? 'use' : 'grab'; P.mark = p.dead || me.holding === p ? null : () => p.center(new Vector3()).setY(p.p.y + 0.8); yield 0.1 } const g = Tut.gift as Thing; done(); P.big('A Megaphone', '#fff6e6'); S.play('tada'); teach('A megaphone. Every present does something terrible.'); yield 2
  Tut.hitBy = {}; step(5, 'use', `Say hello to ${A.name}. Get close, face ${A.name}, and use it.`, head(A)); while (!Tut.hitBy[A.who]) { P.hint = me.holding === g ? (me.dist(A.pos) < 3 ? 'use' : 'move') : 'grab'; P.mark = me.holding === g ? head(A) : () => g.center(new Vector3()).setY(g.p.y + 0.8); yield 0.1 } done(); teach(`${A.name} heard you.`); yield 1.6
  Tut.hitBy = {}; const pil = [X.room.thing.pillow_1, X.room.thing.pillow_2]; step(6, 'grab', `Everything in the room can be picked up and thrown. Throw something at ${D.name}.`, head(D)); while (!Tut.hitBy[D.who]) { P.hint = 'grab'; if (!me.holding && !P.mark) P.mark = head(D); if (me.holding === g) P.mark = head(D); void pil; yield 0.1 } done(); teach(`${D.name} was in the way of it.`); yield 1.6
  const ck = giftThing('cake', null, C.pos.clone().setY(1.6)); ck.owner = C; ck.data.gi = -1; ck.solid(false); C.take(ck); C.face('greedy', 6); C.cry(1.1); step(7, 'grab', `${C.name} has cake. You want cake. Take it, and keep pulling.`, head(C)); while (ck.holder !== me && !ck.dead) { P.hint = 'grab'; P.mark = me.tug ? null : ck.holder === C ? head(C) : () => ck.center(new Vector3()).setY(ck.p.y + 0.7); if (me.holding && me.holding !== ck && me.dist(C.pos) < 1.6 && !me.tug) teach('Hands full. Throw that first.'); else teach(`${C.name} has cake. You want cake. Take it, and keep pulling.`); yield 0.1 } done(); ck.owner = me; teach('At the party you may steal a present on your turn. The one you rob goes next.'); yield 3.2
  P.step = 8; P.onTurn(); teach('Stolen three times? Linda stamps it, and it stays put.'); if (ck.holder !== me) trunk(point(() => ck.p, 0.6)); trunk(stamp(ck)); yield () => !hostBusy(); yield 1.8
  Tut.special = 0; Tut.hitBy = {}; step(9, 'special', `One more. ${me.name} can do something awful. Go near ${B.name} and do it.`, head(B)); while (!Tut.special) { P.hint = me.holding && me.who === 'doug' ? 'grab' : 'special'; yield 0.1 } yield 1.6; done(); teach('That’s everything. There was never much to it.'); L.face('joy', 4); yield 1.4; disco(6); for (let i = 0; i < 5; i++) { X.fx.confetti(v.set(rand(-2, 2), 2, rand(-1, 1.5)), 14); yield 0.3 } yield 1; P.hint = ''; P.step = 10; P.onMode()
}
/** Player feeds Linda: throw or carry food to her. */
let fedT = 0
export function feedCheck() { if (X.t < fedT || hostBusy() || P.mode === 'photo' || P.mode === 'title') return; for (const t of X.things) if (t.mat === 'food' && t.kind === 'prop' && !t.data.no && (t.holder ? t.holder.me : true) && hypot(t.p.x - LINDA_AT.x, t.p.z - LINDA_AT.z) < 1.55 && (t.holder || t.hot > 0 || t.p.y < 0.4)) { fedT = X.t + 14; trunk(feed(t)); return } }
/** Lights out for too long: Linda finds the switch. */
let darkT = 0, treeT = 0
export function lights() { if (!X.room.tree.goal) treeT = X.t; else if (X.t - treeT > 5.5 && !hostBusy()) { treeT = X.t; trunk(liftTree()) } if (X.room.power) { darkT = X.t; return } if (X.t - darkT < 6.5 || hostBusy()) return; darkT = X.t; trunk((function* () { const L = X.linda; L.reach = new Vector3(4.2, 1.25, -2.05); yield* upTo(1.2, () => L.there(0.2), now); X.room.setPower(true); L.face('smug', 1.4); yield 0.2 })()) }
/** Tapping Linda. Once is fine. */
let pokes = 0, pokeT = 0
export function pokeLinda() { if (X.t > pokeT) pokes = 0; pokeT = X.t + 5; pokes++; const L = X.linda; L.thump(1); if (pokes < 4 || hostBusy()) { L.face(pick(['happy', 'smug', 'eww', 'o']), 1.4); L.flap(8); L.talkT = 0.6; S.play(pokes % 2 ? 'elephant_rumble' : 'elephant_trumpet', { v: 0.6, r: 1 + pokes * 0.06 }); X.fx.spray(v.set(2.3, 1.9, -2.1), pokes > 2 ? 'anger' : 'heart', 3, { up: 1, g: 0.5, v: 1 }) } else { pokes = 0; X.say('Linda does not like being poked four times.'); trunk(X.me && P.mode !== 'title' ? slap(X.me) : sneeze()) } }
void [clear, cos, max]
