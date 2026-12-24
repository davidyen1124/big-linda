import { LOCK, Rules } from '../src/rules'
let n = 0; const ok = (c: unknown, m: string) => { n++; if (!c) { console.error('✗ ' + m); process.exitCode = 1 } }
const ids = ['a', 'b', 'c', 'd', 'e', 'f']
{ const r = new Rules([2, 0, 1, 3, 4, 5], ids); ok(r.turn === 2, 'number one starts'); ok(!r.options.length, 'nothing to steal at first'); r.open(3); ok(r.of(2) === 3 && r.turn === 0, 'opened, next number'); ok(r.whyNot(3) === '', 'number two may steal'); ok(r.whyNot(0) === 'wrapped', 'no stealing wrapped ones')
  ok(r.steal(3) === 2, 'number one is robbed'); ok(r.turn === 2, 'the robbed one goes next'); ok(r.whyNot(3) === 'back', 'not straight back'); r.open(0); ok(r.turn === 1 && r.back === -1, 'then the next number') 
  r.steal(3); ok(r.turn === 0 && r.gifts[3].steals === 2, 'stolen twice'); r.steal(0); ok(r.turn === 2, 'chain goes on'); ok(r.whyNot(3) === '', 'the first gift is free again'); r.steal(3); ok(r.locked(3) && r.turn === 1, 'locked after ' + LOCK); ok(r.whyNot(3) === 'locked', 'locked stays') }
let steals = 0, longest = 0
for (let k = 0; k < 5000; k++) { // random parties always end, and everyone goes home with exactly one gift
  const o = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5), r = new Rules(o, ids); let t = 0
  while (r.phase !== 'done' && t++ < 200) { const w = r.gifts.map((_, i) => i).filter((i) => r.canOpen(i)), s = r.options; if (r.phase === 'last') { if (s.length && Math.random() < 0.7) r.steal(s[Math.floor(Math.random() * s.length)]); else r.keep(); continue } if (s.length && (Math.random() < 0.6 || !w.length)) { r.steal(s[Math.floor(Math.random() * s.length)]); steals++ } else r.open(w[Math.floor(Math.random() * w.length)]) ; if (Math.random() < 0.1) { const a = r.gifts.filter((g) => g.owner >= 0); if (a.length > 1) r.swap(a[0].owner, a[1].owner) } }
  longest = Math.max(longest, t); ok(r.phase === 'done' && t < 200, 'party ends'); ok(new Set(r.gifts.map((g) => g.owner)).size === 6 && r.gifts.every((g) => g.owner >= 0 && g.opened), 'one gift each') }
console.log(`${n} checks, ${(steals / 5000).toFixed(1)} steals a party, longest ${longest} turns`)
