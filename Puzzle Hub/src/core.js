/* ===== Core helpers ===== */
const SITE_NAME = 'The Puzzle Hub';
const START_DATE = new Date(2026, 0, 1); // day 0 for daily rotation

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') { for (const p in v) { if (p.startsWith('--')) el.style.setProperty(p, v[p]); else el.style[p] = v[p]; } }
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.appendChild(typeof kid === 'string' || typeof kid === 'number' ? document.createTextNode(String(kid)) : kid);
  }
  return el;
}
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

const store = (() => {
  const mem = {};
  let ls = null;
  try { const t = '__t'; window.localStorage.setItem(t, '1'); window.localStorage.removeItem(t); ls = window.localStorage; } catch (e) { ls = null; }
  return {
    get(k, d) {
      try { const v = ls ? ls.getItem('ph:' + k) : mem[k]; return v == null ? d : JSON.parse(v); } catch (e) { return d; }
    },
    set(k, v) {
      const s = JSON.stringify(v);
      try { if (ls) ls.setItem('ph:' + k, s); else mem[k] = s; } catch (e) { mem[k] = s; }
    },
    del(k) { try { if (ls) ls.removeItem('ph:' + k); delete mem[k]; } catch (e) {} }
  };
})();

function todayIndex() {
  const now = new Date();
  const a = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const b = Date.UTC(START_DATE.getFullYear(), START_DATE.getMonth(), START_DATE.getDate());
  return Math.floor((a - b) / 86400000);
}
function dateForIndex(i) {
  const d = new Date(START_DATE.getFullYear(), START_DATE.getMonth(), START_DATE.getDate() + i);
  return d;
}
function fmtDate(d, long) {
  return d.toLocaleDateString(undefined, long ? { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' });
}
function rng(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hashStr(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
function shuffle(arr, r = Math.random) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function unpack(s) {
  const out = []; let prev = ''; const re = /(\d)([a-z]+)/g; let m;
  while ((m = re.exec(s))) { const w = prev.slice(0, +m[1]) + m[2]; out.push(w); prev = w; }
  return out;
}
let _dictArr = null, _dictSet = null;
function dictWords() { if (!_dictArr) _dictArr = unpack(DATA.dict); return _dictArr; }
function inDict(w) { if (!_dictSet) _dictSet = new Set(dictWords()); return _dictSet.has(w); }
function fmtTime(sec) { sec = Math.max(0, Math.floor(sec)); const m = Math.floor(sec / 60), s = sec % 60; return m + ':' + String(s).padStart(2, '0'); }
const isTouch = () => window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
const SETTINGS_DEFAULT = { motion: true, confetti: true, haptics: true };
function setting(k) { return Object.assign({}, SETTINGS_DEFAULT, store.get('settings', {}))[k]; }
function vibrate(ms) { if (!setting('haptics')) return; try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }
// Animations follow the in-game setting (Settings > Animations), not the computer's reduce-motion switch
function motionOK() { return !!setting('motion'); }

/* ===== Toasts & modals ===== */
function toast(msg, ms = 1600) {
  let wrap = $('#toasts');
  if (!wrap) { wrap = h('div', { id: 'toasts' }); document.body.appendChild(wrap); }
  const t = h('div', { class: 'toast' }, msg);
  wrap.prepend(t);
  if (ms > 0) setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, ms);
  return t;
}
function clearToasts() { const w = $('#toasts'); if (w) w.innerHTML = ''; }
let openModalEl = null;
function modal(title, body, opts = {}) {
  closeModal();
  const box = h('div', { class: 'modal-box' + (opts.wide ? ' wide' : '') },
    h('button', { class: 'modal-x', 'aria-label': 'Close', onclick: closeModal }, '×'),
    title ? h('h2', { class: 'modal-title' }, title) : null,
    typeof body === 'string' ? h('div', { class: 'modal-body', html: body }) : h('div', { class: 'modal-body' }, body));
  const ov = h('div', { class: 'modal-ov', onclick: (e) => { if (e.target === ov) closeModal(); } }, box);
  document.body.appendChild(ov);
  openModalEl = ov;
  ov._onclose = opts.onClose;
  requestAnimationFrame(() => ov.classList.add('show'));
  return box;
}
function closeModal() {
  if (!openModalEl) return;
  const ov = openModalEl; openModalEl = null;
  ov.classList.remove('show');
  setTimeout(() => ov.remove(), 200);
  if (ov._onclose) ov._onclose();
}
function shareResult(text) {
  const done = () => toast('Copied results to clipboard');
  const fallback = () => {
    const ta = h('textarea', { class: 'share-ta', readonly: true }); ta.value = text;
    modal('Copy your results', h('div', {}, h('p', {}, 'Copy the text below to share it:'), ta));
    setTimeout(() => { ta.focus(); ta.select(); }, 50);
  };
  try {
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  } catch (e) { fallback(); }
}
function celebrate(root, o = {}) {
  if (App.current && !o.noNext) App.later(() => App.upNext(), 1900);
  if (!setting('confetti') || !motionOK()) return;
  const host = h('div', { class: 'confetti' });
  const colors = ['#ff6b6b', '#ffd166', '#06d6a0', '#4cc9f0', '#b388eb', '#f78c6b'];
  for (let i = 0; i < 60; i++) {
    const p = h('i', { style: { left: Math.random() * 100 + '%', background: colors[i % colors.length], animationDelay: Math.random() * 0.5 + 's', animationDuration: 1.6 + Math.random() * 1.2 + 's', transform: 'rotate(' + Math.random() * 360 + 'deg)' } });
    host.appendChild(p);
  }
  (root || document.body).appendChild(host);
  setTimeout(() => host.remove(), 3500);
}

/* ===== On-screen keyboard ===== */
function makeKeyboard(onKey, opts = {}) {
  const rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  const kb = h('div', { class: 'kb' + (opts.compact ? ' compact' : '') });
  const keys = {};
  rows.forEach((r, i) => {
    const row = h('div', { class: 'kb-row' });
    if (i === 2) row.appendChild(h('button', { class: 'kb-key wide', 'data-k': 'enter', onclick: () => onKey('Enter') }, opts.enterLabel || 'Enter'));
    for (const ch of r) {
      const b = h('button', { class: 'kb-key', 'data-k': ch, onclick: () => onKey(ch) }, ch);
      keys[ch] = b; row.appendChild(b);
    }
    if (i === 2) row.appendChild(h('button', { class: 'kb-key wide', 'aria-label': 'Backspace', 'data-k': 'back', onclick: () => onKey('Backspace'), html: '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M22 3H7c-.69 0-1.23.35-1.59.88L0 12l5.41 8.11c.36.53.9.89 1.59.89h15c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H7.07L2.4 12l4.66-7H22v14zm-11.59-2L14 13.41 17.59 17 19 15.59 15.41 12 19 8.41 17.59 7 14 10.59 10.41 7 9 8.41 12.59 12 9 15.59z"/></svg>' }));
    kb.appendChild(row);
  });
  kb.keys = keys;
  kb.addEventListener('mousedown', (e) => e.preventDefault());
  return kb;
}

/* ===== App shell ===== */
const NEW_GAMES = ['rabbithole', 'fourrow', 'dotsboxes', 'wordduel', 'ultimate', 'mancala', 'fillin', 'wordsearch', 'capitals', 'moreless', 'periodic'];
const SECTIONS = [
  ['Word games', ['guesswork', 'fourfold', 'linkup', 'wordweave', 'honeycomb', 'foursides', 'swapgrid', 'rungs', 'sixteen']],
  ['Crosswords', ['pocket', 'midsize', 'dailycross', 'fillin', 'wordsearch']],
  ['Logic & numbers', ['crowns', 'halves', 'trail', 'pipeline', 'pixellogic', 'sudoku', 'domino', 'mosaic']],
  ['Trivia', ['outlier', 'rabbithole', 'moreless', 'capitals', 'periodic', 'linkupsports']],
  ['Play with friends', ['wordduel', 'fourrow', 'dotsboxes', 'ultimate', 'mancala']]
];
const TAB_NAMES = { 'Crosswords': 'Crossword', 'Word games': 'Words', 'Logic & numbers': 'Logic', 'Play with friends': 'Friends' };
const TAB_ICONS = { 'Word games': '🔤', 'Crosswords': '✏️', 'Logic & numbers': '🧩', 'Trivia': '💡', 'Play with friends': '👥', 'More games': '🎲' };
function dayIndexOf(dt) { return Math.round((Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()) - Date.UTC(START_DATE.getFullYear(), START_DATE.getMonth(), START_DATE.getDate())) / 86400000); }
function isoOf(day) { const d = dateForIndex(day); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
const App = {
  games: {}, order: [], current: null, cleanup: null, keyHandler: null, timers: [], curDay: 0, curLabel: '', _vt: null, _fromGame: null,
  later(fn, ms) { const t = setTimeout(fn, ms); this.timers.push(t); return t; },
  register(id, def) { def.id = id; this.games[id] = def; this.order.push(id); },
  setKeyHandler(fn) { this.keyHandler = fn; },
  range(g) { const t = todayIndex(); return { min: g.pool ? Math.max(0, t - g.pool + 1) : 0, max: t }; },
  idxFor(g, day) { return g.pool ? ((day % g.pool) + g.pool) % g.pool : day; },
  status(g, day) {
    const idx = this.idxFor(g, day);
    try { if (g.isSolved && g.isSolved(idx)) return 'solved'; if (g.isStarted && g.isStarted(idx)) return 'started'; } catch (e) {}
    return '';
  },
  homeOrder() {
    const listed = SECTIONS.flatMap(s => s[1]).filter(id => this.games[id]);
    return listed.concat(this.order.filter(id => !listed.includes(id)));
  },
  noteActive() { const log = store.get('activeDays', {}); const t = todayIndex(); if (!log[t]) { log[t] = 1; store.set('activeDays', log); } },
  streak() {
    const log = store.get('activeDays', {}); let t = todayIndex(); if (!log[t]) t--;
    let n = 0; while (log[t - n]) n++;
    return n;
  },
  setHash(hash, push) {
    const url = '#' + hash;
    if (location.hash === url) return;
    try { if (push) history.pushState(null, '', url); else history.replaceState(null, '', url); } catch (e) {}
  },
  route(dir) {
    const rm = (location.hash || '').match(/[?&]room=([A-Za-z0-9]{4,6})/);
    if (rm) this.pendingRoom = rm[1].toUpperCase();
    const m = (location.hash || '').match(/^#\/([a-z0-9]+)(?:\/(\d{4})-(\d{2})-(\d{2}))?/);
    if (m && this.games[m[1]]) {
      const day = m[2] ? dayIndexOf(new Date(+m[2], +m[3] - 1, +m[4])) : null;
      this.go(m[1], day, { dir: dir || 'forward', noPush: true });
    } else this.home({ dir: dir || 'back', noPush: true });
  },
  nav(update, dir) {
    const html = document.documentElement;
    if (motionOK() && document.startViewTransition && !this._vt) {
      html.dataset.nav = dir;
      try {
        const vt = document.startViewTransition(() => update());
        this._vt = vt;
        vt.finished.finally(() => { if (this._vt === vt) this._vt = null; delete html.dataset.nav; });
        return;
      } catch (e) { this._vt = null; }
    }
    update();
    if (motionOK()) { const app = $('#app'); app.classList.remove('enter-forward', 'enter-back', 'enter-left', 'enter-right'); void app.offsetWidth; app.classList.add('enter-' + dir); }
  },
  home(o = {}) { this.nav(() => this._home(o), o.dir || 'back'); },
  _home(o = {}) {
    const from = this.current;
    this.teardown();
    if (!o.noPush) this.setHash('/', !!from);
    document.title = SITE_NAME;
    document.documentElement.style.removeProperty('--accent');
    const root = $('#app'); root.innerHTML = ''; root.className = 'home';
    const dark = document.documentElement.classList.contains('dark');
    const t = todayIndex();
    const order = this.homeOrder().filter(id => !this.games[id].live);
    const stat = {}; order.forEach(id => { stat[id] = this.status(this.games[id], t); });
    const solved = order.filter(id => stat[id] === 'solved').length;
    if (solved) this.noteActive();
    const streak = this.streak();
    const next = order.find(id => stat[id] !== 'solved');
    const head = h('header', { class: 'home-head' },
      h('div', { class: 'home-brand' }, h('span', { class: 'brand-mark', html: ICONS.hub }), h('div', {},
        h('h1', {}, SITE_NAME), h('div', { class: 'home-date' }, fmtDate(new Date(), true)))),
      h('div', { class: 'home-actions' },
        h('button', { class: 'icon-btn', title: 'Settings', 'aria-label': 'Settings', onclick: () => App.settings(), html: ICONS.gear }),
        h('button', { class: 'icon-btn', title: 'Toggle dark mode', 'aria-label': 'Toggle dark mode', onclick: () => { toggleDark(); App._home({ noPush: true }); }, html: dark ? ICONS.sun : ICONS.moon })));
    const pct = order.length ? solved / order.length : 0;
    const R = 26, C = 2 * Math.PI * R;
    const ring = `<svg viewBox="0 0 64 64" class="ring"><circle cx="32" cy="32" r="${R}" class="ring-bg"/><circle cx="32" cy="32" r="${R}" class="ring-fg" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - pct)}"/></svg>`;
    const today = h('section', { class: 'today' },
      h('div', { class: 'today-ring' }, h('span', { html: ring }), h('b', {}, String(solved))),
      h('div', { class: 'today-text' },
        h('div', { class: 'today-big' }, solved === order.length ? 'Everything solved today!' : `${solved} of ${order.length} solved today`),
        h('div', { class: 'today-sub' }, streak ? `🔥 ${streak}-day streak` : 'Solve a puzzle to start a streak')),
      next ? h('button', { class: 'btn primary today-go', onclick: () => App.go(next) }, solved ? 'Keep going' : 'Start playing', h('span', { class: 'arr' }, '→')) : null);
    const main = h('main', { class: 'home-main' }, today);
    const sections = SECTIONS.map(([title, ids]) => [title, ids.filter(id => this.games[id])]).filter(s => s[1].length);
    const extra = order.filter(id => !SECTIONS.some(s => s[1].includes(id)));
    if (extra.length) sections.push(['More games', extra]);
    // one tab per kind of game
    let cur = Math.max(0, sections.findIndex(s => s[0] === store.get('hometab', '')));
    if (from) { const fi = sections.findIndex(s => s[1].includes(from)); if (fi >= 0) cur = fi; }
    const tabs = h('nav', { class: 'home-tabs', role: 'tablist' });
    const panel = h('div', { class: 'tab-panel', role: 'tabpanel' });
    const card = (id, k) => {
      const g = this.games[id], st = stat[id] || '';
      const isNew = NEW_GAMES.includes(id) && !store.get('seen:' + id);
      const icon = h('div', { class: 'gc-icon', html: g.icon });
      if (from === id) icon.style.viewTransitionName = 'gicon';
      return h('button', { class: 'game-card', style: { '--accent': g.color, '--i': k }, onclick: () => { $$('.gc-icon').forEach(x => { x.style.viewTransitionName = ''; }); icon.style.viewTransitionName = 'gicon'; App.go(id); } },
        icon,
        h('div', { class: 'gc-text' }, h('div', { class: 'gc-name' }, g.name, isNew ? h('span', { class: 'gc-new' }, 'New') : null), h('div', { class: 'gc-tag' }, g.tagline)),
        h('div', { class: 'gc-status' + (st === 'solved' ? ' done' : st === 'started' ? ' started' : '') }, st === 'solved' ? '✓' : st === 'started' ? 'Continue' : g.live ? 'Online' : 'Play'));
    };
    const show = (i, dir) => {
      cur = i; store.set('hometab', sections[i][0]);
      [...tabs.children].forEach((t, j) => { t.classList.toggle('on', j === i); t.setAttribute('aria-selected', j === i); });
      const [title, ids] = sections[i];
      const live = ids.every(id => this.games[id].live);
      panel.innerHTML = '';
      panel.className = 'tab-panel' + (dir && motionOK() ? ' slide-' + dir : '');
      panel.append(h('div', { class: 'tab-head' }, h('h2', { class: 'sec-title' }, title), h('span', {}, live ? 'Play online or on one device' : `${ids.filter(id => stat[id] === 'solved').length} of ${ids.length} solved today`)),
        h('div', { class: 'card-grid' }, ...ids.map(card)));
      const on = tabs.children[i]; if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center', behavior: dir && motionOK() ? 'smooth' : 'auto' });
    };
    sections.forEach(([title, ids], i) => {
      const live = ids.every(id => this.games[id].live);
      const done = ids.filter(id => stat[id] === 'solved').length;
      tabs.appendChild(h('button', { class: 'home-tab', role: 'tab', onclick: () => { if (i !== cur) show(i, i > cur ? 'left' : 'right'); } },
        h('span', { class: 'tab-ic' }, TAB_ICONS[title] || '•'), h('span', { class: 'tab-lb' }, TAB_NAMES[title] || title),
        live ? h('em', { class: 'live' }, 'online') : h('em', { class: done === ids.length ? 'all' : '' }, `${done}/${ids.length}`)));
    });
    // swipe sideways on phones to change tabs
    let sx = null, sy = null;
    panel.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    panel.addEventListener('touchend', (e) => {
      if (sx == null) return;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) { const n = cur + (dx < 0 ? 1 : -1); if (n >= 0 && n < sections.length) show(n, dx < 0 ? 'left' : 'right'); }
    });
    main.append(tabs, panel);
    show(cur);
    root.append(head, main);
  },
  go(id, day, o = {}) {
    let dir = o.dir;
    if (!dir) dir = this.current === id && day != null ? (day < this.curDay ? 'left' : 'right') : 'forward';
    this.nav(() => this._go(id, day, o), dir);
  },
  _go(id, day, o = {}) {
    const g = this.games[id];
    if (!g) return this._home();
    const wasGame = !!this.current;
    this.teardown();
    this.current = id;
    document.title = g.name + ' · ' + SITE_NAME;
    const root = $('#app'); root.innerHTML = ''; root.className = 'game game-' + id;
    root.style.setProperty('--accent', g.color);
    document.documentElement.style.setProperty('--accent', g.color);
    const t = todayIndex();
    const { min, max } = this.range(g);
    if (day == null) day = t;
    day = Math.max(min, Math.min(max, day));
    if (g.live) day = t;
    if (!o.noPush) this.setHash('/' + id + (day === t ? '' : '/' + isoOf(day)), !wasGame || true);
    const idx = this.idxFor(g, day);
    this.curDay = day;
    this.curLabel = fmtDate(dateForIndex(day));
    const d = dateForIndex(day);
    const dateText = day === t ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) + (d.getFullYear() !== new Date().getFullYear() ? ', ' + d.getFullYear() : '');
    const ghIcon = h('span', { class: 'gh-icon', html: g.icon }); ghIcon.style.viewTransitionName = 'gicon';
    const head = h('header', { class: 'game-head' },
      h('button', { class: 'icon-btn', 'aria-label': 'Back to all games', title: 'All games', onclick: () => App.home(), html: ICONS.back }),
      h('div', { class: 'gh-mid' },
        h('div', { class: 'gh-title' }, ghIcon, g.name),
        g.live ? h('div', { class: 'gh-nav' }, h('span', { class: 'gh-live' }, 'Play with friends')) : h('div', { class: 'gh-nav' },
          h('button', { class: 'nav-arrow', disabled: day <= min, 'aria-label': 'Previous day', title: 'Previous day', onclick: () => App.go(id, day - 1) }, '‹'),
          h('button', { class: 'gh-date', title: 'Pick a day', onclick: () => App.calendar(id, day) }, h('span', { class: 'gh-cal', html: ICONS.calendar }), dateText, h('span', { class: 'gh-caret' }, '▾')),
          h('button', { class: 'nav-arrow', disabled: day >= max, 'aria-label': 'Next day', title: 'Next day', onclick: () => App.go(id, day + 1) }, '›'))),
      h('div', { class: 'gh-right' },
        g.stats ? h('button', { class: 'icon-btn', 'aria-label': 'Statistics', title: 'Statistics', onclick: () => g.stats(), html: ICONS.stats }) : null,
        h('button', { class: 'icon-btn', 'aria-label': 'How to play', title: 'How to play', onclick: () => modal('How to play ' + g.name, g.help, { wide: true }), html: ICONS.help })));
    head.style.viewTransitionName = 'ghead';
    const body = h('main', { class: 'game-main' });
    root.append(head, body);
    this.cleanup = g.render(body, idx, day) || null;
    const seenKey = 'seen:' + id;
    if (!store.get(seenKey)) { store.set(seenKey, 1); App.later(() => modal('How to play ' + g.name, g.help, { wide: true }), 450); }
  },
  calendar(id, day) {
    const g = this.games[id];
    const { min, max } = this.range(g);
    const t = todayIndex();
    let view = dateForIndex(day); view = new Date(view.getFullYear(), view.getMonth(), 1);
    const box = h('div', { class: 'cal' });
    function draw() {
      box.innerHTML = '';
      const y = view.getFullYear(), m = view.getMonth();
      const first = dayIndexOf(new Date(y, m, 1)), last = dayIndexOf(new Date(y, m + 1, 0));
      box.append(h('div', { class: 'cal-head' },
        h('button', { class: 'nav-arrow', disabled: first <= min, 'aria-label': 'Previous month', onclick: () => { view = new Date(y, m - 1, 1); draw(); } }, '‹'),
        h('div', { class: 'cal-month' }, view.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })),
        h('button', { class: 'nav-arrow', disabled: last >= max, 'aria-label': 'Next month', onclick: () => { view = new Date(y, m + 1, 1); draw(); } }, '›')));
      const grid = h('div', { class: 'cal-grid' });
      for (let i = 0; i < 7; i++) grid.appendChild(h('div', { class: 'cal-dow' }, new Date(2026, 1, 1 + i).toLocaleDateString(undefined, { weekday: 'narrow' })));
      const lead = new Date(y, m, 1).getDay();
      for (let i = 0; i < lead; i++) grid.appendChild(h('div', {}));
      const n = new Date(y, m + 1, 0).getDate();
      for (let dnum = 1; dnum <= n; dnum++) {
        const di = dayIndexOf(new Date(y, m, dnum));
        const ok = di >= min && di <= max;
        const st = ok ? App.status(g, di) : '';
        grid.appendChild(h('button', { class: 'cal-day' + (ok ? '' : ' off') + (di === t ? ' today' : '') + (di === day ? ' cur' : '') + (st ? ' ' + st : ''), disabled: !ok, onclick: () => { closeModal(); App.go(id, di); } },
          h('span', {}, String(dnum))));
      }
      box.append(grid);
      let solvedN = 0; for (let di = Math.max(min, max - 400); di <= max; di++) if (App.status(g, di) === 'solved') solvedN++;
      box.append(h('div', { class: 'cal-foot' },
        h('div', { class: 'cal-legend' }, h('span', { class: 'cal-key solved' }), 'Solved', h('span', { class: 'cal-key started' }), 'In progress'),
        h('button', { class: 'btn small', disabled: day === t, onclick: () => { closeModal(); App.go(id, t); } }, 'Go to today')),
        h('p', { class: 'cal-note' }, `${solvedN} solved` + (g.pool ? ` · ${max - min + 1} days available` : ' · every day since Jan 1, 2026')));
    }
    draw();
    modal('Pick a day', box);
  },
  upNext() {
    if (!this.current) return;
    const g = this.games[this.current];
    if (this.status(g, this.curDay) !== 'solved') return;
    this.noteActive();
    const t = todayIndex(), order = this.homeOrder().filter(id => !this.games[id].live);
    const i = order.indexOf(this.current);
    const next = order.slice(i + 1).concat(order.slice(0, i)).find(id => this.status(this.games[id], t) !== 'solved');
    $$('.upnext').forEach(x => x.remove());
    if (!next) return;
    const ng = this.games[next];
    const bar = h('div', { class: 'upnext', style: { '--accent': ng.color } },
      h('span', { class: 'un-icon', html: ng.icon }),
      h('div', { class: 'un-text' }, h('small', {}, 'Up next'), h('b', {}, ng.name)),
      h('button', { class: 'btn primary small', onclick: () => { bar.remove(); App.go(next); } }, 'Play'),
      h('button', { class: 'un-x', 'aria-label': 'Dismiss', onclick: () => bar.remove() }, '×'));
    document.body.appendChild(bar);
  },
  settings() {
    const cur = Object.assign({}, SETTINGS_DEFAULT, store.get('settings', {}));
    const row = (label, key, desc) => h('label', { class: 'set-row' },
      h('div', {}, h('b', {}, label), desc ? h('small', {}, desc) : null),
      h('span', { class: 'switch-row' }, h('input', { type: 'checkbox', checked: cur[key], onchange: (e) => { cur[key] = e.target.checked; store.set('settings', cur); applySettings(); } }), h('span', { class: 'switch' })));
    const darkRow = h('label', { class: 'set-row' }, h('div', {}, h('b', {}, 'Dark mode')),
      h('span', { class: 'switch-row' }, h('input', { type: 'checkbox', checked: document.documentElement.classList.contains('dark'), onchange: () => { toggleDark(); if (!App.current) App._home({ noPush: true }); } }), h('span', { class: 'switch' })));
    modal('Settings', h('div', { class: 'settings' }, darkRow,
      row('Animations', 'motion', 'Page transitions and effects'),
      row('Confetti', 'confetti', 'Celebrate when you solve a puzzle'),
      row('Vibration', 'haptics', 'Buzz on mistakes (phones only)'),
      h('button', { class: 'btn danger', onclick: () => {
        if (!confirm('Erase all progress, stats and streaks? This cannot be undone.')) return;
        try { Object.keys(localStorage).filter(k => k.startsWith('ph:')).forEach(k => localStorage.removeItem(k)); } catch (e) {}
        closeModal(); location.hash = '#/'; location.reload();
      } }, 'Reset all progress')));
  },
  teardown() {
    this.timers.forEach(clearTimeout); this.timers = [];
    closeModal(); clearToasts();
    $$('.upnext').forEach(x => x.remove());
    if (this.current && this.status(this.games[this.current], this.curDay) === 'solved') this.noteActive();
    if (typeof this.cleanup === 'function') { try { this.cleanup(); } catch (e) { console.error(e); } }
    this.cleanup = null; this.keyHandler = null; this.current = null;
  }
};
window.addEventListener('popstate', () => App.route('back'));
App.start = function () {
  const m = (location.hash || '').match(/^#\/([a-z0-9]+)(?:\/(\d{4})-(\d{2})-(\d{2}))?/);
  const rm = (location.hash || '').match(/[?&]room=([A-Za-z0-9]{4,6})/);
  if (rm) this.pendingRoom = rm[1].toUpperCase();
  if (m && this.games[m[1]]) this._go(m[1], m[2] ? dayIndexOf(new Date(+m[2], +m[3] - 1, +m[4])) : null, { noPush: true });
  else this._home({ noPush: true });
};
function applySettings() { document.documentElement.classList.toggle('reduce-motion', !setting('motion')); }
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && openModalEl) { closeModal(); return; }
  if (openModalEl) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (App.keyHandler) App.keyHandler(e);
});
function toggleDark() {
  const on = !document.documentElement.classList.contains('dark');
  document.documentElement.classList.toggle('dark', on);
  store.set('dark', on);
}
function initTheme() {
  let d = store.get('dark', null);
  if (d == null) d = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.classList.toggle('dark', !!d);
}

