'use strict';
/* ---------------- menus, the match flow, the tournament ---------------- */
const SETTINGS = Object.assign({ opp: 0, target: 5 }, (() => { try { return JSON.parse(localStorage.getItem('faceoff:settings')) || {}; } catch (e) { return {}; } })());
const saveSettings = () => { try { localStorage.setItem('faceoff:settings', JSON.stringify(SETTINGS)); } catch (e) { /* private mode */ } };
const OPP_NAMES = ['A FRIEND', 'CPU · EASY', 'CPU · NORMAL', 'CPU · HARD'];
// the tournament: random mini-games until someone has `target` wins (mode 'single' = one chosen game, replayable)
const TOUR = { mode: 'tour', target: 5, wins: [0, 0], order: [], last: null, played: 0 };
function seatPlayers() { SEATS[0] = null; SEATS[1] = SETTINGS.opp > 0 ? SETTINGS.opp - 1 : null; }
function nextGameId() {
  if (!TOUR.order.length) { TOUR.order = Game2D.rng(Date.now() % 1e9).shuffle(GAMES.map(gm => gm.id)); if (TOUR.order[0] === TOUR.last && TOUR.order.length > 1) TOUR.order.push(TOUR.order.shift()); }
  return (TOUR.last = TOUR.order.shift());
}
function startTournament() { seatPlayers(); Object.assign(TOUR, { mode: 'tour', target: SETTINGS.target, wins: [0, 0], order: [], played: 0 }); g.scenes.go('match', { id: nextGameId() }, { fade: 0.25 }); }
function startSingle(id) { seatPlayers(); Object.assign(TOUR, { mode: 'single', wins: [0, 0], last: id }); g.scenes.go('match', { id }, { fade: 0.25 }); }
function toMenu() { g.resume && g.paused && g.resume(); g.scenes.go('title', null, { fade: 0.25 }); }

/* ---------------- a tiny canvas UI: buttons you can tap, click or reach with the keyboard / gamepad ---------------- */
const UI = { focus: 0, list: [] };
const inside = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
function uiUpdate(list, grid) {
  const inp = g.input, nav = inp.nav, n = list.length;
  UI.list = list;
  if (!n) return;
  UI.focus = clamp(UI.focus, 0, n - 1);
  const moved = inp.mouse.x !== UI.mx || inp.mouse.y !== UI.my;
  UI.mx = inp.mouse.x; UI.my = inp.mouse.y;
  if (inp.mouse.over && moved && inp.lastType === 'mouse') for (let k = 0; k < n; k++) if (inside(list[k], inp.mouse.x, inp.mouse.y)) UI.focus = k;
  const cols = grid || 1, it = list[UI.focus];
  if (nav.up) UI.focus = (UI.focus - cols + n) % n;
  if (nav.down) UI.focus = (UI.focus + cols) % n;
  if (nav.left) { if (it.left) it.left(); else if (cols > 1) UI.focus = (UI.focus - 1 + n) % n; }
  if (nav.right) { if (it.right) it.right(); else if (cols > 1) UI.focus = (UI.focus + 1) % n; }
  if (nav.confirm) { sound.play('select'); list[UI.focus].click(); return; }
  for (const t of inp.taps) for (let k = 0; k < n; k++) if (inside(list[k], t.x, t.y)) {
    const b = list[k]; UI.focus = k;
    if (b.left && t.x < b.x + 70) { b.left(); return; }              // the ◀ ▶ ends of a button change its setting
    if (b.right && t.x > b.x + b.w - 70) { b.right(); return; }
    sound.play('select'); b.click(); return;
  }
}
function uiButton(b, focused) {
  const grow = focused ? 1.04 : 1, w = b.w * grow, h = b.h * grow, x = b.x - (w - b.w) / 2, y = b.y - (h - b.h) / 2;
  d.rrect(x + 4, y + 7, w, h, 20, { fill: 'rgba(0,0,0,0.35)', stroke: null });
  d.rrect(x, y, w, h, 20, { fill: b.color || '#ffd23f', stroke: focused ? '#ffffff' : '#1d1630', lw: focused ? 5 : 4 });
  d.rrect(x + 8, y + 6, w - 16, h * 0.32, 12, { fill: 'rgba(255,255,255,0.22)', stroke: null });
  const tc = b.ink || '#1d1630';
  if (b.sub) { d.text(b.label, x + w / 2, y + h * 0.4, { size: b.size || 28, color: tc, stroke: false, maxWidth: w - 30 }); d.text(b.sub, x + w / 2, y + h * 0.74, { size: 15, color: tc, stroke: false, alpha: 0.75, maxWidth: w - 30 }); }
  else d.text(b.label, x + w / 2, y + h / 2 + 1, { size: b.size || 28, color: tc, stroke: false, maxWidth: w - 30 });
  if (b.left && (focused || touchy())) { d.text('◀', x + 24, y + h / 2, { size: 20, color: tc, stroke: false }); d.text('▶', x + w - 24, y + h / 2, { size: 20, color: tc, stroke: false }); }
}

