/* What the site's home screen and this game share: saved islands kept on the player's account (libs/account), and open
   islands on its list of rooms (libs/netroom). The settings every game shares are read in core.js. A page without those
   libraries, or a player who isn't signed in, just doesn't have them. */
'use strict';
const Cloud = {
  game: 'Last Low Tide', every: 45000, at: 0, timer: 0, on() { const A = window.RGAccount; try { return !!(A && A.configured && A.configured() && A.current() && A.saves); } catch (e) { return false; } },
  // both saved islands, when any of them came to an end, and what is kept from one island to the next
  pack() { const o = { v: 1, gone: store.get('gone', {}), log: { pages: Pages.got, feats: Feats.got, wins: store.get('wins2', null), nights: store.get('nights', 0) } }; for (const k of ['save', 'coop']) { const s = store.get(k, null); if (s) o[k] = s; } if (JSON.stringify(o).length > 190000) delete o.coop; return o; },
  // sends it now and then while you play, and at once when it matters
  push(now) { if (!this.on()) return; clearTimeout(this.timer); this.timer = 0; const wait = now ? 0 : this.at + this.every - Date.now(); if (wait > 0) { this.timer = setTimeout(() => this.push(true), wait); return; } this.at = Date.now(); try { Promise.resolve(window.RGAccount.saves.save(this.game, this.pack())).catch(() => {}); } catch (e) {} },
  // an island is over: it must not come back from the other copy
  end(slot) { store.del(slot); store.set('gone', Object.assign(store.get('gone', {}), { [slot]: Date.now() })); this.push(true); },
  // takes whatever is newer on the account than in this browser. true if a saved island changed
  take(o) {
    if (!o || typeof o !== 'object') return false; let news = false; const gone = store.get('gone', {}), theirs = o.gone || {};
    for (const k of ['save', 'coop']) { const mine = store.get(k, null), t = mine && mine.at || 0, s = readable(o[k]); if (theirs[k] > (gone[k] || 0)) { gone[k] = theirs[k]; if (mine && t < theirs[k]) { store.del(k); news = true; } } if (s && (s.at || 0) > t && (s.at || 0) > (gone[k] || 0)) { store.set(k, s); news = true; } } store.set('gone', gone);
    const L = o.log || {}; for (const [got, more, key] of [[Pages.got, L.pages, 'pages'], [Feats.got, L.feats, 'feats']]) { let n = 0; for (const id in more || {}) if (!got[id]) { got[id] = 1; n++; } if (n) store.set(key, got); } const w = store.get('wins2', null); if (L.wins && (!w || L.wins.day < w.day)) store.set('wins2', L.wins); if (L.nights > store.get('nights', 0)) store.set('nights', L.nights); return news;
  },
  async pull() { if (!this.on()) return; try { const r = await window.RGAccount.saves.load(this.game); if (r && G.state === 'title') { this.take(r.data); if (UI.at === 'title') UI.title(); } if (!r || !r.data || ['save', 'coop'].some(k => ((store.get(k, null) || {}).at || 0) > ((r.data[k] || {}).at || 0))) this.push(true); } catch (e) {} },
  init() { this.pull(); try { if (window.RGAccount && window.RGAccount.onChange) window.RGAccount.onChange(() => { if (G.state === 'title') this.pull(); }); } catch (e) {} document.addEventListener('visibilitychange', () => { if (document.hidden && this.timer) this.push(true); }); }
};
const Rooms = {
  entry: null, has: typeof NetRoom !== 'undefined' && !!NetRoom.list,
  // listed: does the one keeping the island want strangers to see it? The host's screen asks this once a second (net.js)
  sync() {
    if (!this.has) return; const show = Net.on && Net.host && Net.listed && Net.list.length < SEATS && Net.phase !== 'intro'; if (!show) { if (this.entry) { this.entry.remove(); this.entry = null; } return; }
    const o = { app: 'last-low-tide', code: Net.code, host: P.name, players: Net.list.length, game: 'coop', title: '' }; if (this.entry && this.code === Net.code) this.entry.set(o); else { if (this.entry) this.entry.remove(); this.code = Net.code; this.entry = NetRoom.list(o); }
  },
  // friends who are signed in can follow you to the island you are on
  here(code) { if (typeof NetRoom !== 'undefined' && NetRoom.inRoom) NetRoom.inRoom(code ? NetRoom.linkTo(code, 'coop') : null); },
  // the page was opened by a Join button: straight to that island
  follow() { const j = typeof NetRoom !== 'undefined' && NetRoom.joinLink ? NetRoom.joinLink() : null; if (!j || !j.code) return false; try { const q = new URLSearchParams(location.search); q.delete('join'); q.delete('game'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '')); } catch (e) {} UI.named(); Net.join(j.code); return true; },
  box: () => Rooms.has ? `<label class="tick"><input type="checkbox" data-listed ${Net.listed ? 'checked' : ''}>Show it on the home screen, so that anyone can join</label>` : ''
};
document.addEventListener('change', e => { if (!('listed' in e.target.dataset)) return; Net.listed = e.target.checked; store.set(Net.fresh ? 'listed' : 'listedOwn', Net.listed); Rooms.sync(); });
