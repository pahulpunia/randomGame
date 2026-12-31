/* What you carry: eight slots on the keys 1 to 8, a pack behind them (bigger with a satchel or a frame pack), and what you
   wear. A slot holds { id, n } and for a tool also w: the hits (a torch: the seconds) left in it. Crafting and building near a
   workbench also use what is in the chests around it. The screen for all this is pack.js. */
'use strict';
const HOT = 8, CHEST_SLOTS = 40, BENCH_REACH = 15;       // BENCH_REACH: how far a workbench reaches, to you and to chests
const isTool = id => !!TOOLS[id] && !TOOLS[id].thrown && id !== 'hands', stackOf = id => ITEMS[id] ? ITEMS[id].stack : 1;
const freshOf = id => isTool(id) ? TOOLS[id].wear || TOOLS[id].burn : 0, tintOf = id => (ITEMS[id] || TOOLS[id] || GEAR[id] || { c: '#f3e3c0' }).c;
const ORDER = [...Object.keys(ITEMS), ...Object.keys(TOOLS).filter(isTool), ...Object.keys(GEAR)], byKind = (a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id) || b.n - a.n || (b.w || 0) - (a.w || 0);
const kindOf = id => SLOTS.findIndex(l => l.includes(id));

const Inv = {
  slots: [], gear: {}, sel: -1,
  clear() { this.slots = []; this.gear = {}; this.sel = -1; this.nearAt = undefined; },
  // how many slots there are. More can be in use for a while (an old saved game), but nothing new goes into those
  size() { return HOT + (this.gear.pack ? 32 : this.gear.satchel ? 24 : 16); }, used() { return this.slots.filter(Boolean).length; },
  n(id) { let k = 0; for (const s of this.slots) if (s && s.id === id) k += s.n; return k; }, has(id) { return id === 'hands' || this.n(id) > 0; },
  // the best tool you have for a job (a row of SLOTS), and where something is: in your hand, on the keys, or in the pack
  best(k) { return SLOTS[k].find(t => this.has(t)); }, find(id) { const h = this.slots[this.sel]; return h && h.id === id ? this.sel : this.slots.findIndex(s => s && s.id === id); },
  room(id) { const st = stackOf(id); let k = 0; for (let i = 0, n = this.size(); i < n; i++) { const s = this.slots[i]; if (!s) k += st; else if (s.id === id) k += Math.max(0, st - s.n); } return k; },
  // tools and things you throw go on the keys first (a spare doesn't), everything else into the pack
  order(id) { const hot = [], pack = [], kin = isTool(id) ? SLOTS[kindOf(id)] : []; for (let i = 0, n = this.size(); i < n; i++) (i < HOT ? hot : pack).push(i); return (TOOLS[id] || id === 'plating') && !this.slots.some((s, i) => s && i < HOT && kin.includes(s.id)) ? [...hot, ...pack] : [...pack, ...hot]; },
  // puts k of something in (below 0: takes it out) and returns how many fitted. w: what is left of a tool
  add(id, k = 1, quiet, w) {
    if (k <= 0) { this.take(id, -k); return k; } const st = stackOf(id), order = this.order(id); let left = k; if (st > 1) for (const i of order) { const s = this.slots[i]; if (left && s && s.id === id && s.n < st) { const q = Math.min(left, st - s.n); s.n += q; left -= q; this.mark(i); } }
    for (const i of order) if (left && !this.slots[i]) { const q = Math.min(left, st); this.slots[i] = this.stack(id, q, w); left -= q; this.mark(i); }
    if (left && !quiet) UI.full(id); const got = k - left; if (got) { if (ITEMS[id]) G.stats.gathered += got; if (!quiet) UI.gain(id, got); } this.changed(); return got;
  },
  stack(id, n, w) { return isTool(id) ? { id, n: 1, w: Math.min(w || freshOf(id), freshOf(id)) } : { id, n }; },
  // the same, whether there is room or not (saved games, tests)
  cram(id, k = 1, w) { const got = this.room(id) >= k ? this.add(id, k, true, w) : 0; for (let left = k - got; left > 0;) { const q = Math.min(left, stackOf(id)); let i = this.slots.findIndex(s => !s); if (i < 0) i = this.slots.length; this.slots[i] = this.stack(id, q, w); left -= q; } this.changed(); },
  // out of the smallest stacks first, and out of the pack before the keys
  take(id, k) { const l = this.slots.map((s, i) => [s, i]).filter(q => q[0] && q[0].id === id).sort((a, b) => (a[1] < HOT) - (b[1] < HOT) || a[0].n - b[0].n); for (const [s, i] of l) { const q = Math.min(s.n, k); s.n -= q; k -= q; if (!s.n) this.slots[i] = null; if (k <= 0) break; } this.changed(); },
  // k of slot i, used up. When that was the last, the next stack of it takes the place
  spend(i, k = 1) { const s = this.slots[i]; if (!s) return; s.n -= k; if (s.n <= 0) { this.slots[i] = null; const j = this.slots.findIndex(q => q && q.id === s.id); if (j >= 0) { this.slots[i] = this.slots[j]; this.slots[j] = null; } } this.changed(); },
  changed() { UI.dirty = true; syncHand(); }, mark(i) { UI.fresh.set(i, G.clock); },

  // ---- making things: what you carry, and what is in the chests round a workbench you are near ----
  stores() { if (this.nearAt === undefined || Math.abs(G.clock - this.nearAt) > 0.2) { this.nearAt = G.clock; const by = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < BENCH_REACH && Math.abs(a.y - b.y) < 9, benches = Build.list.filter(p => /^(bench|forge)$/.test(p.kind) && by(p, P)); this.near = benches.length ? Build.list.filter(p => p.kind === 'chest' && benches.some(b => by(b, p))) : []; } return this.near; },
  have(id) { let k = this.n(id); for (const c of this.stores()) k += c.items[id] || 0; return k; }, can(cost) { return Object.keys(cost).every(k => this.have(k) >= cost[k]); },
  pay(cost) { for (const k in cost) { const own = Math.min(this.n(k), cost[k]); if (own) this.take(k, own); let left = cost[k] - own; for (const c of this.stores()) { const q = Math.min(c.items[k] || 0, left); if (q > 0) { Net.op('put', c.id, k, -q); left -= q; } } } },

  // ---- moving things about ----
  // k of slot i to slot j: on to the same thing, into a gap, or the two change places
  move(i, j, k) {
    const a = this.slots[i], b = this.slots[j]; if (i === j || !a || j < 0 || j >= this.size()) return false; k = Math.min(k || a.n, a.n); const st = stackOf(a.id);
    if (b && b.id === a.id && st > 1 && b.n < st) { const q = Math.min(k, st - b.n); b.n += q; a.n -= q; if (!a.n) this.slots[i] = null; } else if (!b && k < a.n) { this.slots[j] = { id: a.id, n: k }; a.n -= k; } else if (k < a.n) return false; else { this.slots[j] = a; this.slots[i] = b || null; } this.changed(); return true;
  },
  // between the keys and the pack
  quick(i) { const s = this.slots[i]; if (!s) return false; const to = []; for (let j = i < HOT ? HOT : 0, n = i < HOT ? this.size() : HOT; j < n; j++) to.push(j); const same = to.find(j => this.slots[j] && this.slots[j].id === s.id && s.n < 99 && this.slots[j].n < stackOf(s.id)), gap = to.find(j => !this.slots[j]); if (same !== undefined) { this.move(i, same); return this.slots[i] && gap !== undefined ? this.move(i, gap) : true; } return gap !== undefined && this.move(i, gap); },
  split(i) { const s = this.slots[i]; if (!s || s.n < 2) return false; for (const j of [...this.order('wood')]) if (!this.slots[j]) return this.move(i, j, Math.floor(s.n / 2)); return false; },
  // stacks put together and sorted, the keys left alone
  tidy() { const out = []; for (const s of this.slots.slice(HOT)) if (s) { const st = stackOf(s.id); if (st > 1) for (const o of out) if (o.id === s.id && o.n < st) { const q = Math.min(s.n, st - o.n); o.n += q; s.n -= q; } if (s.n) out.push(s); } this.slots.length = HOT; out.sort(byKind).forEach((s, i) => { this.slots[HOT + i] = s; }); this.changed(); },
  // puts what is in slot i down at your feet
  drop(i, k) { const s = this.slots[i]; if (!s) return; k = Math.min(k || s.n, s.n); if (!Sacks.give(s.id, k, s.w)) return; s.n -= k; if (!s.n) this.slots[i] = null; this.changed(); },
  // wearing a thing from slot i, and taking it off again
  wear(i) { const s = this.slots[i]; if (!s || !GEAR[s.id]) return false; if (this.gear[s.id]) { UI.toast(`You already have a ${GEAR[s.id].n.toLowerCase()} on`); return false; } this.slots[i] = null; this.gear[s.id] = true; Rig.rebuild(); this.changed(); return true; },
  shed(id) { if (!this.gear[id]) return false; delete this.gear[id]; const out = () => this.slots.some((s, i) => s && i >= this.size()); if (out()) this.tidy(); const over = out(); if (over || !this.add(id, 1, true)) { this.gear[id] = true; UI.toast(over ? 'You carry too much to take that off' : 'There is no room for it in your pack'); Snd.play('deny'); return false; } Rig.rebuild(); return true; },
  // wears a tool down by a hit. When it breaks, the next one of its kind comes out of the pack
  use(id, k = 1) {
    if (!TOOLS[id].wear) return; const i = this.find(id), s = this.slots[i]; if (!s) return; s.w -= k; UI.dirty = true; if (s.w > 0) return; this.slots[i] = null; Snd.play('break'); const kind = SLOTS[kindOf(id)] || [], j = this.slots.findIndex(q => q && kind.includes(q.id)); if (j >= 0) { this.slots[i] = this.slots[j]; this.slots[j] = null; } UI.toast(`Your ${TOOLS[id].n.toLowerCase()} broke${j >= 0 ? '. You take out the other one' : ''}`); this.changed();
  },

  // ---- saved games ----
  save() { return { slots: this.slots.map((s, i) => s ? [i, s.id, s.n, ...(s.w ? [+s.w.toFixed(1)] : [])] : 0).filter(Boolean), gear: Object.assign({}, this.gear), sel: this.sel }; },
  load(o) {
    this.clear(); if (!o) return; this.gear = tidy(o.gear, GEAR); if (Array.isArray(o.slots)) { for (const q of o.slots) if (Array.isArray(q)) { const [i, id, n, w] = q; if (i >= 0 && i < 90 && (ITEMS[id] || isTool(id) || GEAR[id]) && n > 0) this.slots[i | 0] = this.stack(id, Math.min(n | 0, stackOf(id)) || 1, w); } this.sel = clamp(o.sel === undefined ? -1 : o.sel | 0, -1, HOT - 1); }
    else { for (const l of SLOTS) for (const t of l) if (isTool(t) && o.tools && o.tools[t] > 0) this.cram(t, 1, o.tools[t]); const its = tidy(o.items, ITEMS); for (const id of ORDER) if (its[id]) this.cram(id, its[id]); }   // from before there were slots
    this.changed();
  }
};