/* ---------------- title ---------------- */
let CUR = 'title';
const confettiBg = () => {
  const v = g.view, t = g.time;
  for (let k = 0; k < 40; k++) {
    const x = v.x + ((k * 211) % 1000) / 1000 * v.w, y = v.y + (((k * 97) % 1000) / 1000 * v.h + t * (20 + (k % 5) * 8)) % (v.h + 40) - 20;
    d.rect(x, y, 10, 5, { fill: ['#ffd23f', '#3d8bff', '#ff4d5e', '#3ddc97', '#a66bff'][k % 5], stroke: null, alpha: 0.35 });
  }
};
function logo(x, y, s) {
  const t = g.time, bob = Math.sin(t * 3) * 4 * s;
  blob(x - 74 * s, y + 118 * s + bob, 56 * s, 0, { look: -0.1, happy: true });
  blob(x + 74 * s, y + 118 * s - bob, 56 * s, 1, { look: Math.PI + 0.1, happy: true });
  d.star(x, y + 112 * s, 22 * s, { fill: '#ffffff', lw: 3 }, 6, 0.45, t);
  d.text('FACE-OFF', x, y - 40 * s, { size: 74 * s, color: '#ffd23f', shadow: '#c2410c', shadowY: 6 * s, strokeWidth: 10 * s });
  d.text('FIESTA', x, y + 30 * s, { size: 62 * s, color: '#ff7ad9', shadow: '#6b1f5a', shadowY: 5 * s, strokeWidth: 9 * s });
}
const title = {
  pausable: false,
  enter() { CUR = 'title'; setZones(null); UI.focus = 0; },
  items() {
    const v = g.view, land = LAYOUT.land, bw = land ? 420 : 430, bh = 88;
    const x = land ? v.x + v.w * 0.73 - bw / 2 : v.x + v.w / 2 - bw / 2, y0 = land ? v.y + v.h * 0.18 : v.y + v.h * 0.47, gap = land ? 104 : 110;
    return [
      { x, y: y0, w: bw, h: bh, label: 'TOURNAMENT', sub: 'random games · first to ' + SETTINGS.target + ' wins', color: '#ffd23f', click: startTournament,
        left: () => { SETTINGS.target = SETTINGS.target === 3 ? 7 : SETTINGS.target - 2; saveSettings(); sound.play('tick'); }, right: () => { SETTINGS.target = SETTINGS.target === 7 ? 3 : SETTINGS.target + 2; saveSettings(); sound.play('tick'); } },
      { x, y: y0 + gap, w: bw, h: bh, label: 'PICK A GAME', sub: GAMES.length + ' mini-games', color: '#3ddc97', click: () => g.scenes.go('pick', null, { fade: 0.2 }) },
      { x, y: y0 + gap * 2, w: bw, h: bh, label: 'VS ' + OPP_NAMES[SETTINGS.opp], sub: 'tap to change opponent', color: SETTINGS.opp ? '#a66bff' : '#4cc9f0',
        click: () => { SETTINGS.opp = (SETTINGS.opp + 1) % 4; saveSettings(); }, left: () => { SETTINGS.opp = (SETTINGS.opp + 3) % 4; saveSettings(); sound.play('tick'); }, right: () => { SETTINGS.opp = (SETTINGS.opp + 1) % 4; saveSettings(); sound.play('tick'); } },
      { x: x + bw - 150, y: y0 + gap * 3 - (land ? 4 : 0), w: 150, h: 54, label: sound.muted ? 'SOUND: OFF' : 'SOUND: ON', size: 17, color: '#2c2447', ink: '#ffffff', click: () => { sound.toggle(); } },
    ];
  },
  update() { uiUpdate(this.items()); },
  render() {
    const v = g.view, land = LAYOUT.land;
    fillView(d.radial(v.x + v.w / 2, v.y + v.h * 0.3, Math.max(v.w, v.h), '#3b2a6b', '#1a1430'));
    confettiBg();
    logo(land ? v.x + v.w * 0.29 : v.x + v.w / 2, land ? v.y + v.h * 0.36 : v.y + v.h * 0.17, land ? 1.05 : 1.15);
    const items = this.items();
    items.forEach((b, k) => uiButton(b, k === UI.focus));
    const tip = touchy() ? 'Two players, one phone: lay it flat between you. Each of you plays on your own half.'
      : 'BLUE: W A S D + SPACE\nRED: ARROW KEYS + ENTER\nGamepads work too';
    d.text(tip, land ? v.x + v.w * 0.29 : v.x + v.w / 2, land ? v.y + v.h * 0.84 : v.y + v.h * 0.93, { size: 15, color: '#c9c2e6', stroke: false, wrap: land ? 380 : 470, maxWidth: land ? 400 : 490 });
  },
};

