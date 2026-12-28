/* libs/settings: the settings every game on this site shares (sound, look speed, graphics, player name, theme...).
   Set them on the home screen (gear button) and every game can start with them; a game that changes one in its own
   menu writes it back, so it follows the player everywhere. Saved in this browser, and to the player's account when
   they're signed in (the home screen syncs them, see libs/account). Plain script, sets window.RGSettings; every
   game built with the repo's tools already has it (libs/shell pastes it in). See README.md.                   */
(function (root) {
  'use strict';
  if (root.RGSettings) return;
  const KEY = 'rg-settings';
  const num = (lo, hi) => (v) => typeof v === 'number' && isFinite(v) && v >= lo && v <= hi;
  const oneOf = (...a) => (v) => a.includes(v);
  const bool = (v) => typeof v === 'boolean';
  // key: [default, check]
  const SPEC = {
    volume: [0.8, num(0, 1)],                          // main volume, 0..1
    muted: [false, bool],                              // all sound off
    quality: ['auto', oneOf('auto', 'low', 'medium', 'high')],   // graphics (3D games); auto = the game decides
    sens: [1, num(0.2, 3)],                            // look speed (mouse or stick), 1 = the game's normal
    invertY: [false, bool],                            // looking up/down inverted
    reduceFlash: [false, bool],                        // fewer flashes and screen shakes
    name: ['', (v) => typeof v === 'string' && v.length <= 16],   // player name online ('' = not set: see playerName())
    theme: ['dark', oneOf('dark', 'light', 'auto')],   // the home screen, and games with a light look
    clips: ['auto', oneOf('auto', 'hover', 'off')],    // home screen: preview clips
    badges: [true, bool],                              // home screen: NEW on games you haven't seen
    stats: [true, bool]                                // home screen: count visits (anonymous)
  };
  const DEFAULTS = Object.fromEntries(Object.entries(SPEC).map(([k, [d]]) => [k, d]));
  const valid = (k, v) => !!SPEC[k] && SPEC[k][1](v);

  // stored: { v: { key: value }, t: { key: ms when set } }: only what the player chose
  let st = read();
  function read() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!s || typeof s !== 'object' || !s.v) {
      s = { v: {}, t: {} };
      try {   // the home screen's settings from before there was one store for everything
        const old = JSON.parse(localStorage.getItem('rg-home-settings') || 'null') || {};
        for (const k of ['theme', 'clips', 'badges']) if (valid(k, old[k])) { s.v[k] = old[k]; s.t[k] = 1; }
      } catch (e) {}
    }
    s.t = s.t || {};
    for (const k of Object.keys(s.v)) if (!valid(k, s.v[k])) { delete s.v[k]; delete s.t[k]; }
    return s;
  }
  function write() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

  const subs = new Map();   // key or '*' -> Set(fn)
  function emit(keys, from) {
    for (const k of keys) {
      const v = get(k);
      for (const f of [...(subs.get(k) || []), ...(subs.get('*') || [])]) { try { f(v, k, from); } catch (e) { console.error(e); } }
    }
  }

  function get(k) { return Object.prototype.hasOwnProperty.call(st.v, k) ? st.v[k] : DEFAULTS[k]; }
  function all() { const o = { ...DEFAULTS }; for (const k of Object.keys(st.v)) o[k] = st.v[k]; return o; }
  // set('volume', 0.5) or set({ volume: 0.5, muted: false }). Unknown keys and bad values are ignored.
  function set(k, v) {
    const pairs = typeof k === 'object' && k ? Object.entries(k) : [[k, v]];
    const changed = [];
    for (const [key, val] of pairs) {
      if (!valid(key, val) || (get(key) === val && st.v[key] !== undefined)) continue;
      st.v[key] = val; st.t[key] = Date.now(); changed.push(key);
    }
    if (changed.length) { write(); emit(changed, 'here'); }
    return changed.length > 0;
  }
  function isSet(k) { return Object.prototype.hasOwnProperty.call(st.v, k); }
  function on(k, fn) {
    if (!subs.has(k)) subs.set(k, new Set());
    subs.get(k).add(fn);
    return () => subs.get(k).delete(fn);
  }
  // The name to show online: the one set here, else the signed-in account's, else ''.
  function playerName() {
    const n = get('name');
    if (n) return n;
    try { const a = JSON.parse(localStorage.getItem('rg-account')); if (a && a.name) return a.name; } catch (e) {}
    return '';
  }
  // For syncing (libs/account on the home screen): take another copy's choices; for each key the newer one wins.
  // Returns the keys where this copy is newer (to send back), or null.
  function merge(remote) {
    const rv = (remote && remote.v) || {}, rt = (remote && remote.t) || {}, changed = [], ours = {};
    for (const k of Object.keys(rv)) {
      if (!valid(k, rv[k])) continue;
      if (!isSet(k) || (+rt[k] || 0) > (+st.t[k] || 0)) { if (st.v[k] !== rv[k]) changed.push(k); st.v[k] = rv[k]; st.t[k] = +rt[k] || 0; }
    }
    for (const k of Object.keys(st.v)) if (!(k in rv) || (+st.t[k] || 0) > (+rt[k] || 0)) ours[k] = [st.v[k], st.t[k] || 0];
    if (changed.length) { write(); emit(changed, 'sync'); }
    return Object.keys(ours).length ? ours : null;
  }
  function stored() { return JSON.parse(JSON.stringify(st)); }

  // another tab (or a game in another tab) changed something
  try {
    root.addEventListener('storage', (e) => {
      if (e.key !== KEY) return;
      const before = all(); st = read(); const after = all();
      emit(Object.keys(after).filter((k) => before[k] !== after[k]), 'tab');
    });
  } catch (e) {}

  root.RGSettings = { get, all, set, isSet, on, playerName, merge, stored, DEFAULTS, KEYS: Object.keys(SPEC), valid };
})(typeof window !== 'undefined' ? window : globalThis);
