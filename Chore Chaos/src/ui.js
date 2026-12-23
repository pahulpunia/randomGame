'use strict';
/* ---------------- menu + UI ---------------- */
const $ = s => document.querySelector(s);
const CTRL_OPTS = ['wasd', 'ijkl', 'arrows', 'pad0', 'pad1', 'pad2', 'pad3', 'cpu', 'off'].concat(IS_TOUCH ? ['touch'] : []);
const CTRL_LABEL = { wasd: 'Keys W A S D', ijkl: 'Keys I J K L', arrows: 'Arrow keys', pad0: 'Controller 1', pad1: 'Controller 2', pad2: 'Controller 3', pad3: 'Controller 4', cpu: 'CPU', off: 'Off', touch: 'Touch screen' };
const saved = (() => { try { return JSON.parse(localStorage.getItem('choreChaos3') || 'null'); } catch (e) { return null; } })();
const menu = saved && saved.slots && saved.slots.length === 4 ? saved : {
  slots: [IS_TOUCH && !matchMedia('(pointer:fine)').matches ? 'touch' : 'wasd', 'cpu', 'cpu', 'off'], rounds: 1, chores: 4, skill: 'normal',
};
menu.slots = menu.slots.map(c => CTRL_OPTS.includes(c) ? c : 'cpu');
function save() { try { localStorage.setItem('choreChaos3', JSON.stringify(menu)); } catch (e) { } }
function renderMenu() {
  const el = $('#slots'); el.innerHTML = '';
  menu.slots.forEach((c, i) => {
    const d = PLAYER_DEFS[i];
    const div = document.createElement('div');
    div.className = 'slot ' + (c === 'off' ? 'off' : 'on'); div.style.setProperty('--c', d.color);
    div.innerHTML = `<div class="dot"></div><b style="color:${c === 'off' ? '#777' : d.color}">${d.name}</b><div class="pick"><button data-d="-1">‹</button><span>${CTRL_LABEL[c]}</span><button data-d="1">›</button></div>`;
    div.querySelectorAll('button').forEach(b => b.onclick = () => {
      ac();
      let k = CTRL_OPTS.indexOf(menu.slots[i]);
      k = (k + +b.dataset.d + CTRL_OPTS.length) % CTRL_OPTS.length;
      menu.slots[i] = CTRL_OPTS[k]; save(); renderMenu();
    });
    el.appendChild(div);
  });
  const opt = (id, key, vals, labels) => {
    const e = $(id); e.innerHTML = '';
    vals.forEach((v, k) => { const b = document.createElement('button'); b.textContent = labels ? labels[k] : v; if (menu[key] === v) b.className = 'sel'; b.onclick = () => { menu[key] = v; save(); renderMenu(); }; e.appendChild(b); });
  };
  opt('#optWin', 'rounds', [1, 2, 3]);
  opt('#optChores', 'chores', [3, 4, 5]);
  opt('#optSkill', 'skill', ['easy', 'normal', 'hard'], ['Easy', 'Normal', 'Hard']);
  $('#err').textContent = '';
}
function startFromMenu() {
  ac();
  const active = menu.slots.filter(c => c !== 'off');
  if (active.length < 2) { $('#err').textContent = 'Turn on at least 2 players: one runs while the others set off hazards (CPUs count).'; return; }
  const used = active.filter(c => c !== 'cpu');
  if (new Set(used).size !== used.length) { $('#err').textContent = 'Two players can’t share the same controls.'; return; }
  startMatch({ slots: menu.slots.slice(), rounds: menu.rounds, chores: menu.chores, skill: menu.skill });
}
function showUI() {
  $('#menu').classList.toggle('hide', G.mode !== 'menu');
  $('#over').classList.toggle('hide', G.mode !== 'over');
  $('#pause').classList.toggle('hide', !G.paused);
  const inGame = G.mode !== 'menu' && G.mode !== 'over';
  $('#touch').classList.toggle('hide', !(inGame && G.players.some(p => p.ctrl === 'touch')));
  $('#pauseBtn').classList.toggle('hide', !inGame || G.paused);
}
function togglePause() { G.paused = !G.paused; keys.clear(); showUI(); }
$('#startBtn').onclick = startFromMenu;
$('#resumeBtn').onclick = () => { G.paused = false; showUI(); };
$('#quitBtn').onclick = () => { G.paused = false; G.mode = 'menu'; renderMenu(); showUI(); };
$('#soundBtn').onclick = () => { muted = !muted; $('#soundBtn').textContent = 'SOUND: ' + (muted ? 'OFF' : 'ON'); };
$('#againBtn').onclick = () => startMatch(G.cfg);
$('#menuBtn').onclick = () => { G.mode = 'menu'; renderMenu(); showUI(); };
$('#pauseBtn').onclick = () => togglePause();

