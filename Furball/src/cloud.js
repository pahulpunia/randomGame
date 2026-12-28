/* For players signed in on the home screen (libs/account): aces beaten, totals and choices follow them to every device. Nothing here is
   needed to play; when the account can't be reached, the copy in this browser is what counts. */
'use strict';
const Cloud = {
  KEYS: ['aces', 'stats', 'last', 'taught'], wait: 0,
  who() { try { return window.RGAccount && RGAccount.configured() && RGAccount.current(); } catch (e) { return null; } },
  // something worth keeping changed: save it a little later, all at once
  touch(k) { if (!this.KEYS.includes(k) || !this.who()) return; clearTimeout(this.wait); this.wait = setTimeout(() => { const d = {}; for (const k of this.KEYS) { const v = store.get(k); if (v !== undefined) d[k] = v; } RGAccount.saves.save('Furball', d).catch(() => {}); }, 2500); },
  // progress only ever adds up: an ace beaten anywhere stays beaten
  async load() {
    if (!this.who()) return false; let s = null; try { await RGAccount.ready(); s = await RGAccount.saves.load('Furball'); } catch (e) { return false; } if (!s || !s.data) { this.touch('last'); return false; } const d = s.data, most = (k) => { const a = store.get(k, {}), b = d[k] || {}, o = { ...b }; for (const q in a) o[q] = Math.max(a[q] || 0, b[q] || 0); store.put(k, o); }; most('aces'); most('stats'); if (Array.isArray(d.taught)) { for (const t of d.taught) Hints.done.add(t); store.put('taught', [...Hints.done]); } if (d.last && !store.get('last')) { store.put('last', d.last); Object.assign(UI.set, d.last); } if (UI.page === 'title' || UI.page === 'duel') UI.show(UI.page, true); return true;
  }
};
