/* libs/account: one sign-in for every page on this site (Firebase Authentication, username + password).
   Plain script, sets window.RGAccount. The Firebase SDK is only downloaded when it's needed (someone opens the
   account panel, or a page asks for the signed-in player), from Google's CDN.

   Every page on pahulpunia.github.io/randomGame shares the sign-in: sign in on the home screen and a game that
   uses this file sees the same player. See README.md for the API.

   Usernames: 3-16 letters, numbers or _. Behind the scenes a username is the email "<name>@players.randomgame.app"
   (never sent anything), so a forgotten password can't be reset by email.                                     */
(function (root) {
  'use strict';
  const VERSION = '13.5.1';
  const BASE = 'https://www.gstatic.com/firebasejs/' + VERSION + '/';
  const DOMAIN = 'players.randomgame.app';
  const NAME_RE = /^[A-Za-z0-9_]{3,16}$/;
  const CACHE = 'rg-account';            // { uid, name } of whoever is signed in on this device (instant display, games)

  const emailOf = (n) => String(n).trim().toLowerCase() + '@' + DOMAIN;
  const nameOf = (u) => (u && (u.displayName || String(u.email || '').split('@')[0])) || '';
  const info = (u) => (u ? { uid: u.uid, name: nameOf(u) } : null);
  const fail = (code) => Object.assign(new Error(code), { code });

  let A = null, app = null, auth = null, ready = null, user = null, creating = false;
  const subs = new Set();

  function config() { const c = root.RG_FIREBASE_CONFIG; return c && c.apiKey ? c : null; }
  function cached() {
    try { const v = JSON.parse(localStorage.getItem(CACHE)); return v && v.uid && v.name ? v : null; } catch (e) { return null; }
  }
  function current() { return ready && auth ? info(user) : cached(); }
  function emit() {
    const u = info(user);
    try { if (u) localStorage.setItem(CACHE, JSON.stringify(u)); else localStorage.removeItem(CACHE); } catch (e) {}
    subs.forEach((f) => { try { f(u); } catch (e) { console.error(e); } });
  }
  // another tab signed in or out before Firebase started here: pass it on from the cache
  try {
    root.addEventListener('storage', (e) => { if (e.key === CACHE && !auth) { const u = cached(); subs.forEach((f) => { try { f(u); } catch (er) {} }); } });
  } catch (e) {}

  // Start Firebase and find out who's signed in. Resolves to { uid, name } or null.
  function init() {
    if (ready) return ready;
    const c = config();
    if (!c) return Promise.reject(fail('rg/not-configured'));
    ready = (async () => {
      const [fa, fb] = await Promise.all([import(BASE + 'firebase-app.js'), import(BASE + 'firebase-auth.js')]);
      A = fb;
      app = fa.getApps().length ? fa.getApp() : fa.initializeApp(c);
      auth = fb.getAuth(app);
      let emu = null; try { emu = localStorage.getItem('rg-account:emulator'); } catch (e) {}   // tests only
      if (emu) fb.connectAuthEmulator(auth, emu, { disableWarnings: true });
      await new Promise((res) => { const off = fb.onAuthStateChanged(auth, (u) => { off(); user = u; res(); }); });
      fb.onAuthStateChanged(auth, (u) => {
        const was = user ? user.uid : null;
        user = u;
        if (!creating && (u ? u.uid : null) !== was) emit();
      });
      emit();
      api.app = app; api.auth = auth;
      if (user) profile().catch(() => {});
      return info(user);
    })();
    ready.catch(() => { ready = null; });
    return ready;
  }

  async function signUp(name, pass) {
    name = String(name || '').trim();
    if (!NAME_RE.test(name)) throw fail('rg/bad-name');
    if (!pass) throw fail('rg/empty');
    await init();
    creating = true;
    try {
      const cred = await A.createUserWithEmailAndPassword(auth, emailOf(name), pass);
      try { await A.updateProfile(cred.user, { displayName: name }); } catch (e) {}   // else the name shows in lower case
      user = cred.user;
    } finally { creating = false; }
    emit();
    profile().catch(() => {});
    return info(user);
  }

  async function signIn(name, pass) {
    name = String(name || '').trim();
    if (!name || !pass) throw fail('rg/empty');
    await init();
    const cred = await A.signInWithEmailAndPassword(auth, emailOf(name), pass);
    user = cred.user; emit();
    profile().catch(() => {});
    return info(user);
  }

  async function signOut() {
    await init();
    await presenceStop(true);
    await A.signOut(auth);
    user = null; emit();
  }

  async function reauth(pass) {
    if (!user) throw fail('rg/signed-out');
    if (!pass) throw fail('rg/empty');
    await A.reauthenticateWithCredential(user, A.EmailAuthProvider.credential(user.email, pass));
  }
  async function changePassword(oldPass, newPass) {
    await init(); await reauth(oldPass);
    if (!newPass) throw fail('rg/empty');
    await A.updatePassword(user, newPass);
  }
  // Everything the account keeps goes with it: settings, saves, name, friends (and its place in theirs), requests.
  // before(): runs once the password is right, while still signed in.
  async function deleteAccount(pass, before) {
    await init(); await reauth(pass);
    if (before) { try { await before(); } catch (e) { console.warn(e); } }
    try { await wipe(); } catch (e) { console.warn('Account data:', e); }
    await A.deleteUser(user);
    user = null; emit();
  }

  // ---- The project's Realtime Database (config.databaseURL), as the signed-in player, through its REST API (no SDK)
  const dbBase = () => String((config() || {}).databaseURL || '').replace(/\/+$/, '');
  const SV = { '.sv': 'timestamp' };
  const keyOf = (s) => String(s).replace(/[.#$\[\]\/]/g, '_').slice(0, 40);
  async function db(method, path, body) {
    if (!dbBase()) throw fail('rg/no-database');
    await init();
    if (!user) throw fail('rg/signed-out');
    const tok = await user.getIdToken();
    const json = body === undefined ? undefined : JSON.stringify(body);
    const res = await fetch(`${dbBase()}/${path}.json?auth=${encodeURIComponent(tok)}${method === 'GET' ? '' : '&print=silent'}`,
      { method, body: json, keepalive: method !== 'GET' && (!json || json.length < 60000) });
    if (!res.ok) { const j = await res.json().catch(() => ({})); throw Object.assign(new Error(j.error || 'HTTP ' + res.status), { code: 'rg/db-' + res.status }); }
    return method === 'GET' ? res.json() : null;
  }
  const me = () => (user ? user.uid : null);
  const lowerName = () => String((user && user.email) || '').split('@')[0];

  // names/<username> = uid (so friends can find you) and profiles/<uid> = { n: name as typed }
  async function profile() {
    if (!user || !dbBase()) return;
    const k = 'rg-account:profile:' + user.uid, n = nameOf(user);
    try { if (localStorage.getItem(k) === n) return; } catch (e) {}
    await db('PATCH', '', { ['names/' + lowerName()]: user.uid, ['profiles/' + user.uid + '/n']: n });
    try { localStorage.setItem(k, n); } catch (e) {}
  }

  async function wipe() {
    if (!user || !dbBase()) return;
    const uid = user.uid;
    const [fr, rq] = await Promise.all([db('GET', 'friends/' + uid).catch(() => null), db('GET', 'requests/' + uid).catch(() => null)]);
    const gone = { ['users/' + uid]: null, ['names/' + lowerName()]: null, ['profiles/' + uid]: null, ['presence/' + uid]: null };
    for (const f of Object.keys(fr || {})) { gone[`friends/${uid}/${f}`] = null; gone[`friends/${f}/${uid}`] = null; }
    for (const f of Object.keys(rq || {})) gone[`requests/${uid}/${f}`] = null;
    presenceStop();
    await db('PATCH', '', gone);
    try { localStorage.removeItem('rg-account:profile:' + uid); } catch (e) {}
  }

  // Saved games: users/<uid>/saves/<game> = { d: JSON text (up to 200 KB), t }, and saveIndex/<game> = t for the list
  const saves = {
    async load(game) {
      const v = await db('GET', `users/${me()}/saves/${keyOf(game)}`);
      if (!v || typeof v.d !== 'string') return null;
      try { return { data: JSON.parse(v.d), t: v.t || 0 }; } catch (e) { return null; }
    },
    async save(game, data) {
      const d = JSON.stringify(data === undefined ? null : data);
      if (d.length > 200000) throw fail('rg/too-big');
      const k = keyOf(game);
      await db('PATCH', `users/${me()}`, { [`saves/${k}`]: { d, t: SV }, [`saveIndex/${k}`]: SV });
    },
    async list() {   // [{ game, t }], newest first
      const v = (await db('GET', `users/${me()}/saveIndex`)) || {};
      return Object.entries(v).map(([game, t]) => ({ game, t })).sort((a, b) => b.t - a.t);
    },
    async remove(game) { const k = keyOf(game); await db('PATCH', `users/${me()}`, { [`saves/${k}`]: null, [`saveIndex/${k}`]: null }); }
  };

  // Friends: requests/<to>/<from> = { n, t }; friends/<uid>/<friend> = true on both sides once accepted
  const friends = {
    async request(name) {
      name = String(name || '').trim();
      if (!NAME_RE.test(name)) throw fail('rg/bad-name');
      const uid = await db('GET', 'names/' + name.toLowerCase());
      if (!uid) throw fail('rg/no-player');
      if (uid === me()) throw fail('rg/self');
      const mine = (await db('GET', 'friends/' + me())) || {};
      if (mine[uid]) throw fail('rg/already-friends');
      const theirs = (await db('GET', 'requests/' + me())) || {};
      if (theirs[uid]) { await friends.accept(uid); return 'friends'; }   // they asked first
      await db('PUT', `requests/${uid}/${me()}`, { n: nameOf(user), t: SV });
      return 'sent';
    },
    async requests() {   // [{ uid, name, t }] people asking you
      const v = (await db('GET', 'requests/' + me())) || {};
      return Object.entries(v).map(([uid, r]) => ({ uid, name: (r && r.n) || '?', t: (r && r.t) || 0 })).sort((a, b) => b.t - a.t);
    },
    accept: (uid) => db('PATCH', '', { [`friends/${me()}/${uid}`]: true, [`friends/${uid}/${me()}`]: true, [`requests/${me()}/${uid}`]: null }),
    decline: (uid) => db('DELETE', `requests/${me()}/${uid}`),
    remove: (uid) => db('PATCH', '', { [`friends/${me()}/${uid}`]: null, [`friends/${uid}/${me()}`]: null }),
    async list() {   // [{ uid, name, online, game, room, t }]: game = the folder they're in ('' = home screen)
      const v = (await db('GET', 'friends/' + me())) || {};
      const now = Date.now();
      const out = await Promise.all(Object.keys(v).map(async (uid) => {
        const [p, pr] = await Promise.all([db('GET', `profiles/${uid}`).catch(() => null), db('GET', `presence/${uid}`).catch(() => null)]);
        const t = (pr && pr.t) || 0;
        return { uid, name: (p && p.n) || '?', t, online: now - t < 150000, game: pr && typeof pr.g === 'string' ? pr.g : null, room: (pr && pr.r) || null };
      }));
      return out.sort((a, b) => (b.online - a.online) || a.name.localeCompare(b.name));
    }
  };

  // Online: presence/<uid> = { g: the game folder you're in ('' = home screen), r: a link into your room, t }, every minute
  let pres = null, presTimer = null;
  function beat() { if (pres && user && dbBase()) db('PUT', 'presence/' + user.uid, Object.assign({ g: pres.g, t: SV }, pres.r ? { r: pres.r } : {})).catch(() => {}); }
  function presenceStart(g) {
    pres = { g: String(g || '').slice(0, 80), r: (pres && pres.r) || null };
    init().then(() => { beat(); clearInterval(presTimer); presTimer = setInterval(beat, 60000); }).catch(() => {});
  }
  function presenceStop(now) {
    clearInterval(presTimer); presTimer = null;
    const was = pres; pres = null;
    if (was && user && dbBase()) return db('DELETE', 'presence/' + user.uid).catch(() => {});
  }
  try {
    root.addEventListener('pagehide', () => { if (pres) presenceStop(); });
    // NetRoom says which room this page is in (a link friends can join through)
    root.addEventListener('netroom:room', (e) => { if (!pres) return; pres.r = (e.detail && e.detail.link) ? String(e.detail.link).slice(0, 200) : null; beat(); });
  } catch (e) {}

  // A message a player can act on. where: 'pass' when only a password was asked for (change / delete).
  function niceError(e, where) {
    const c = String((e && e.code) || '');
    const has = (...k) => k.some((x) => c.includes(x));
    if (has('rg/not-configured')) return 'Accounts are coming soon.';
    if (has('rg/bad-name')) return 'Usernames are 3–16 letters, numbers or _.';
    if (has('rg/empty')) return where === 'pass' ? 'Type your password.' : 'Type your username and password.';
    if (has('rg/mismatch')) return 'The two passwords don’t match.';
    if (has('rg/signed-out')) return 'You’re signed out. Sign in again.';
    if (has('rg/no-player')) return 'Nobody has that username.';
    if (has('rg/self')) return 'That’s you!';
    if (has('rg/already-friends')) return 'You’re already friends.';
    if (has('rg/too-big')) return 'That save is too big to keep on your account.';
    if (has('rg/no-database')) return 'Saving to your account isn’t set up yet.';
    if (has('rg/db-401') || /Permission denied/i.test((e && e.message) || '')) return 'Your account’s database said no (are its rules in?).';
    if (has('invalid-credential', 'wrong-password', 'user-not-found', 'invalid-email', 'invalid-login'))
      return where === 'pass' ? 'Wrong password.' : 'Wrong username or password.';
    if (has('email-already-in-use')) return 'That username is taken.';
    if (has('weak-password', 'password-does-not-meet')) return 'Passwords need at least 6 characters.';
    if (has('too-many-requests')) return 'Too many tries. Wait a minute and try again.';
    if (has('requires-recent-login')) return 'Sign out and back in, then try again.';
    if (has('user-disabled')) return 'This account has been turned off.';
    if (has('operation-not-allowed')) return 'Username sign-in isn’t turned on in Firebase yet (Authentication → Sign-in method → Email/Password).';
    if (has('unauthorized-domain')) return 'This website isn’t allowed yet: add it in Firebase → Authentication → Settings → Authorized domains.';
    if (has('api-key', 'invalid-app', 'app-not-authorized', 'configuration-not-found')) return 'Accounts aren’t set up right yet.';
    if (has('network') || /Failed to fetch|import|dynamically imported|Load failed|NetworkError/i.test((e && e.message) || ''))
      return 'Can’t reach the account server. Check your internet.';
    return 'Something went wrong (' + (c || (e && e.message) || 'unknown') + ').';
  }

  const api = {
    VERSION, NAME_RE,
    configured: () => !!config(),
    ready: init,                                   // Promise<{ uid, name } | null>
    current,                                       // { uid, name } | null (from this device's cache until ready)
    cached,
    onChange(fn) { subs.add(fn); return () => subs.delete(fn); },   // fn({ uid, name } | null)
    signUp, signIn, signOut, changePassword, deleteAccount, niceError,
    // the same Firebase SDK version for anything else a page needs: const { getFirestore } = await RGAccount.sdk('firestore')
    sdk: (name) => import(BASE + 'firebase-' + name + '.js'),
    token: async () => { await init(); return user ? user.getIdToken() : null; },
    db,                                            // db('GET' | 'PUT' | 'PATCH' | 'DELETE', 'path', body): the database as this player
    saves, friends,
    presence: { start: presenceStart, stop: presenceStop },
    app: null, auth: null                          // set once ready
  };
  root.RGAccount = api;
})(typeof window !== 'undefined' ? window : globalThis);