// touch controls
const TB = [
  { k: 'left', label: '◀' }, { k: 'right', label: '▶' },
  { k: 'up', label: '▲' }, { k: 'act', label: '✋' },
];
function layoutTouch() {
  const el = $('#touch'); if (!el) return;
  if (!el.children.length) {
    for (const b of TB) {
      const d = document.createElement('div'); d.className = 'tb'; d.textContent = b.label; d.dataset.k = b.k;
      const set = v => { d.classList.toggle('down', !!v); if (b.k === 'left') touchState.ax = v ? -1 : (touchState.ax === -1 ? 0 : touchState.ax); else if (b.k === 'right') touchState.ax = v ? 1 : (touchState.ax === 1 ? 0 : touchState.ax); else { touchState[b.k] = v ? 1 : 0; if (v) touchTaps[b.k] = 1; } };
      d.addEventListener('pointerdown', e => { e.preventDefault(); ac(); d.setPointerCapture(e.pointerId); set(1); });
      d.addEventListener('pointerup', () => set(0)); d.addEventListener('pointercancel', () => set(0));
      el.appendChild(d);
    }
  }
  const s = Math.max(58, Math.min(86, innerHeight * .17)), m = 14, gap = 10;
  const pos = { left: [m, innerHeight - s - m], right: [m + s + gap, innerHeight - s - m],
    up: [innerWidth - s - m, innerHeight - 2 * s - m - gap], act: [innerWidth - 2 * s - m - gap, innerHeight - s - m] };
  for (const d of el.children) { const [x, y] = pos[d.dataset.k]; Object.assign(d.style, { left: x + 'px', top: y + 'px', width: s + 'px', height: s + 'px', fontSize: s * .4 + 'px' }); }
}

// gamepad start button = pause
let padStartPrev = [];
function pollPads() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (let i = 0; i < pads.length; i++) {
    const gp = pads[i]; if (!gp) continue;
    const s = gp.buttons[9] && gp.buttons[9].pressed;
    if (s && !padStartPrev[i]) {
      if (G.mode === 'menu') startFromMenu();
      else if (G.mode === 'over') startMatch(G.cfg);
      else if (G.mode === 'result') nextTurn();
      else togglePause();
    }
    padStartPrev[i] = s;
  }
}

/* ---------------- main loop ---------------- */
let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  pollPads();
  if (!G.paused && G.mode !== 'menu' && G.mode !== 'over') {
    acc += dt;
    while (acc >= DT) { step(DT); acc -= DT; }
  }
  render();
  requestAnimationFrame(frame);
}
addEventListener('resize', resize);
resize(); renderMenu(); showUI();
requestAnimationFrame(frame);

// hooks for testing from the console
window.Game = {
  G, start: cfg => startMatch(Object.assign({ slots: ['cpu', 'cpu', 'cpu', 'cpu'], rounds: 1, chores: 4, skill: 'normal' }, cfg)),
  run(sec) { const n = Math.round(sec / DT); for (let k = 0; k < n && G.mode !== 'over'; k++) step(DT); return G.mode; },
  render: () => render(),
  knock(kx = 1, pow = 900) { knock(G.runner, kx, pow, null); },
  trigger(id, by) { const h = G.hazards.find(h => h.id === id); return h && triggerHazard(h, by || null); },
  goto(area, x) { const r = G.runner, dx = x - r.x; r.area = area; r.x = x; shiftBody(r, dx); G.cam.x = x; clampCam(); },
};
