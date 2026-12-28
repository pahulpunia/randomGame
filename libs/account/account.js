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
    return info(user);
  }

  async function signIn(name, pass) {
    name = String(name || '').trim();
    if (!name || !pass) throw fail('rg/empty');
    await init();
    const cred = await A.signInWithEmailAndPassword(auth, emailOf(name), pass);
    user = cred.user; emit();
    return info(user);
  }

  async function signOut() {
    await init();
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
  // before(): runs once the password is right, while still signed in (e.g. to delete the player's saved data)
  async function deleteAccount(pass, before) {
    await init(); await reauth(pass);
    if (before) { try { await before(); } catch (e) { console.warn(e); } }
    await A.deleteUser(user);
    user = null; emit();
  }

  // A message a player can act on. where: 'pass' when only a password was asked for (change / delete).
  function niceError(e, where) {
    const c = String((e && e.code) || '');
    const has = (...k) => k.some((x) => c.includes(x));
    if (has('rg/not-configured')) return 'Accounts are coming soon.';
    if (has('rg/bad-name')) return 'Usernames are 3–16 letters, numbers or _.';
    if (has('rg/empty')) return where === 'pass' ? 'Type your password.' : 'Type your username and password.';
    if (has('rg/mismatch')) return 'The two passwords don’t match.';
    if (has('rg/signed-out')) return 'You’re signed out. Sign in again.';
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
    app: null, auth: null                          // set once ready
  };
  root.RGAccount = api;
})(typeof window !== 'undefined' ? window : globalThis);