/* ---------------- pick a game ---------------- */
const pick = {
  pausable: false,
  enter() { CUR = 'pick'; setZones(null); UI.focus = Math.max(0, GAMES.findIndex(gm => gm.id === TOUR.last)); },
  layout() {
    const v = g.view, land = LAYOUT.land, cols = land ? (GAMES.length > 12 ? 6 : 4) : 3, rows = Math.ceil(GAMES.length / cols);
    const top = v.y + (land ? 74 : 120), gap = 12, cw = Math.min(land ? 205 : 160, (v.w - 30 - gap * (cols - 1)) / cols), ch = Math.min(land ? 128 : 170, (v.h - (top - v.y) - 30 - gap * (rows - 1)) / rows);
    const x0 = v.x + (v.w - cols * cw - (cols - 1) * gap) / 2;
    const cards = GAMES.map((gm, k) => ({ x: x0 + (k % cols) * (cw + gap), y: top + ((k / cols) | 0) * (ch + gap), w: cw, h: ch, gm, click: () => startSingle(gm.id) }));
    return { cols, cards, back: { x: v.x + 16, y: v.y + 16, w: 110, h: 46, label: '◀ BACK', size: 18, color: '#2c2447', ink: '#ffffff', click: () => g.scenes.go('title', null, { fade: 0.2 }) } };
  },
  update() {
    const L = this.layout();
    if (g.input.nav.back) { g.scenes.go('title', null, { fade: 0.2 }); return; }
    for (const t of g.input.taps) if (inside(L.back, t.x, t.y)) { sound.play('back'); L.back.click(); return; }
    uiUpdate(L.cards, L.cols);
  },
  render() {
    const v = g.view, L = this.layout();
    fillView('#1a1430'); confettiBg();
    d.text('PICK A GAME', v.x + v.w / 2, v.y + (LAYOUT.land ? 40 : 76), { size: LAYOUT.land ? 34 : 40, color: '#ffd23f' });
    d.text('vs ' + OPP_NAMES[SETTINGS.opp].toLowerCase(), v.x + v.w - 20, v.y + 38, { size: 15, color: '#c9c2e6', align: 'right', stroke: false });
    uiButton(L.back, false);
    L.cards.forEach((c, k) => {
      const f = k === UI.focus, gm = c.gm;
      d.rrect(c.x + 3, c.y + 6, c.w, c.h, 18, { fill: 'rgba(0,0,0,0.35)', stroke: null });
      d.rrect(c.x, c.y, c.w, c.h, 18, { fill: '#2c2447', stroke: f ? '#ffffff' : gm.color, lw: f ? 5 : 3 });
      d.rrect(c.x + 6, c.y + 6, c.w - 12, c.h * 0.6, 13, { fill: Game2D.color.alpha(gm.color, 0.22), stroke: null });
      gm.icon(c.x + c.w / 2, c.y + c.h * 0.36, Math.min(c.w, c.h) * 0.24);
      d.text(gm.name.toUpperCase(), c.x + c.w / 2, c.y + c.h * 0.82, { size: 17, color: '#ffffff', maxWidth: c.w - 14 });
    });
  },
};

