/* The four vehicles: small differences in handling, and their pictures. Drawn nose to the right, wheels at y = 10,
   about 82 x 50 units; `t` is the team, whose colour is on the main body. */
'use strict';
const KINDS = [
  { id: 'toaster', name: 'Crumbs', what: 'Toaster', speed: 590, refill: 24, burn: 33, mass: 1.1, note: 'All-rounder', bars: [3, 3, 4] },
  { id: 'teapot', name: 'Earl', what: 'Teapot', speed: 560, refill: 30, burn: 28, mass: 1, note: 'Biggest fizz tank', bars: [2, 5, 3] },
  { id: 'boot', name: 'Stomp', what: 'Rain boot', speed: 555, refill: 21, burn: 34, mass: 1.4, note: 'Heavy hitter', bars: [2, 2, 5] },
  { id: 'bowl', name: 'Gil', what: 'Fishbowl', speed: 650, refill: 23, burn: 36, mass: 0.88, note: 'Fast and light', bars: [5, 3, 2] },
];

function drawBottle(t) {               // the soda bottle strapped on the back that everything runs on
  d.rrect(-46, -6, 22, 13, 5, '#7be0d2'); d.rrect(-54, -3, 10, 7, 2, '#fff3d6'); d.rect(-40, -6, 8, 13, flat('#ff6f91'));
}
const eyes = (x, y, s = 1) => { for (const k of [0, 11]) { d.ellipse(x + k * s, y, 5 * s, 6.5 * s, { fill: '#fff', stroke: INK, lw: 2.5 }); d.circle(x + k * s + 1.8 * s, y + 0.5, 2.4 * s, flat(INK)); } };
const BODY = {
  toaster(t, c) {
    const pop = c.boosting ? 9 : c.flipT > 0 ? 14 : 3;
    for (const x of [-15, 5]) { d.rrect(x, -33 - pop, 17, 24 + pop, [7, 7, 0, 0], '#e9a95b'); d.rrect(x + 4, -29 - pop, 9, 14, 3, flat('#ffd79a')); }
    d.rrect(-33, -24, 68, 34, [13, 13, 7, 7], t.color); d.rrect(-26, -20, 54, 6, 3, flat('#ffffff', 0.45));
    d.rrect(-34, 2, 70, 9, 4, t.dark); d.rrect(-37, -16, 7, 13, 3, '#fff3d6'); eyes(15, -7);
  },
  teapot(t, c) {
    d.arc(-27, -10, 14, 1.4, 4.9, { stroke: INK, lw: 13 }); d.arc(-27, -10, 14, 1.4, 4.9, { stroke: t.dark, lw: 6 });
    d.poly([[22, -2], [42, -24], [50, -20], [34, 8]], t.color);
    d.ellipse(0, -8, 32, 21, t.color); d.ellipse(-6, -17, 15, 5, flat('#ffffff', 0.4), -0.2);
    d.ellipse(0, -27, 17, 6, t.dark); d.circle(0, -35, 5, '#ffd84d'); eyes(7, -10);
    if (c.boosting) for (let i = 0; i < 3; i++) d.circle(50 + i * 4, -30 - i * 9 - (g.time * 40 % 8), 4 + i, flat('#ffffff', 0.7 - i * 0.18));
  },
  boot(t) {
    d.path([[-30, -40], [2, -40], [4, -20], [30, -17], [41, -5], [40, 8], [-31, 8]], t.color, { closed: true });
    d.rrect(-34, -44, 40, 11, 5, t.light); d.rrect(-34, 4, 77, 9, 4, t.dark); d.rrect(-24, -28, 6, 24, 3, flat('#ffffff', 0.4)); eyes(15, -8);
  },
  bowl(t) {
    d.circle(0, -16, 27, { fill: 'rgba(214,244,255,0.75)', stroke: INK, lw: 5 });
    d.arc(0, -16, 24, 0.12, Math.PI - 0.12, flat('#4fb4e6'));
    const y = -8 + Math.sin(g.time * 5) * 2;
    d.poly([[-10, y], [-20, y - 8], [-20, y + 8]], { fill: '#ffd84d', stroke: INK, lw: 2.5 }); d.ellipse(0, y, 12, 8, { fill: '#ffd84d', stroke: INK, lw: 2.5 }); d.circle(5, y - 2, 2.4, flat(INK));
    d.ellipse(-10, -29, 7, 3.5, flat('#ffffff', 0.85), -0.7); d.ellipse(0, -41, 17, 4.5, t.light);
    d.rrect(-34, 0, 70, 13, 6, t.color); d.rrect(-26, 3, 50, 4, 2, flat('#ffffff', 0.4)); 
  },
};
function drawVehicle(kind, team, x, y, c = {}, scale = 1) {
  const t = TEAMS[team], turn = c.turn === undefined ? 1 : c.turn;
  d.with({ x, y, rot: c.a || 0, scale }, () => {
    d.ctx.scale(Math.abs(turn) < 0.12 ? 0.12 : turn, c.roll === undefined ? 1 : Math.abs(c.roll) < 0.15 ? 0.15 : c.roll);
    drawBottle(t); BODY[kind.id](t, c);
    for (const wx of [-25, 25]) d.with({ x: wx, y: 10, rot: (c.wheel || 0) * Math.sign(turn || 1) }, () => { d.circle(0, 0, 13, '#4b3a63'); d.circle(0, 0, 6, flat('#fff3d6')); d.rect(-1.5, -6, 3, 12, flat('#4b3a63')); });
  });
}
function drawBall(b) {
  const sp = Math.hypot(b.vx, b.vy), dir = Math.atan2(b.vy, b.vx), k = b.squash * 0.28 - clamp(sp / 9000, 0, 0.1);
  d.with({ x: b.x, y: b.y }, () => {
    d.ctx.rotate(dir); d.ctx.scale(1 - k, 1 + k); d.ctx.rotate(-dir + b.rot);
    d.circle(0, 0, b.r, '#ff9a2e');
    const r = Game2D.rng(4); for (let i = 0; i < 15; i++) { const a = r() * 6.3, q = Math.sqrt(r()) * 30; d.circle(Math.cos(a) * q, Math.sin(a) * q, 1.7, flat('#d96c10', 0.6)); }
    d.star(0, -24, 8, flat('#3f8a2c'), 5, 0.4); d.path([[2, -26], [12, -46], [30, -42], [18, -28]], { fill: '#58c26a', stroke: INK, lw: 3.5 }, { closed: true, smooth: true });
    d.ctx.rotate(-b.rot); d.ellipse(-12, -15, 10, 6, flat('#ffffff', 0.5), -0.7);
  });
}
