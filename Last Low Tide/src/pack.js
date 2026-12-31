/* The pack screen: your slots, what you wear, and what a thing is for and where to find it; beside them crafting, or a chest.
   Drag things where you want them (outside the panel puts them down for a friend). Right click uses or wears a thing, Shift
   and a click sends it across, 1 to 8 over a slot puts it on that key, Q puts it down. inventory.js does the moving. */
'use strict';
const wearOf = s => s && s.w ? clamp(s.w / freshOf(s.id), 0, 1) : 1, lower = id => nameOf(id).toLowerCase();
const cellHTML = s => s ? `${ic(iconOf(s.id), { tone: 0.32 })}${s.id === 'bow' ? `<em>${Inv.n('arrow')}</em>` : s.n > 1 ? `<em>${s.n}</em>` : ''}${wearOf(s) < 0.985 ? `<u class="${wearOf(s) < 0.25 ? 'low' : ''}"><i style="width:${Math.max(6, wearOf(s) * 100).toFixed(0)}%"></i></u>` : ''}` : '';
const wherePlans = r => SITES.find(s => s.id === r.plan).where.replace('the ', 'on the ').replace('on the drowned', 'in the drowned');

Object.assign(UI, {
  // pick: the slot you clicked. hover: the one under the mouse. look: a thing somebody asks about (a recipe or one of its materials)
  fresh: new Map(), pick: null, hover: null, look: null, drag: null, stacks: [], quiet: 0,

  // what is in a slot, by its name on the page: s:3 your slot 3, c:2 the chest's stack 2, g:coat something you wear
  thing(key) { if (!key) return null; const [at, i] = key.split(':'), s = at === 's' ? Inv.slots[i] : at === 'c' ? this.stacks[i] : Inv.gear[i] ? { id: i, n: 1 } : null; return s ? { id: s.id, n: s.n, w: s.w, at, i: at === 'g' ? i : +i, key } : null; },
  tiles(el, list, key, extra = () => '', mark = () => '') {
    while (el.children.length < list.length) { const b = document.createElement('button'); b.type = 'button'; el.append(b); } while (el.children.length > list.length) el.lastChild.remove();
    list.forEach((s, i) => { const b = el.children[i], k = key(i), cls = `cell${s ? '' : ' none'}${this.pick === k ? ' sel' : ''}${mark(s, i)}`; if (b.dataset.cell !== k) b.dataset.cell = k; if (b.className !== cls) b.className = cls; if (b._s !== (s ? s.id : '')) { b._s = s ? s.id : ''; b.style.setProperty('--c', s ? tintOf(s.id) : '#fff'); b.setAttribute('aria-label', s ? nameOf(s.id) : 'Empty'); } setHTML(b, extra(i) + cellHTML(s)); });
  },

  // the screen is made when it opens; after that only what has changed is drawn again, so the mouse never loses what it is on
  frame() {
    this.pick = this.hover = this.look = null; this.endDrag();
    $('menu').innerHTML = `<div class="panel"><section class="bag"><header><h2>Your pack</h2><button class="tiny" data-do="sort">${ic('sort-descending')}Sort</button></header><div class="cells" id="cells"></div><div class="cells" id="hots"></div><div class="worn" id="worn"></div><div class="info" id="info"></div></section><section class="make" id="make"></section><button class="close" data-close aria-label="Close">${ic('x')}</button></div>`;
  },
  sheet() {
    if (!$('cells')) this.frame(); const last = Inv.slots.reduce((m, s, i) => s ? i + 1 : m, 0), n = Math.ceil(Math.max(Inv.size(), last) / 8) * 8, isNew = i => this.fresh.has(i) && G.clock - this.fresh.get(i) < 1.5 ? ' new' : '';
    this.tiles($('hots'), [...Array(HOT)].map((_, i) => Inv.slots[i] || null), i => 's:' + i, i => `<small>${i + 1}</small>`, (s, i) => (i === Inv.sel ? ' on' : '') + (s && s.id === 'torch' && P.torch ? ' lit' : '') + isNew(i));
    this.tiles($('cells'), [...Array(n - HOT)].map((_, i) => Inv.slots[i + HOT] || null), i => 's:' + (i + HOT), undefined, (s, i) => (i + HOT >= Inv.size() ? ' over' : '') + isNew(i + HOT));
    const worn = Object.keys(GEAR); this.tiles($('worn'), worn.map(id => Inv.gear[id] ? { id, n: 1 } : null), i => 'g:' + worn[i], i => Inv.gear[worn[i]] ? '' : ic(iconOf(worn[i]))); worn.forEach((id, i) => { $('worn').children[i].title = GEAR[id].n; });
    if (this.open === 'chest') this.store(); else this.recipes(); this.tell();
  },

  // ---- what is this, what is it for, and where do I get it? ----
  seen() { const at = k => this.thing(k); return this.look ? { id: this.look, at: '?' } : at(this.hover) || at(this.pick) || (this.hover && this.hover[0] === 'g' ? { id: this.hover.slice(2), at: '?' } : null); },
  facts(t) {
    const id = t.id, I = ITEMS[id], T = isTool(id) ? TOOLS[id] : null, chip = (i, s, c) => `<span${c ? ` style="--c:${c}"` : ''}>${i ? ic(i) : ''}${s}</span>`, out = [];
    if (I) { if (I.food) out.push(chip('meat', '+' + I.food)); if (I.water) out.push(chip('droplet', '+' + I.water)); if (I.warm) out.push(chip('temperature', '+' + I.warm)); if (I.heal) out.push(chip('heart', '+' + I.heal)); if (I.hurt) out.push(chip('heart', '-' + I.hurt)); }
    if (T) { if (T.dmg) out.push(chip('', `Damage ${T.dmg}`)); if (T.reach) out.push(chip('', `Reach ${T.reach} m`)); if (T.chop) out.push(chip('', `Chopping ${T.chop}`)); if (T.mine) out.push(chip('', `Mining ${T.mine}`)); if (t.at !== '?') out.push(chip('', `${Math.ceil(wearOf(t) * 100)}% left`)); }
    if (t.at === '?') { const n = Inv.n(id), far = Inv.have(id) - n; if (I) out.push(chip('', `You have ${n}${far ? `, and ${far} in ${Inv.stores().length > 1 ? 'the chests' : 'the chest'}` : ''}`)); } return out.join('');
  },
  tell() {
    const e = $('info'); if (!e) return; const t = this.seen(); if (!t) { setHTML(e, `<p class="how">${COARSE ? 'Tap a thing to see what it is for. Drag it where you want it.' : ['<kbd>drag</kbd> move it, or drop it outside to put it down', '<kbd>right click</kbd> eat, use or wear it', `<kbd>shift</kbd> <kbd>click</kbd> send it ${this.open === 'chest' ? 'to the chest and back' : 'to the keys and back'}`, '<kbd>1</kbd> to <kbd>8</kbd> put it on that key'].map(q => `<span>${q}</span>`).join('')}</p>`); return; }
    const r = RECIPES.find(q => q.id === t.id), I = ITEMS[t.id], d = I ? I.d : GEAR[t.id] ? GEAR[t.id].d : r ? r.d + '.' : '', from = I ? I.from : r && r.plan && !G.plans[r.plan] ? 'Plans ' + wherePlans(r) : '', mine = t.at !== '?' && t.key === this.pick, act = [], b = (k, s) => act.push(`<button data-do="${k}">${s}</button>`);
    if (mine) { const verb = this.verb(t); if (t.at === 'g') b('across', 'Take off'); else if (t.at === 'c') { b('across', 'Take'); if (t.n > 1) b('half', 'Take half'); } else { if (verb) b('use', verb); if (this.open === 'chest') b('across', 'Put in the chest'); else b('across', t.i < HOT ? 'Off the keys' : 'On a key'); if (t.n > 1) b('split', 'Split'); b('drop', 'Put down'); } }
    setHTML(e, `<i style="--c:${tintOf(t.id)}">${ic(iconOf(t.id), { tone: 0.32 })}</i><div><b>${nameOf(t.id)}${t.n > 1 ? ` <small>${t.n}</small>` : ''}</b><p>${d}</p>${this.facts(t) ? `<div class="facts">${this.facts(t)}</div>` : ''}${from ? `<p class="from">${ic('map-pin', { filled: true })}${from}</p>` : ''}${act.length ? `<div class="acts">${act.join('')}</div>` : ''}</div>`);
  },
  verb(t) { const I = ITEMS[t.id]; return GEAR[t.id] ? 'Wear' : t.id === 'torch' ? (P.torch ? 'Put out' : 'Light') : isTool(t.id) || TOOLS[t.id] || t.id === 'plating' ? 'Hold' : !I ? '' : I.heal ? 'Use' : I.water > (I.food || 0) ? 'Drink' : I.food ? 'Eat' : ''; },

  // ---- crafting ----
  recipes() {
    const m = $('make'), box = Inv.stores(); if (m._for !== this.tab) { m._for = this.tab; m._box = null; m.innerHTML = `<div class="tabs">${CATS.map(c => `<button data-tab="${c}" class="${c === this.tab ? 'on' : ''}">${c}</button>`).join('')}</div><p class="hint" id="from-box"></p><div class="scroll"><div class="grid">${RECIPES.filter(r => r.cat === this.tab).map(r => `<button data-make="${r.id}" data-about="${r.id}"></button>`).join('')}</div></div>`; }
    setHTML($('from-box'), box.length ? `${ic('treasure-chest')}Uses what is in the ${box.length > 1 ? `${box.length} chests` : 'chest'} near your ${Build.list.some(p => p.kind === 'bench' && Math.hypot(p.x - P.x, p.z - P.z) < BENCH_REACH) ? 'workbench' : 'forge'} too` : '');
    for (const e of m.querySelectorAll('.grid > button')) {
      const r = RECIPES.find(q => q.id === e.dataset.make), id = r.id, locked = r.plan && !G.plans[r.plan], on = r.gear && Inv.gear[id], near = !r.near || Build.near(r.near), ok = !locked && near && Inv.can(r.cost), own = r.tool ? Inv.slots.filter(s => s && s.id === id) : [], cls = `rec${locked ? ' lock' : ok ? ' ok' : ''}`; if (e.className !== cls) e.className = cls;
      const note = on ? 'you have it' : own.length ? `yours: ${Math.ceil(Math.max(...own.map(wearOf)) * 100)}%` : r.give && Inv.n(Object.keys(r.give)[0]) ? `you have ${Inv.n(Object.keys(r.give)[0])}` : '';
      setHTML(e, `<i style="--c:${tintOf(id)}">${ic(iconOf(id), { tone: locked ? 0 : 0.32 })}</i><b>${nameOf(id)}${note ? ` <small>${note}</small>` : ''}</b><p>${r.d}</p>${locked ? `<em>Plans: ${wherePlans(r)}</em>` : `<div class="cost">${Object.keys(r.cost).map(k => { const n = Inv.n(k), h = Inv.have(k); return `<span class="${h < r.cost[k] ? 'no' : ''}" data-about="${k}">${ic(ITEMS[k].i)}${ITEMS[k].n} ${h}/${r.cost[k]}${n < r.cost[k] && h >= r.cost[k] ? ic('treasure-chest') : ''}</span>`; }).join('')}</div>${r.near ? `<em class="${near ? '' : 'no'}">${near ? 'You are by' : 'Go to'} ${STATIONS[r.near]}</em>` : ''}`}`);
    }
  },
  // many: up to five at once, for the things you make by the dozen
  make(id, many = 1) {
    const r = RECIPES.find(q => q.id === id), no = t => { Snd.play('deny'); if (t) this.toast(t); }; if (r.plan && !G.plans[r.plan]) return no(`You need the plans. They are ${wherePlans(r)}`); if (!Inv.can(r.cost)) { const k = Object.keys(r.cost).find(q => Inv.have(q) < r.cost[q]); this.pick = null; this.look = k; this.lookT = G.clock + 4; no(`You need ${r.cost[k] - Inv.have(k)} more ${lower(k)}`); this.tell(); return; } if (r.near && !Build.near(r.near)) return no(`Stand by ${STATIONS[r.near]} to make that`);
    if (r.build) { this.toggle(false); Build.start(id); return; } const out = r.give || { [id]: 1 }, what = Object.keys(out)[0], free = r.gear && !Inv.gear[id]; if (!free && Inv.room(what) < out[what] && !Object.keys(r.cost).some(k => Inv.slots.some(s => s && s.id === k && s.n <= r.cost[k]))) { this.full(what); return Snd.play('deny'); }
    if (r.give) { let n = 0; do { Inv.pay(r.cost); Inv.add(what, out[what]); n++; } while (n < many && Inv.can(r.cost) && Inv.room(what) >= out[what]); Snd.play('craft'); }
    else { Inv.pay(r.cost); Snd.play('craft'); if (r.gear) { if (free) { Inv.gear[id] = true; if (id === 'coat' || id === 'vest') Rig.rebuild(); this.toast(`${GEAR[id].n} made. You have it on`); } else { Inv.add(id, 1); this.toast(`Another ${lower(id)} made`); } } else {
      // a better one takes the old one's key
      const kin = SLOTS[kindOf(id)], j = Inv.slots.findIndex((s, i) => s && i < HOT && kin.includes(s.id) && kin.indexOf(s.id) > kin.indexOf(id)), had = Inv.has(id); if (j >= 0) { const old = Inv.slots[j]; Inv.slots[j] = Inv.stack(id, 1); Inv.mark(j); if (!Inv.add(old.id, 1, true, old.w)) Sacks.give(old.id, 1, old.w); } else Inv.add(id, 1, true); this.toast(`${TOOLS[id].n} made`); if (id === 'torch') { if (skyNow.night > 0.3) toggleTorch(true); } else if (!had) equip(id); } }
    Inv.changed(); this.sheet();
  },

  // ---- a chest ----
  store() {
    const b = this.box, m = $('make'), near = Build.list.filter(p => p.kind === 'chest' && Math.hypot(p.x - P.x, p.z - P.z) < 4.5 && Math.abs(p.y - P.y) < 3).sort((p, q) => p.x - q.x || p.z - q.z), key = near.map(p => p.id).join() + b.id; this.stacks = Chest.stacks(b);
    if (m._box !== key) { m._box = key; m._for = null; m.innerHTML = `<div class="tabs">${near.length > 1 ? near.map((p, i) => `<button data-box="${p.id}" class="${p === b ? 'on' : ''}">Chest ${i + 1}</button>`).join('') : '<h2>Chest</h2>'}</div><p class="hint" id="from-box"></p><div class="cells" id="store"></div><div class="btns"><button class="btn alt" data-do="stow">Put materials away</button><button class="btn alt" data-do="all">Take everything</button></div>`; }
    const n = Math.max(CHEST_SLOTS, Math.ceil(this.stacks.length / 8) * 8); this.tiles($('store'), [...Array(n)].map((_, i) => this.stacks[i] || null), i => 'c:' + i); setHTML($('from-box'), `${Inv.stores().includes(b) ? ic('workbench') + 'You can make and build things straight from here' : 'With a workbench near it, you can make things straight from it'}. ${this.stacks.length} of ${CHEST_SLOTS} slots full`);
  },
  chest(p) { this.show('chest', p); },
  // whose lid is up: the chest on the screen, and no other
  lift(p) { if (this.lifted === p) return; if (this.lifted && Build.list.includes(this.lifted)) Net.op('lid', this.lifted.id, 0); this.lifted = p; if (p) Net.op('lid', p.id, 1); },
  // everything you would not need on the way goes in; food, bandages and what is on the keys stays
  stow() { let n = 0; Inv.slots.forEach((s, i) => { if (s && i >= HOT && ITEMS[s.id] && !TOOLS[s.id] && !ITEMS[s.id].food && !ITEMS[s.id].water && !ITEMS[s.id].heal && Chest.room(this.box, s.id)) n += Chest.put(this.box, i); }); Snd.play(n ? 'bag' : 'deny'); if (!n) this.toast('Nothing to put away'); },
  takeAll() { let n = 0; for (const s of this.stacks) { if (!Inv.room(s.id)) continue; n += Chest.get(this.box, s.id, Math.min(s.n, Inv.room(s.id)), s.w); } Snd.play(n ? 'bag' : 'deny'); },

  // ---- doing things to a slot ----
  act(what, key) {
    const t = this.thing(key || this.pick); if (what === 'sort') { Inv.tidy(); this.pick = null; return Snd.play('bag'); } if (what === 'stow') return this.stow(); if (what === 'all') return this.takeAll(); if (!t) return; const own = t.at === 's', chest = this.open === 'chest'; let ok = true;
    if (what === 'use') { if (t.at === 'g') return this.act('across', key); if (t.at === 'c') return this.act('across', key); const I = ITEMS[t.id]; if (GEAR[t.id]) { ok = Inv.wear(t.i); if (ok) Snd.play('draw'); } else if (t.id === 'torch') { toggleTorch(); return; } else if (I && (I.food || I.water || I.heal)) { consume(t.id, t.i); return; } else if (isTool(t.id) || TOOLS[t.id] || t.id === 'plating') equip(t.id, t.i); else ok = false; if (!ok) Snd.play('deny'); return; }
    if (what === 'across') { if (t.at === 'c') ok = Chest.get(this.box, t.id, t.n, t.w); else if (t.at === 'g') { ok = Inv.shed(t.i); if (ok) this.pick = null; } else ok = chest ? Chest.put(this.box, t.i) : Inv.quick(t.i); }
    if (what === 'half') ok = Chest.get(this.box, t.id, Math.ceil(t.n / 2), t.w); if (what === 'split') ok = own && Inv.split(t.i); if (what === 'drop') { if (own) Inv.drop(t.i); else return; } if (ok) Snd.play('bag'); else if (what === 'split' || (what === 'across' && own && !chest)) { Snd.play('deny'); this.toast('No free slot'); }
    if (this.pick && !this.thing(this.pick)) this.pick = null; this.dirty = true;
  },
  // a drag let go over `to` (a slot, 'bag', 'chest', 'worn', or 'out' for the ground)
  drop(t, to) {
    const j = to.startsWith('s:') ? +to.slice(2) : undefined, box = to === 'chest' || to.startsWith('c:'), worn = to === 'worn' || to.startsWith('g:'), bag = j !== undefined || to === 'bag'; let ok = false;
    if (t.at === 's') ok = j !== undefined ? Inv.move(t.i, j) : box ? Chest.put(this.box, t.i) : worn && GEAR[t.id] ? Inv.wear(t.i) : to === 'out' ? (Inv.drop(t.i), true) : false;
    else if (t.at === 'c') ok = bag ? Chest.get(this.box, t.id, t.n, t.w, j) : false;
    else if (t.at === 'g' && !worn) { ok = Inv.shed(t.i); const i = Inv.find(t.id); if (ok && i >= 0) { if (j !== undefined) Inv.move(i, j); else if (box) Chest.put(this.box, i); else if (to === 'out') Inv.drop(i); } }
    const down = to === 'out'; if (ok) Snd.play(down ? 'pickup' : 'bag'); this.pick = null; this.dirty = true;
  },
  endDrag() { this.drag = null; $('ghost').style.display = 'none'; document.body.classList.remove('dragging'); for (const e of document.querySelectorAll('.cell.to')) e.classList.remove('to'); },
  // keys pressed while the screen is open; true if one meant something
  packKey(e) {
    const key = this.hover || this.pick, t = this.thing(key), d = /^(?:Digit|Numpad)([1-8])$/.exec(e.code); if (d) { if (t && t.at === 's') { if (Inv.move(t.i, d[1] - 1)) Snd.play('bag'); } else if (t) this.drop(t, 's:' + (d[1] - 1)); return true; }
    if (e.code === 'KeyQ') { this.act('drop', key); return true; } if (e.code === 'KeyF') { if (t && t.at === 's') this.act('use', key); return true; } return false;
  }
});