/* ---------------- one mini-game: intro -> play -> result ---------------- */
const MATCH = {
  enter(data) {
    CUR = 'match';
    this.def = GAME[data.id];
    this.M = newMatch(this.def, (g.rand() * 1e9) | 0);
    this.phase = 'intro'; this.pt = 0; this.ready = [SEATS[0] !== null, SEATS[1] !== null];
    this.def.start(this.M);
    setZones(TOUCH.tap(''));
    if (data.skipIntro) this.play();
  },
  play() {
    const M = this.M, def = this.def;
    this.phase = 'play'; this.pt = 0;
    setZones(def.input.touch || TOUCH.tap());
    if (def.count === false) M.live = true; else M.countIn();
    sound.play('go');
  },
  finish(i) {
    this.phase = 'result'; this.pt = 0;
    if (i >= 0) TOUR.wins[i]++;
    TOUR.played++;
    setZones(TOUCH.none());
    sound.play('win');
    g.fx.emit('confetti', AW / 2, MID, { count: 90, colors: [P[i].color, P[i].light, '#ffd23f', '#ffffff'], speed: [300, 700], spread: TAU });
  },
  champion() { return TOUR.mode === 'tour' ? [0, 1].find(i => TOUR.wins[i] >= TOUR.target) : undefined; },
  items() {
    const v = g.view, bw = 260, bh = 70, cy = LAYOUT.land ? v.y + v.h - bh - 24 - g.safe.bottom : v.y + v.h / 2 - bh / 2;
    if (TOUR.mode === 'tour') {
      const champ = this.champion();
      return [{ x: v.x + v.w / 2 - bw / 2, y: cy, w: bw, h: bh, label: champ !== undefined ? 'SEE CHAMPION ▶' : 'NEXT GAME ▶', size: 24, color: '#ffd23f',
        click: () => { if (champ !== undefined) g.scenes.go('final', null, { fade: 0.3 }); else g.scenes.go('match', { id: nextGameId() }, { fade: 0.25 }); } }];
    }
    const w2 = 200;
    return [
      { x: v.x + v.w / 2 - w2 - 10, y: cy, w: w2, h: bh, label: 'AGAIN', size: 24, color: '#ffd23f', click: () => g.scenes.go('match', { id: this.def.id }, { fade: 0.2 }) },
      { x: v.x + v.w / 2 + 10, y: cy, w: w2, h: bh, label: 'OTHER GAMES', size: 20, color: '#3ddc97', click: () => g.scenes.go('pick', null, { fade: 0.2 }) },
    ];
  },
  update(dt) {
    const M = this.M, def = this.def;
    this.pt += dt;
    if (M.msg) { M.msg.t += dt; if (M.msg.t > M.msg.dur) M.msg = null; }
    if (this.phase === 'intro') {
      for (let i = 0; i < 2; i++) if (!this.ready[i] && this.pt > 0.35) { const I = readHuman(i, {}); if (I.ap || I.any) { this.ready[i] = true; sound.play('select'); } }
      if (this.ready[0] && this.ready[1] && this.pt > (SEATS[0] !== null && SEATS[1] !== null ? 1.2 : 0.5)) this.play();
      return;
    }
    if (this.phase === 'play') {
      gatherInput(M, dt);
      if (M.live) M.t += dt;
      def.update(M, dt);
      return;
    }
    // result
    if (SEATS[0] !== null && SEATS[1] !== null) { if (this.pt > 3) this.items()[0].click(); return; }   // computer vs computer: carry on
    if (this.pt > 0.9) uiUpdate(this.items());
  },
  render(ctx) {
    const M = this.M, def = this.def, v = g.view;
    fillView(def.bg);
    arena(ctx, () => { def.render(M); g.fx.draw(ctx); });
    if (this.phase === 'intro') { d.rect(v.x, v.y, v.w, v.h, { fill: 'rgba(16,10,32,0.62)', stroke: null }); }
    for (let i = 0; i < 2; i++) pframe(i, (w, h) => this.hud(i, w, h));
    if (this.phase === 'result' && this.pt > 0.9 && !(SEATS[0] !== null && SEATS[1] !== null)) this.items().forEach((b, k) => uiButton(b, k === UI.focus));
  },
  hud(i, w, h) {
    const M = this.M, def = this.def, cpu = SEATS[i] !== null;
    if (this.phase === 'intro') {
      const pulse = 1 + Math.sin(this.pt * 6) * 0.04;
      def.icon(w / 2, h * 0.2, Math.min(w, h) * 0.09);
      d.text(def.name.toUpperCase(), w / 2, h * 0.38, { size: Math.min(54, w * 0.11), color: def.color, strokeWidth: 8 });
      d.text(def.how, w / 2, h * 0.54, { size: 19, color: '#ffffff', stroke: false, wrap: w * 0.84, maxWidth: w * 0.9 });
      const hint = cpu ? 'Computer · ' + LEVELS[SEATS[i]].toLowerCase() : touchy() ? def.hint.touch : def.hint.keys(i);
      d.text(hint, w / 2, h * 0.7, { size: 16, color: '#c9c2e6', stroke: false, maxWidth: w * 0.9 });
      if (this.ready[i]) d.text(cpu ? 'READY' : 'READY!', w / 2, h * 0.84, { size: 30, color: '#3ddc97' });
      else d.text(touchy() ? 'TAP WHEN READY' : 'PRESS ' + KEYS[i].a + ' WHEN READY', w / 2, h * 0.84, { size: 26 * pulse, color: P[i].light });
      if (TOUR.mode === 'tour') d.text('GAME ' + (TOUR.played + 1) + ' · ' + P[0].name + ' ' + TOUR.wins[0] + ' – ' + TOUR.wins[1] + ' ' + P[1].name, w / 2, h * 0.06 + 14, { size: 15, color: '#ffd23f', stroke: false });
      return;
    }
    // who's who, in the corners
    if (!(SEATS[0] !== null && SEATS[1] !== null)) d.text(P[i].name + (cpu ? ' · CPU' : ''), 16, h - 26, { size: 16, color: P[i].light, align: 'left', strokeWidth: 4 });
    if (TOUR.mode === 'tour') d.text('★ ' + TOUR.wins[i] + '/' + TOUR.target, w - 16, h - 26, { size: 16, color: '#ffd23f', align: 'right', strokeWidth: 4 });
    if (this.phase === 'play') {
      if (def.hud) def.hud(M, i, w, h);
      if (M.msg) {
        const k = M.msg.t, a = k < 0.15 ? k / 0.15 : Math.min(1, (M.msg.dur - k) / 0.3), sc = 0.7 + 0.3 * Math.min(1, k / 0.15);
        d.text(M.msg.text, w / 2, h * 0.42, { size: Math.min(48, w * 0.1) * sc, color: M.msg.col, alpha: a, maxWidth: w * 0.92, strokeWidth: 7 });
        if (M.msg.sub) d.text(M.msg.sub, w / 2, h * 0.42 + 40, { size: 18, color: '#ffffff', alpha: a, stroke: false, maxWidth: w * 0.9 });
      }
      return;
    }
    // result
    const won = M.winner === i, k = Math.min(1, this.pt / 0.35);
    d.text(won ? (cpu ? 'CPU WINS!' : 'YOU WIN!') : (cpu ? 'CPU LOSES' : 'SO CLOSE!'), w / 2, h * 0.28, { size: (won ? 58 : 40) * (0.6 + 0.4 * k), color: won ? '#ffd23f' : '#ffffff', strokeWidth: 8 });
    if (TOUR.mode === 'tour') {
      for (let p = 0; p < 2; p++) {
        const y = h * (0.5 + p * 0.12), n = TOUR.target, sz = Math.min(16, w * 0.6 / n / 2.4);
        d.text(P[p].name, w * 0.2, y, { size: 16, color: P[p].light, align: 'right', strokeWidth: 4 });
        for (let s = 0; s < n; s++) d.star(w * 0.26 + s * sz * 2.6, y, sz, s < TOUR.wins[p] ? { fill: '#ffd23f', lw: 2.5 } : { fill: 'rgba(255,255,255,0.1)', stroke: 'rgba(255,255,255,0.4)', lw: 2 }, 5, 0.48);
      }
    }
  },
};

