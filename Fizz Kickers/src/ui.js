/* The menu (keyboard, gamepad, mouse and touch), test hooks and start-up. A computer-only match plays behind it. */
'use strict';
const MODES = [
  { id: 'solo', name: 'Solo', about: 'You against the computer' }, { id: 'duel', name: 'Duel', about: 'Two players, one screen' },
  { id: 'coop', name: 'Co-op', about: 'Two players against the computer' }, { id: 'practice', name: 'Practice', about: 'No clock, endless fizz' },
];
const S = Object.assign({ mode: 0, size: 1, level: 1, arena: 0, minutes: 2, car1: 0, car2: 3 }, store.get('settings', {}));
const matchOpts = () => ({ mode: MODES[S.mode].id, size: S.size, level: S.level, arena: S.arena, minutes: S.minutes, cars: [S.car1, S.car2] });
const wrapN = (v, n) => (v + n) % n;
const row = (id, label, n, text, first = 0) => ({ id, label, text, change: k => { S[id] = wrapN(S[id] - first + k, n) + first; } });
function menuRows() {
  const m = MODES[S.mode].id, rows = [row('mode', 'Mode', 4, () => MODES[S.mode].name)];
  if (m === 'solo' || m === 'duel') rows.push(row('size', 'Teams', 2, () => S.size + ' vs ' + S.size, 1));
  if (m === 'solo' || m === 'coop' || (m === 'duel' && S.size === 2)) rows.push(row('level', 'Computer', 3, () => LEVELS[S.level].name));
  rows.push(row('arena', 'Arena', ARENAS.length, () => ARENAS[S.arena].name));
  if (m !== 'practice') rows.push(row('minutes', 'Length', 3, () => S.minutes + ' min', 1));
  rows.push({ id: 'play', label: 'PLAY' });
  return rows;
}
const two = () => ['duel', 'coop'].includes(MODES[S.mode].id);
const rowRect = (i, r) => r.id === 'play' ? { x: 110, y: 330 + i * 78, w: 620, h: 96 } : { x: 110, y: 322 + i * 78, w: 620, h: 66 };
const carRect = i => two() ? { x: 850 + i * 325, y: 330, w: 305, h: 400 } : { x: 910, y: 330, w: 460, h: 400 };