// ---- mouse and finger ----
{
  const menu = $('menu'), ghost = $('ghost'), cellOf = e => { const el = e.target && e.target.closest ? e.target.closest('[data-cell]') : null; return el ? el.dataset.cell : null; }, over = e => document.elementFromPoint(e.clientX, e.clientY);
  const target = e => { const el = over(e); if (!el || !el.closest('.panel')) return 'out'; const c = el.closest('[data-cell]'); return c ? c.dataset.cell : el.closest('.worn') ? 'worn' : el.closest('.bag') ? 'bag' : UI.open === 'chest' ? 'chest' : 'none'; };
  menu.addEventListener('pointerdown', e => {
    const key = cellOf(e); if (!key) return; if (e.button === 2) { UI.act('use', key); return; } if (e.button) return; const t = UI.thing(key); UI.drag = { key, t, x: e.clientX, y: e.clientY, id: e.pointerId, on: false }; const el = e.target.closest('[data-cell]'); if (el.hasPointerCapture && el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
  });
  addEventListener('pointermove', e => {
    if (!UI.open) return; const d = UI.drag; if (d && d.id === e.pointerId) {
      if (!d.on) { if (!d.t || Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return; d.on = true; UI.look = null; ghost.innerHTML = cellHTML(d.t); ghost.style.setProperty('--c', tintOf(d.t.id)); ghost.style.display = 'grid'; document.body.classList.add('dragging'); Snd.play('bag', 0.6); }
      ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`; const to = target(e); if (to !== d.to) { d.to = to; for (const c of menu.querySelectorAll('.cell.to')) c.classList.remove('to'); const c = to.includes(':') && menu.querySelector(`[data-cell="${to}"]`); if (c) c.classList.add('to'); ghost.classList.toggle('out', to === 'out' && d.t.at !== 'c'); } return;
    }
    if (e.pointerType === 'touch') return; const el = over(e), key = el ? cellOf({ target: el }) : null, about = el && el.closest && el.closest('[data-about]'), id = about ? about.dataset.about : null; if (key === UI.hover && (id === UI.look || (!id && UI.lookT > G.clock))) return; UI.hover = key; if (id || !(UI.lookT > G.clock)) UI.look = id; UI.tell();
  });
  addEventListener('pointerup', e => {
    const d = UI.drag; if (!d || d.id !== e.pointerId) return; const to = d.on ? target(e) : null; UI.endDrag(); if (d.on) { UI.quiet = performance.now(); if (d.t && to !== 'none' && to !== d.key) UI.drop(d.t, to); UI.dirty = true; return; }
    if (e.shiftKey && d.t) UI.act('across', d.key); else { UI.look = null; UI.pick = d.t && UI.pick !== d.key ? d.key : null; UI.dirty = true; }
  });
  addEventListener('pointercancel', () => UI.endDrag());
}