/* ---------------- the champion ---------------- */
const final = {
  pausable: false,
  enter() {
    CUR = 'final'; setZones(TOUCH.none()); UI.focus = 0;
    this.w = TOUR.wins[0] >= TOUR.wins[1] ? 0 : 1; this.t = 0;
    sound.notes(['C5', 'E5', 'G5', ['C6', 0.5]], { step: 0.13, type: 'square' });
    g.fx.every(0.5, () => { const v = g.view; g.fx.emit('confetti', v.x + Math.random() * v.w, v.y - 10, { count: 30, colors: [P[this.w].color, '#ffd23f', '#ffffff'] }); }, 8);
  },
  items() {
    const v = g.view, bw = 230, bh = 70, cy = LAYOUT.land ? v.y + v.h - bh - 24 - g.safe.bottom : v.y + v.h / 2 - bh / 2;
    return [
      { x: v.x + v.w / 2 - bw - 10, y: cy, w: bw, h: bh, label: 'PLAY AGAIN', size: 24, color: '#ffd23f', click: startTournament },
      { x: v.x + v.w / 2 + 10, y: cy, w: bw, h: bh, label: 'MENU', size: 24, color: '#3ddc97', click: () => g.scenes.go('title', null, { fade: 0.25 }) },
    ];
  },
  update(dt) { this.t += dt; if (this.t > 1) uiUpdate(this.items()); },
  render(ctx) {
    const v = g.view, w = this.w;
    fillView(d.radial(v.x + v.w / 2, v.y + v.h / 2, Math.max(v.w, v.h) * 0.7, Game2D.color.shade(P[w].color, -0.2), '#140f26'));
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + g.time * 0.3; d.poly([[v.x + v.w / 2, v.y + v.h / 2], [v.x + v.w / 2 + Math.cos(a) * 900, v.y + v.h / 2 + Math.sin(a) * 900], [v.x + v.w / 2 + Math.cos(a + 0.18) * 900, v.y + v.h / 2 + Math.sin(a + 0.18) * 900]], { fill: 'rgba(255,255,255,0.05)', stroke: null }); }
    g.fx.draw(ctx);
    const scene = (pw, ph, big) => {
      const bob = Math.sin(g.time * 4) * 6, r = big ? 74 : 56, by = ph * 0.56 + bob, k = r / 70;
      blob(pw / 2, by, r, w, { look: Math.PI / 2, happy: true });
      d.poly([[-40, -62], [-50, -112], [-18, -86], [0, -122], [18, -86], [50, -112], [40, -62]].map(([x, y]) => [pw / 2 + x * k, by + 8 + y * k]), { fill: '#ffd23f', lw: 4 });
      d.text(P[w].name + ' IS THE', pw / 2, ph * 0.13, { size: 26, color: '#ffffff' });
      d.text('CHAMPION!', pw / 2, ph * 0.25, { size: Math.min(64, pw * 0.12), color: '#ffd23f', strokeWidth: 9 });
      d.text(P[0].name + ' ' + TOUR.wins[0] + ' – ' + TOUR.wins[1] + ' ' + P[1].name, pw / 2, ph * (big ? 0.78 : 0.86), { size: 26, color: '#ffffff' });
    };
    if (LAYOUT.land) { ctx.save(); ctx.translate(v.x, v.y); scene(v.w, v.h, true); ctx.restore(); }
    else for (let i = 0; i < 2; i++) pframe(i, (pw, ph) => scene(pw, ph, false));
    if (this.t > 1) this.items().forEach((b, k) => uiButton(b, k === UI.focus));
  },
};