const menu = {
  pausable: false, sel: 0, t: 0,
  enter() { g.input.setZones([]); this.sel = menuRows().length - 1; this.demo(); },
  demo() { setupMatch({ mode: 'demo', size: 2, level: 2, arena: S.arena, minutes: 9, cars: [] }); },
  start() { store.set('settings', S); sound.play('select'); g.scenes.go('match', matchOpts(), { fade: 0.3 }); },
  change(r, k) { r.change(k); store.set('settings', S); sound.play('tick'); if (r.id === 'arena') this.demo(); const n = menuRows().findIndex(q => q.id === r.id); if (n >= 0) this.sel = n; },
  changeCar(i, k) { const key = 'car' + (i + 1); S[key] = wrapN(S[key] + k, KINDS.length); store.set('settings', S); sound.play('pop'); },
  update(dt) {
    this.t += dt; const mute = sound.muted; sound.muted = true; updateMatch(dt); sound.muted = mute;      // the game behind the menu is silent
    const rows = menuRows(), n = g.input.nav, items = rows.length + (two() ? 2 : 1);
    this.sel = Math.min(this.sel, items - 1);
    if (n.up || n.down) { this.sel = wrapN(this.sel + (n.down ? 1 : -1), items); sound.play('tick'); }
    const r = rows[this.sel], k = n.right ? 1 : n.left ? -1 : 0;
    if (!r && (k || n.confirm)) this.changeCar(this.sel - rows.length, k || 1);
    else if (r && r.change && (k || n.confirm)) this.change(r, k || 1);
    else if (r && r.id === 'play' && n.confirm) return this.start();
    for (const t of g.input.taps) {
      rows.some((q, i) => { const b = rowRect(i, q); if (!P2.contains(b, t.x, t.y)) return false; this.sel = i; if (q.id === 'play') this.start(); else this.change(q, t.x < b.x + b.w * 0.55 ? -1 : 1); return true; });
      for (let i = 0; i < (two() ? 2 : 1); i++) { const b = carRect(i); if (P2.contains(b, t.x, t.y)) { this.sel = rows.length + i; this.changeCar(i, t.x < b.x + b.w * 0.4 ? -1 : 1); } }
      if (P2.contains({ x: 1370, y: 60, w: 170, h: 56 }, t.x, t.y)) sound.toggle();
    }
    if (g.input.pressed('KeyM')) sound.toggle();
  },
  render(ctx) {
    drawField(ctx);
    const v = g.view; d.rect(v.x, v.y, v.w, v.h, flat(INK, 0.72));
    d.with({ x: 110, y: 160, rot: -0.035 }, () => { d.text('FIZZ', 0, 0, { size: 150, align: 'left', color: '#8ff0ff', strokeWidth: 24, shadow: '#2f7fa8' }); d.text('KICKERS', 390, 14, { size: 150, align: 'left', color: '#ffb347', strokeWidth: 24, shadow: '#b3480f' }); });
    d.text(MODES[S.mode].about + '. ' + ARENAS[S.arena].blurb + '.', 114, 282, { size: 27, align: 'left', color: '#fff3d6', stroke: false, weight: 700 });
    const rows = menuRows(), bob = Math.sin(this.t * 5) * 3;
    rows.forEach((r, i) => {
      const b = rowRect(i, r), on = this.sel === i, cy = b.y + b.h / 2 + 2;
      if (r.id === 'play') { d.rrect(b.x, b.y, b.w, b.h, 26, { fill: on ? '#ffb347' : '#e58a2c', stroke: on ? '#ffffff' : INK, lw: 6 }); d.text('PLAY', b.x + b.w / 2, cy, { size: 54, color: INK, stroke: false }); return; }
      d.rrect(b.x, b.y, b.w, b.h, 18, { fill: on ? '#fff3d6' : '#4b3170', stroke: INK, lw: 5 });
      const ink = on ? INK : '#fff3d6';
      d.text(r.label, b.x + 26, cy, { size: 28, align: 'left', color: ink, stroke: false, alpha: 0.75 });
      d.text(r.text(), b.x + 415, cy, { size: 32, color: ink, stroke: false, maxWidth: 320 });
      for (const s of [-1, 1]) { const x = b.x + 415 + s * (178 + (on ? bob : 0)); d.poly([[x + s * 10, cy - 2], [x - s * 8, cy - 14], [x - s * 8, cy + 10]], flat(ink)); }
    });
    for (let i = 0; i < (two() ? 2 : 1); i++) {
      const b = carRect(i), on = this.sel === rows.length + i, k = KINDS[S['car' + (i + 1)]], team = i && MODES[S.mode].id === 'duel' ? 1 : 0, cx = b.x + b.w / 2;
      d.rrect(b.x, b.y, b.w, b.h, 26, { fill: Col.mix(TEAMS[team].dark, INK, 0.35), stroke: on ? '#ffffff' : INK, lw: 6 });
      if (two()) d.text('PLAYER ' + (i + 1), cx, b.y + 30, { size: 22, color: TEAMS[team].light, stroke: false });
      drawVehicle(k, team, cx, b.y + 158 + bob, { wheel: this.t * 4 }, 2.3);
      for (const s of [-1, 1]) { const x = cx + s * (b.w / 2 - 28); d.poly([[x + s * 11, b.y + 145], [x - s * 9, b.y + 131], [x - s * 9, b.y + 159]], flat('#fff3d6')); }
      d.text(k.name, cx, b.y + 238, { size: 40, color: '#ffffff', strokeWidth: 7 }); d.text(k.what + ': ' + k.note.toLowerCase(), cx, b.y + 274, { size: 20, color: '#fff3d6', stroke: false, weight: 700, maxWidth: b.w - 20 });
      ['Speed', 'Fizz', 'Weight'].forEach((s, j) => { const y = b.y + 306 + j * 29, x = cx - 105; d.text(s, x, y, { size: 20, align: 'left', color: '#fff3d6', stroke: false }); for (let q = 0; q < 5; q++) d.rrect(x + 82 + q * 26, y - 7, 21, 14, 4, flat(q < k.bars[j] ? TEAMS[team].color : '#ffffff', q < k.bars[j] ? 1 : 0.15)); });
    }
    d.rrect(1370, 60, 170, 56, 18, '#4b3170'); d.text(sound.muted ? 'Sound off' : 'Sound on', 1455, 89, { size: 24, color: '#fff3d6', stroke: false });
    const help = two() ? 'P1: WASD + F jump, G fizz, H burst    P2: arrows + comma jump, period fizz, / burst    Gamepads work too'
      : g.input.touchSeen ? 'Hold FIZZ to fly where you point. JUMP again in the air to flip.' : 'WASD or arrows, Space jump, K / X fizz (fly), L / C burst    Gamepads work too';
    d.text(help, 800, 868, { size: 23, color: '#fff3d6', stroke: false, weight: 700, maxWidth: 1480 });
  },
};

g.scenes.add({ menu, match });
window.FK = { g, M, S, menu, play: o => g.scenes.go('match', Object.assign({ mode: 'solo', size: 1, level: 1, arena: 0, minutes: 2, cars: [0, 3] }, o)), sim: { setupMatch, updateMatch } };   // tests and recordings
g.scenes.go('menu');
