/* Telling the computers on your side what to do in a battle on the ground. Hold the key and a ring opens round the cross: push the mouse towards one of the
   words, or press its number, and let go. What can be said depends on the battle: the zones by their letters, or what the mission is about (Front.command
   and Mission.plan do what was said). The ring is made of page elements, so that a finger can press them. */
'use strict';
const Orders = {
  el: null, open: false, held: false, sel: -1, x: 0, y: 0, L: [],
  // what can be said just now: { k: the order, t: the word, d: what it means }
  list(G) {
    const B = G.battle, me = G.me, M = B.mis, L = []; B.zones.forEach((z, i) => { if (M && M.base) { if (M.forts[i] && M.forts[i].alive) L.push({ k: 'z' + i, t: M.forts[i].spec.n, d: 'Destroy it' }); } else if (M) L.push({ k: 'z0', t: 'The trucks', d: 'Stop them' }); else L.push({ k: 'z' + i, t: z.k, big: true, d: z.own === me.team ? 'Hold it' : 'Take it' }); });
    L.push({ k: 'follow', t: 'With me', d: me.K.ground ? 'Tanks behind you' : 'Look after me' }); if (!M) L.push({ k: 'hold', t: 'Defend', d: 'Keep what we have' }); L.push({ k: 'free', t: 'Your call', d: 'They decide' }); return L;
  },
  // what the order that stands says, for the display
  words: (G, O) => O.k === 'follow' ? O.by === G.self ? 'Everybody with you' : `Everybody with ${O.by.name}` : O.k === 'hold' ? 'Defending' : G.battle.mis ? `Going for ${B_(G, O.z)}` : `Everybody to ${B_(G, O.z)}`,
  can: G => !!(G.battle && G.battle.orders && G.me && G.me.alive && !G.spectating && !G.battle.over),
  show(G) {
    const e = this.el || (this.el = document.getElementById('orders')); this.L = this.list(G); this.open = true; this.sel = -1; this.x = this.y = 0; const n = this.L.length, now = G.battle.orders[G.me.team];
    e.innerHTML = '<p></p>' + this.L.map((o, i) => { const a = i / n * TAU - Math.PI / 2; return `<button data-i="${i}" class="${o.big ? 'let ' : ''}${now && now.k === o.k ? 'now' : ''}" style="--x:${Math.cos(a).toFixed(3)};--y:${Math.sin(a).toFixed(3)}"><b>${o.t}</b><small>${o.d}</small>${Input.touch ? '' : `<kbd>${i + 1}</kbd>`}</button>`; }).join(''); e.className = 'on'; this.say(); if (!e.onclick) e.onclick = ev => { const b = ev.target.closest('[data-i]'); if (b) { this.sel = +b.dataset.i; this.done(Game); } else this.close(); };
  },
  say() { const o = this.L[this.sel]; this.el.firstChild.textContent = o ? '' : Input.touch ? 'Tell your side' : 'Tell your side: push the mouse, or press a number'; [...this.el.querySelectorAll('button')].forEach((b, i) => b.classList.toggle('on', i === this.sel)); },
  close() { if (!this.open) return; this.open = false; this.el.className = ''; },
  done(G) { const o = this.L[this.sel]; this.close(); if (o && this.can(G)) { G.battle.command(o.k); Sound.ui('click'); } },
  // every frame, before anything else hears what the hands did: while the ring is open the mouse and the number keys belong to it
  step(G, I) {
    const hold = !!I.orders; if (!this.can(G)) { this.close(); this.held = hold; return; } if (I.taps.has('orders')) { I.taps.delete('orders'); if (this.open) this.close(); else this.show(G); this.stay = true; }      // (a button on a phone: open until something is pressed)
    if (hold && !this.held) { this.show(G); this.stay = false; } this.held = hold; if (!this.open) return; const fire = I.gun; I.gun = false; if (!hold && !this.stay) { this.done(G); return; }
    const k = 2 * Math.tan(camera.fov * DEG / 2) / innerHeight * 1.15; this.x += I.ax / k * 0.012; this.y -= I.ay / k * 0.012 * (settings.invertY ? -1 : 1); const px = I.lx || 0, py = -(I.ly || 0); if (Math.hypot(px, py) > 0.45) { this.x = px; this.y = py; } const l = Math.hypot(this.x, this.y); if (l > 1) { this.x /= l; this.y /= l; } I.ax = I.ay = I.lx = I.ly = 0; I.wheel = 0; const n = this.L.length, was = this.sel;
    if (l > 0.28) { const a = Math.atan2(this.y, this.x) + Math.PI / 2; this.sel = ((Math.round(a / TAU * n) % n) + n) % n; } for (const t of [...I.taps]) if (/^order\d$/.test(t)) { I.taps.delete(t); const i = +t[5] - 1; if (i < n) { this.sel = i; this.say(); this.done(G); return; } } if (this.sel !== was) { this.say(); Sound.ui('tick'); } if (fire && this.sel >= 0) this.done(G);
  }
};