// the home-screen card's cover picture: FF.cover(), then a 640 x 360 screenshot
const cover = {
  pausable: false,
  enter() { CUR = 'cover'; setZones(null); },
  update() {},
  render(ctx) {
    const v = g.view, x0 = v.x, y0 = v.y, W = v.w, H = v.h, mx = x0 + W / 2, top = mx + 70, bot = mx - 70;
    d.rect(x0, y0, W, H, { fill: d.linear(x0, y0, x0 + W, y0 + H, '#5aa2ff', '#1c4fb0'), stroke: null });
    d.poly([[top, y0], [x0 + W, y0], [x0 + W, y0 + H], [bot, y0 + H]], { fill: d.linear(x0 + W, y0, mx, y0 + H, '#ff7b88', '#a11d2d'), stroke: null });
    ctx.save(); ctx.globalAlpha = 0.28;
    const cols = Math.ceil(GAMES.length / 2), gap = 0.84 / Math.max(1, cols - 1), isz = Math.min(30, W * gap * 0.3);
    GAMES.forEach((gm, k) => { const row = k % 2, col = k >> 1; gm.icon(x0 + W * (0.08 + col * gap), y0 + (row ? H * 0.9 : H * 0.11), isz); });
    ctx.restore();
    // a zigzag spark where the two sides meet
    const zz = []; for (let k = 0; k <= 12; k++) { const t = k / 12; zz.push([lerp(top, bot, t) + (k % 2 ? 16 : -16), y0 + H * t]); }
    d.path(zz, { stroke: '#ffffff', lw: 14, join: 'round' }); d.path(zz, { stroke: '#ffd23f', lw: 7, join: 'round' });
    blob(x0 + W * 0.27, y0 + H * 0.47, 118, 0, { look: 0.08, happy: true });
    blob(x0 + W * 0.73, y0 + H * 0.47, 118, 1, { look: Math.PI - 0.08, happy: true });
    d.star(mx, y0 + H * 0.45, 74, { fill: '#ffd23f', lw: 6 }, 10, 0.62, 0.15);
    d.text('VS', mx, y0 + H * 0.45 + 2, { size: 52, color: '#ffffff', strokeWidth: 9 });
  },
};

