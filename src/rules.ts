// White elephant, just the rules. No screen, no room, no feelings.
export interface Gift { id: string; owner: number; steals: number; opened: boolean }
export const LOCK = 3
export class Rules {
  gifts: Gift[]; phase: 'round' | 'last' | 'done' = 'round'; stage = 0; turn: number
  /** The gift that was just taken from the one whose turn it is: not straight back. */
  back = -1
  /** order[k] = the guest who drew number k + 1. */
  constructor(public order: number[], ids: string[]) { this.gifts = ids.map((id) => ({ id, owner: -1, steals: 0, opened: false })); this.turn = order[0] }
  of(who: number) { return this.gifts.findIndex((g) => g.owner === who) }
  locked(i: number) { return this.gifts[i].steals >= LOCK }
  canOpen(i: number) { return this.phase === 'round' && !this.gifts[i].opened }
  /** Why not? '' = go ahead. */
  whyNot(i: number): '' | 'done' | 'wrapped' | 'own' | 'locked' | 'back' { const g = this.gifts[i]; return this.phase === 'done' ? 'done' : !g.opened ? 'wrapped' : g.owner === this.turn ? 'own' : this.locked(i) ? 'locked' : i === this.back ? 'back' : '' }
  get options() { return this.gifts.map((_, i) => i).filter((i) => this.whyNot(i) === '') }
  open(i: number) { if (!this.canOpen(i)) throw new Error('cannot open'); const g = this.gifts[i]; g.opened = true; g.owner = this.turn; this.back = -1; this.next() }
  /** Returns the guest who was robbed. */
  steal(i: number) {
    if (this.whyNot(i)) throw new Error('cannot steal: ' + this.whyNot(i)); const g = this.gifts[i], v = g.owner, thief = this.turn
    if (this.phase === 'last') { const mine = this.of(thief); g.owner = thief; g.steals++; if (mine >= 0) this.gifts[mine].owner = v; this.phase = 'done' } else { g.owner = thief; g.steals++; this.turn = v; this.back = i }
    return v
  }
  /** Two guests end up with each other's gift (somebody wasn't looking). */
  swap(a: number, b: number) { const x = this.of(a), y = this.of(b); if (x >= 0) this.gifts[x].owner = b; if (y >= 0) this.gifts[y].owner = a }
  /** Number one is happy as it is. */
  keep() { if (this.phase === 'last') this.phase = 'done' }
  private next() { this.stage++; if (this.stage >= this.order.length) { this.phase = this.options.length ? 'last' : 'done'; this.turn = this.order[0]; if (!this.options.length) this.phase = 'done' } else this.turn = this.order[this.stage] }
}