// ---- chests: any number of anything, shown as stacks; 40 stacks is all that fits ----
const Chest = {
  stacks(p) { const out = []; for (const id in p.items) for (let n = p.items[id]; n > 0; n -= stackOf(id)) out.push({ id, n: Math.min(n, stackOf(id)) }); for (const [id, w] of p.tools || []) out.push({ id, n: 1, w: w || undefined }); return out.sort(byKind); },
  count: p => Object.keys(p.items).length + (p.tools || []).length,
  room(p, id) { const used = this.stacks(p).length, st = stackOf(id), n = p.items[id] || 0; return Math.max(0, (CHEST_SLOTS - used) * st + (n % st ? st - n % st : 0)); },
  // from slot i of yours into the chest; returns how many went
  put(p, i, k) { const s = Inv.slots[i]; if (!s) return 0; k = Math.min(k || s.n, s.n, this.room(p, s.id)); if (!k) { UI.toast('That chest is full'); Snd.play('deny'); return 0; } if (ITEMS[s.id]) Net.op('put', p.id, s.id, k); else Net.op('stash', p.id, s.id, Math.round(s.w || 0)); s.n -= k; if (!s.n) Inv.slots[i] = null; Inv.changed(); return k; },
  // k of something out of it: into slot j if that is given and suits, or wherever there is room
  get(p, id, k, w, j) {
    if (ITEMS[id]) { k = Math.min(k, p.items[id] || 0); const s = j === undefined ? undefined : Inv.slots[j]; let got = 0; if (j !== undefined && j < Inv.size() && (!s || (s.id === id && s.n < stackOf(id)))) { got = Math.min(k, stackOf(id) - (s ? s.n : 0)); Inv.slots[j] = { id, n: (s ? s.n : 0) + got }; Inv.changed(); } if (got < k) got += Inv.add(id, k - got, true); if (got) Net.op('put', p.id, id, -got); else UI.full(id); return got; }
    if (!(p.tools || []).some(t => t[0] === id)) return 0; if (j !== undefined && j < Inv.size() && !Inv.slots[j]) { Inv.slots[j] = Inv.stack(id, 1, w); Inv.changed(); } else if (!Inv.add(id, 1, true, w)) { UI.full(id); return 0; } Net.op('fetch', p.id, id, Math.round(w || 0)); return 1;
  }
};
// saved games from before tools and buildings were made to last longer (version 5): as much is left of everything as there was
const WORE = { hatchet: 70, steelaxe: 240, pick: 60, steelpick: 220, spear: 60, harpoon: 220, bow: 110, torch: 165 };
function sturdier(sv) {
  const up = (id, w) => WORE[id] && w > 0 ? w * freshOf(id) / WORE[id] : w, kit = l => { if (Array.isArray(l)) for (const t of l) if (Array.isArray(t)) t[1] = up(t[0], t[1]); };
  const inv = o => { if (o && Array.isArray(o.slots)) { for (const q of o.slots) if (Array.isArray(q) && q[3]) q[3] = up(q[1], q[3]); } else if (o && o.tools) for (const id in o.tools) o.tools[id] = up(id, o.tools[id]); };
  inv(sv.inv || sv); for (const id in sv.guests || {}) if (sv.guests[id]) inv(sv.guests[id].inv || sv.guests[id]); for (const s of sv.sacks || []) if (s) kit(s.kit); for (const p of sv.pieces || []) { if (p.hp) p.hp = Math.min(HP[p.kind] || p.hp, p.hp * 1.5); kit(p.tools); }
}
// tools and clothes as they are kept in chests and sacks: [what, hits left]
const tidyKit = l => (Array.isArray(l) ? l : []).filter(t => Array.isArray(t) && (isTool(t[0]) || Object.hasOwn(GEAR, t[0]))).slice(0, 60).map(([id, w]) => [id, isTool(id) ? clamp(Math.round(+w || 1), 1, freshOf(id)) : 0]);
// takes one tool out of such a list: the one whose wear is nearest
const pluck = (l, id, w) => { let b = -1; l.forEach((t, i) => { if (t[0] === id && (b < 0 || Math.abs(t[1] - w) < Math.abs(l[b][1] - w))) b = i; }); return b < 0 ? null : l.splice(b, 1)[0]; };