g.scenes.add({ title, pick, match: MATCH, final, cover });

/* ---------------- test and recording hooks ---------------- */
const FF = {
  inspect() {
    const M = MATCH.M;
    return { scene: CUR, land: LAYOUT.land, faceToFace: faceToFace(), seats: SEATS.slice(), tour: { mode: TOUR.mode, wins: TOUR.wins.slice(), target: TOUR.target },
      match: CUR === 'match' && M ? { game: MATCH.def.id, phase: MATCH.phase, live: M.live, t: Math.round(M.t * 100) / 100, sc: M.sc.slice(), winner: M.winner, over: M.over } : null };
  },
  // play one mini-game right away. p1 / p2: null = a person, 0 / 1 / 2 = computer level. Both computers = a demo.
  play(id, o = {}) {
    SEATS[0] = o.p1 === undefined ? null : o.p1; SEATS[1] = o.p2 === undefined ? 1 : o.p2;
    Object.assign(TOUR, { mode: o.tour ? 'tour' : 'single', target: o.target || 5, wins: [0, 0], played: 0, last: id, order: [] });
    g.scenes.go('match', { id, skipIntro: o.skipIntro !== false });
  },
  games: () => GAMES.map(gm => gm.id),
  cover: () => g.scenes.go('cover'),
};
window.FF = FF;
g.scenes.go('title');