/* simple per-game stats helper */
function statsRecord(id, idx, won, extra) {
  const s = store.get('stats:' + id, { played: 0, wins: 0, streak: 0, best: 0, dist: {}, done: {} });
  if (s.done[idx]) return s;
  s.done[idx] = won ? 1 : -1;
  s.played++;
  if (won) { s.wins++; s.streak++; s.best = Math.max(s.best, s.streak); if (extra != null) s.dist[extra] = (s.dist[extra] || 0) + 1; }
  else s.streak = 0;
  store.set('stats:' + id, s);
  return s;
}
function statsView(id, distLabels, highlight) {
  const s = store.get('stats:' + id, { played: 0, wins: 0, streak: 0, best: 0, dist: {}, done: {} });
  const pct = s.played ? Math.round(100 * s.wins / s.played) : 0;
  const nums = h('div', { class: 'stat-nums' },
    ...[[s.played, 'Played'], [pct, 'Win %'], [s.streak, 'Current Streak'], [s.best, 'Max Streak']].map(([n, l]) => h('div', { class: 'stat' }, h('div', { class: 'stat-n' }, n), h('div', { class: 'stat-l' }, l))));
  const wrap = h('div', {}, nums);
  if (distLabels) {
    const max = Math.max(1, ...distLabels.map(k => s.dist[k] || 0));
    const dist = h('div', { class: 'dist' }, h('h3', {}, 'Guess distribution'),
      ...distLabels.map(k => h('div', { class: 'dist-row' }, h('span', { class: 'dist-k' }, k),
        h('div', { class: 'dist-bar' + (String(k) === String(highlight) ? ' hl' : ''), style: { width: Math.max(8, 100 * (s.dist[k] || 0) / max) + '%' } }, String(s.dist[k] || 0)))));
    wrap.appendChild(dist);
  }
  return wrap;
}

/* ===== Shared puzzle helpers ===== */
function gridNeighbors(i, W, H) {
  const y = Math.floor(i / W), x = i % W, out = [];
  if (x > 0) out.push(i - 1); if (x < W - 1) out.push(i + 1); if (y > 0) out.push(i - W); if (y < H - 1) out.push(i + W);
  return out;
}
function hamiltonianPath(W, H, r) {
  const n = W * H;
  for (let attempt = 0; attempt < 300; attempt++) {
    const vis = new Uint8Array(n), start = Math.floor(r() * n), path = [start];
    vis[start] = 1;
    let steps = 0;
    const deg = (i) => gridNeighbors(i, W, H).filter(j => !vis[j]).length;
    const rec = () => {
      if (path.length === n) return true;
      if (++steps > 25000) return false;
      const cur = path[path.length - 1];
      const opts = gridNeighbors(cur, W, H).filter(j => !vis[j]).map(j => [j, deg(j) + r() * 1.2]).sort((a, b) => a[1] - b[1]);
      for (const [j] of opts) {
        vis[j] = 1; path.push(j);
        if (rec()) return true;
        path.pop(); vis[j] = 0;
        if (steps > 25000) return false;
      }
      return false;
    };
    if (rec()) return path;
  }
  return null;
}
