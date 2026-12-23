'use strict';
/* ---------------- characters, props, markers, HUD ---------------- */
function drawCharacter(p) {
  const P = p.body; if (!P) return;
  const pants = '#2f3557', skin = '#ffdcb5';
  const hgt = Math.max(0, GY - P[2].y - 36);
  shadow(P[2].x, GY + 1, 22 * (1 - Math.min(.6, hgt / 160)), 5, .22);
  const limb = (ids, w, c) => { line(ids.map(k => P[k]), w + 5, INK); line(ids.map(k => P[k]), w, c); };
  limb([2, 7, 8], 8, pants); limb([2, 9, 10], 8, pants);
  limb([1, 3, 4], 7, p.dark);
  limb([1, 2], 15, p.color);
  limb([1, 5, 6], 7, p.color);
  for (const k of [4, 6]) circ(P[k].x, P[k].y, 4.5, skin, INK, 2.5);
  for (const k of [8, 10]) ell(P[k].x + p.face * 2, P[k].y - 1, 6, 3.5, '#1b1530', null);
  if (p.carry && !p.rag) drawItem(CHORES[p.carry].item, P[4].x + p.face * 4, P[4].y - 6);
  const hd = P[0];
  const ang = Math.atan2(P[0].y - P[1].y, P[0].x - P[1].x) + Math.PI / 2;
  ctx.save(); ctx.translate(hd.x, hd.y); ctx.rotate(ang);
  circ(0, 0, 13, skin, INK, 3);
  const f = p.rag ? 1 : p.face;
  ctx.beginPath(); ctx.arc(0, -2, 13, Math.PI, 0); ctx.closePath(); ctx.fillStyle = p.color; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(f * 4, -3); ctx.lineTo(f * 20, -1); ctx.lineWidth = 4; ctx.strokeStyle = p.dark; ctx.stroke();
  if (p.rag) {
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    for (const ex of [-5, 5]) { ctx.beginPath(); ctx.moveTo(ex - 3, 2); ctx.lineTo(ex + 3, 8); ctx.moveTo(ex + 3, 2); ctx.lineTo(ex - 3, 8); ctx.stroke(); }
  } else {
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(f * 3 - 3, 4, 2.2, 0, 7); ctx.arc(f * 3 + 5, 4, 2.2, 0, 7); ctx.fill();
    if (p.working) { ctx.beginPath(); ctx.arc(f * 2, 9, 2.5, 0, Math.PI); ctx.stroke(); }
  }
  ctx.restore();
  if (p.rag) for (let k = 0; k < 3; k++) { const a = G.time * 6 + k * 2.1; text('★', hd.x + Math.cos(a) * 20, hd.y - 18 + Math.sin(a) * 6, 11, '#ffd84d', 'center', INK); }
  if (!p.rag) {
    const y = hd.y - 25;
    text(p.name, hd.x, y, 11, p.color);
    if (p.working) {
      const fr = p.prog / CHORES[curTask(p)].dur;
      ctx.beginPath(); ctx.arc(hd.x, y - 19, 11, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(hd.x, y - 19); ctx.arc(hd.x, y - 19, 9, -Math.PI / 2, -Math.PI / 2 + fr * Math.PI * 2); ctx.closePath(); ctx.fillStyle = p.color; ctx.fill();
    }
  }
}
function drawItem(kind, x, y) {
  if (kind === 'mail') { rr(x - 12, y - 8, 24, 16, 2, '#fff8e1', INK, 2); ctx.beginPath(); ctx.moveTo(x - 12, y - 8); ctx.lineTo(x, y + 1); ctx.lineTo(x + 12, y - 8); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); }
  else if (kind === 'can') {
    ctx.beginPath(); ctx.arc(x - 2, y - 10, 9, Math.PI, 0); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    seg(x + 8, y - 2, x + 22, y - 14, 7, INK); seg(x + 8, y - 2, x + 22, y - 14, 3.5, '#43a047');
    rr(x - 13, y - 10, 24, 20, 5, '#43a047', INK, 2.5);
  } else { circ(x, y, 13, '#37474f', INK, 2.5); poly([[x - 4, y - 12], [x, y - 20], [x + 4, y - 12]], '#37474f', INK, 2); }
}
// the watering can, the kitchen trash bag, the mail in the basket, and the loose balls
function drawProps(area) {
  const r = G.runner; if (!r) return;
  const done = id => { const k = G.seq.indexOf(id); return k >= 0 && k < r.step; };
  if (area === 'garden' && r.carry !== 'carrots') drawItem('can', done('carrots') ? 760 : CHORES.carrots.from.x, GY - 12);
  if (area === 'down' && r.carry !== 'trash' && !done('trash')) drawItem('trash', CHORES.trash.from.x, 178);
  if (area === 'down' && done('mail')) drawItem('mail', CHORES.mail.to.x, 180);
  if (area === 'front' && done('trash')) drawItem('trash', 314, 152);
  for (const b of G.props) if (b.area === area) {
    shadow(b.x, GY, b.r * (1 - Math.min(.6, (GY - b.r - b.y) / 120)), b.r * .25, .2);
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
    if (b.kind === 'beach') { for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, b.r, k * Math.PI / 3, (k + 1) * Math.PI / 3); ctx.closePath(); ctx.fillStyle = ['#ff5252', '#ffffff', '#ffd740', '#ffffff', '#448aff', '#ffffff'][k]; ctx.fill(); } circ(0, 0, b.r, null, INK, 2.5); circ(0, 0, 3, '#ffffff', INK, 1); }
    else if (b.kind === 'soccer') { circ(0, 0, b.r, '#ffffff', INK, 2.5); poly([[0, -5], [5, -1.5], [3, 4.5], [-3, 4.5], [-5, -1.5]], INK, null); }
    else { circ(0, 0, b.r, '#ab47bc', INK, 2.5); seg(-b.r, 0, b.r, 0, 2, '#ffd740'); }
    ctx.restore();
  }
}
function tag(x, y, label, color, hot) {
  const bob = Math.sin(G.time * 4) * 3;
  ctx.font = '900 12px ui-rounded,"Trebuchet MS",sans-serif';
  const w = ctx.measureText(label).width + 18;
  rr(x - w / 2, y - 12 + bob, w, 23, 11, hot ? '#ffd84d' : '#ffffff', color || INK, 2.5);
  poly([[x - 6, y + 10 + bob], [x, y + 17 + bob], [x + 6, y + 10 + bob]], hot ? '#ffd84d' : '#ffffff', null);
  ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x, y - .5 + bob);
}
function drawTaskMarker() {
  const r = G.runner; if (!r || r.gone || G.mode === 'result') return;
  const id = curTask(r); if (!id) return;
  const s = taskSpot(id, r);
  if (s.area === r.area) tag(s.x, GY - 118, taskLabel(id, r), r.color, id === 'car');
  const gs = guideSpot(r, s);
  if (gs.door) tag(gs.x, GY - 118, `${gs.door.label} →`, r.color);
  // door prompt for people
  if (!r.cpu && !r.rag) { const d = doorAt(r); if (d) tag(d.x, GY - 146, `${d.label}: ${keyName(r, d.key === 'up' ? 1 : 2)}`, r.color, true); }
}
// trapper cursors (only the trapper's own selection ring, no danger markers)
function drawTrapperLayer() {
  if (G.mode !== 'play') return;
  const r = G.runner;
  const stack = {};
  for (const p of G.players) {
    if (p === r) continue;
    const h = p.possess || p.cursor; if (!h || h.area !== r.area) continue;
    const n = stack[h.id] = (stack[h.id] || 0) + 1;
    if (p.possess) {
      const left = Math.max(0, CTRL_T - h.t) / CTRL_T;
      ctx.beginPath(); ctx.arc(h.hx, h.hy, 26, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2); ctx.strokeStyle = p.color; ctx.lineWidth = 3.5; ctx.stroke();
      tagSmall(h.hx, h.hy - 46, p.name, p.color);
      continue;
    }
    const ready = h.state === 'idle' && p.cd <= 0 && G.turnT > GRACE;
    const rad = 18 + n * 5 + Math.sin(G.time * 8) * 1.5;
    ctx.globalAlpha = ready ? 1 : .45;
    ctx.beginPath(); ctx.arc(h.hx, h.hy, rad, 0, 7); ctx.strokeStyle = p.color; ctx.lineWidth = 3; ctx.setLineDash([7, 5]); ctx.lineDashOffset = -G.time * 26; ctx.stroke(); ctx.setLineDash([]);
    tagSmall(h.hx, h.hy - rad - 12 - (n - 1) * 18, p.name, p.color, p.cd > 0 ? 1 - p.cd / RELOAD : 1);
    ctx.globalAlpha = 1;
  }
}
function tagSmall(x, y, label, color, fill = 1) {
  ctx.font = '900 10px ui-rounded,"Trebuchet MS",sans-serif';
  const w = ctx.measureText(label).width + 12;
  rr(x - w / 2, y - 8, w, 16, 6, color, INK, 2);
  text(label, x, y, 10, '#fff', 'center', null);
  if (fill < 1) rr(x - w / 2, y + 6, w * fill, 3, 1.5, '#fff', null);
}
function drawHUD(HW, HH) {
  const r = G.runner;
  let y = 12;
  for (const p of G.players) {
    const isR = p === r;
    rr(12, y, 170, 30, 10, isR ? p.color : 'rgba(27,21,48,.8)', isR ? INK : p.color, 2.5);
    text((isR ? '▶ ' : '') + p.name, 24, y + 15, 16, isR ? '#fff' : p.color, 'left', isR ? INK : null);
    text(String(p.score), 168, y + 15, 17, '#fff', 'right', INK);
    y += 36;
  }
  text(`ROUND ${Math.min(G.roundNo, G.cfg.rounds)}/${G.cfg.rounds}`, 97, y + 10, 13, 'rgba(255,255,255,.8)', 'center', INK, 800);
  if (r && G.mode !== 'result') {
    const id = curTask(r);
    const n = G.seq.length - 1;
    const pw = 470, x = HW / 2 - pw / 2;
    rr(x, 10, pw, 70, 16, 'rgba(27,21,48,.86)', r.color, 3);
    text(`${r.name}'S RUN`, x + 16, 30, 17, r.color, 'left');
    const t = Math.max(0, TURN_LIMIT - G.turnT);
    text(`${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, x + pw - 16, 30, 17, t < 15 ? '#ff6b6b' : '#fff', 'right', null);
    const label = id ? (id === 'car' ? 'Leave in the car!' : `${Math.min(r.step + 1, n)}/${n}  ${taskLabel(id, r)}`) : '';
    text(label, x + 16, 58, 21, id === 'car' ? '#ffd84d' : '#fff', 'left', null);
    if (id && id !== 'car' && !CHORES[id].carry) {
      rr(x + pw - 116, 52, 100, 12, 6, 'rgba(255,255,255,.15)', null);
      if (r.prog > 0) rr(x + pw - 116, 52, 100 * r.prog / CHORES[id].dur, 12, 6, r.color, null);
    }
    for (let k = 0; k <= n; k++) circ(x + pw / 2 - n * 9 + k * 18, 88, 5, k < r.step ? r.color : 'rgba(255,255,255,.25)', INK, 1.5);
  }
  if (G.banner && G.mode !== 'result') { ctx.globalAlpha = Math.min(1, G.banner.t * 2); text(G.banner.text, HW / 2, 124, 26, '#ffffff', 'center', INK); ctx.globalAlpha = 1; }
  const tr = G.players.filter(p => p !== r);
  let bx = 12;
  if (G.mode === 'play' || G.mode === 'count') for (const p of tr) {
    let s;
    if (p.cpu) s = p.possess ? `${p.name} (CPU) took over the ${NICE[p.possess.id]}!` : `${p.name} (CPU) is trapping`;
    else if (p.possess) s = `${p.name}: ${keyName(p, 0)} move the ${NICE[p.possess.id]} · ${keyName(p, 2)} attack`;
    else s = `${p.name}: ${keyName(p, 0)} pick · ${keyName(p, 2)} set it off`;
    ctx.font = '800 14px ui-rounded,"Trebuchet MS",sans-serif';
    const w = ctx.measureText(s).width + 20;
    const top = G.players.some(q => q.ctrl === 'touch');
    const cx = top ? HW - w - 120 : bx, cy = top ? 12 + tr.indexOf(p) * 34 : HH - 40;
    rr(cx, cy, w, 28, 10, 'rgba(27,21,48,.8)', p.color, 2.5);
    text(s, cx + 10, cy + 14, 14, '#fff', 'left', null, 800);
    bx += w + 8;
  }
  if (r && G.mode === 'count' && !r.cpu) text(`${r.name}: ${keyName(r, 0)} move · ${keyName(r, 1)} jump · ${keyName(r, 2)} duck, do chores, use doors`, HW / 2, HH - 90, 22, '#fff');
  if (r && !r.gone && !r.rag && G.mode === 'play') {
    const id = curTask(r);
    if (id) {
      const s = guideSpot(r, taskSpot(id, r));
      const sc = HH / VH;
      const tx = HW / 2 + (s.x - G.cam.x) * sc, ty = (GY - 60) * sc;
      const m = 60;
      if (tx < m || tx > HW - m) {
        const cx = clamp(tx, m, HW - m), cy = ty;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(tx < m ? Math.PI : 0);
        ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-10, -18); ctx.lineTo(-10, 18); ctx.closePath();
        ctx.fillStyle = r.color; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
        ctx.restore();
      }
    }
  }
  if (G.mode === 'count') {
    const n = Math.ceil(G.timer);
    if (n <= 3 && n > 0) text(String(n), HW / 2, HH / 2 - 130, 150 * (1 + (n - G.timer) * .35), '#ffd84d');
    else { text(`${r.name}'S TURN`, HW / 2, HH / 2 - 10, 84, r.color); text('Everyone else: set the house on them!', HW / 2, HH / 2 + 56, 26, '#fff'); }
  }
  if (G.goFlash > 0) { ctx.globalAlpha = Math.min(1, G.goFlash * 2); text('GO!', HW / 2, HH / 2, 160, '#69f0ae'); ctx.globalAlpha = 1; }
  if (G.mode === 'turnEnd') {
    const res = G.result;
    if (res.ko) { text('KNOCKED OUT!', HW / 2, HH / 2 - 40, 90, '#ff5252'); if (res.by) text('by ' + res.by.name, HW / 2, HH / 2 + 30, 34, res.by.color); }
    else if (res.escaped) text('MADE IT OUT!', HW / 2, HH / 2 - 40, 90, '#69f0ae');
    else text("TIME'S UP!", HW / 2, HH / 2 - 40, 90, '#ffd84d');
  }
  if (G.mode === 'result') {
    const res = G.result, n = G.seq.length - 1;
    const cw = 640, chh = 150 + G.players.length * 40, x = HW / 2 - cw / 2, y0 = HH / 2 - chh / 2;
    rr(x, y0, cw, chh, 26, 'rgba(27,21,48,.94)', r.color, 5);
    text(`${r.name}: ${res.done}/${n} CHORES` + (res.escaped ? ' + ESCAPED' : ''), HW / 2, y0 + 42, 34, r.color);
    text(res.escaped ? `Out of the house in ${res.time.toFixed(1)}s   +${res.pts} points` : `${res.ko ? 'Knocked out' : 'Ran out of time'}   +${res.pts} point${res.pts === 1 ? '' : 's'}`, HW / 2, y0 + 82, 22, '#fff', 'center', null, 800);
    standings().forEach((p, k) => {
      const yy = y0 + 128 + k * 40;
      text(`${k + 1}. ${p.name}`, x + 60, yy, 24, p.color, 'left');
      text(`${p.score}`, x + cw - 60, yy, 24, '#fff', 'right');
    });
    const last = G.turnIdx === G.players.length - 1 && G.roundNo === G.cfg.rounds;
    text(last ? 'Final results next' : `Next up: ${G.players[(G.turnIdx + 1) % G.players.length].name}`, HW / 2, y0 + chh + 26, 20, '#fff', 'center', INK, 800);
    const hum = G.players.find(p => !p.cpu);
    if (hum && G.timer < 3) text(`press ${keyName(hum, 2)} to continue`, HW / 2, y0 + chh + 52, 15, 'rgba(255,255,255,.75)', 'center', INK, 700);
  }
}
const NICE = { robot: 'toy robot', vacuum: 'vacuum', gnome: 'gnome', rccar: 'RC car' };
function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#1b1530'; ctx.fillRect(0, 0, cv.width, cv.height);
  const area = curArea();
  if (G.mode === 'menu') { G.area = 'garden'; G.cam.x = 560 + Math.sin(G.time * .2) * 200; G.time += 1 / 60; }
  const sc = cv.height / VH;
  const sx = G.shake ? rnd(-G.shake, G.shake) : 0, sy = G.shake ? rnd(-G.shake, G.shake) : 0;
  ctx.setTransform(sc, 0, 0, sc, cv.width / 2 - (G.cam.x + sx) * sc, sy * sc);
  VIEW = { a: G.cam.x - G.vw / 2, b: G.cam.x + G.vw / 2 };
  PAINT[area]();
  const r = G.runner;
  if (G.mode !== 'menu') {
    for (const h of G.hazards) if (h.area === area && h.kind !== 'ctrl') drawHazard(h);
    drawProps(area);
    for (const h of G.hazards) if (h.area === area && h.kind === 'ctrl') drawHazard(h);
    if (r && r.dropped && r.area === area) drawItem(r.dropped.kind, r.dropped.x, r.dropped.y);
    drawTrapperLayer();
    drawTaskMarker();
    if (r && !r.gone && r.area === area) drawCharacter(r);
    for (const q of G.parts) {
      if (q.area && q.area !== area) continue;
      ctx.globalAlpha = Math.max(0, q.life / q.max);
      if (q.star) text('★', q.x, q.y, q.s * 2.6, q.c, 'center', null); else { ctx.fillStyle = q.c; ctx.beginPath(); ctx.arc(q.x, q.y, q.s, 0, 7); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }
  FORE[area]();
  // screen space: soft vignette, door fade, HUD
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const vg = ctx.createRadialGradient(cv.width / 2, cv.height * .45, cv.height * .35, cv.width / 2, cv.height * .45, cv.width * .75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,5,25,.35)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, cv.width, cv.height);
  if (G.fade > 0) { ctx.fillStyle = `rgba(15,10,30,${Math.min(1, G.fade)})`; ctx.fillRect(0, 0, cv.width, cv.height); }
  if (G.mode === 'menu') return;
  const hs = Math.min(cv.width / 1600, cv.height / 900);
  ctx.setTransform(hs, 0, 0, hs, 0, 0);
  drawHUD(cv.width / hs, cv.height / hs);
}
