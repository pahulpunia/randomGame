/* ===== Outlier: give the answer nobody else would ===== */
(() => {
  const SECONDS = 30, PER_DAY = 7;
  const TIERS = [
    { name: 'Obvious', pts: 10, emoji: '⬜', color: '#c9d3df' },
    { name: 'Popular', pts: 25, emoji: '🟦', color: '#7fb6ff' },
    { name: 'Solid', pts: 50, emoji: '🟩', color: '#62d394' },
    { name: 'Uncommon', pts: 100, emoji: '🟨', color: '#ffd166' },
    { name: 'Rare', pts: 175, emoji: '🟧', color: '#ff9f55' },
    { name: 'Outlier', pts: 250, emoji: '🟪', color: '#c39bff' }
  ];
  // A rank counts toward a tier by share of the list, capped so huge lists still reward real deep cuts
  const CUTS = [0.05, 0.15, 0.32, 0.55, 0.8], ABS = [12, 35, 80, 160, 300];
  const cutsFor = (n) => CUTS.map((c, i) => Math.min(c * n, ABS[i]));
  const tierOf = (rank, n) => { const c = cutsFor(n); let t = 0; for (let i = 0; i < 5; i++) if (rank >= c[i]) t = i + 1; return t; };
  const MAX = PER_DAY * 250;
  const KEY = 'ol2:';

  /* ---------- text helpers ---------- */
  const strip = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ');
  const norm = (s) => strip(s).replace(/[^a-z0-9]/g, '');
  const tokenize = (s) => strip(s).replace(/['’`.]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
  const STOP = new Set('a an the and or of in on at to for with my your his her its our their is are was it this that i im me you we they he she some any very really like just one kind type sort'.split(' '));
  const CONJ = new Set(['and', 'or', 'plus', 'also', 'then', 'nor']);
  function variants(k) {
    const v = [k];
    if (k.endsWith('ies') && k.length > 4) v.push(k.slice(0, -3) + 'y');
    if (k.endsWith('es') && k.length > 3) v.push(k.slice(0, -2));
    if (k.endsWith('s') && k.length > 3) v.push(k.slice(0, -1));
    v.push(k + 's', k + 'es');
    if (k.endsWith('y')) v.push(k.slice(0, -1) + 'ies');
    return v;
  }
  const look = (map, k) => { for (const v of variants(k)) { const r = map.get(v); if (r !== undefined) return r; } return undefined; };
  // optimal string alignment distance (typos, missing letters and swapped neighbours), bailing out past `max`
  function osa(a, b, max) {
    const n = a.length, m = b.length;
    if (Math.abs(n - m) > max) return max + 1;
    let p2 = null, p1 = new Array(m + 1);
    for (let j = 0; j <= m; j++) p1[j] = j;
    for (let i = 1; i <= n; i++) {
      const cur = new Array(m + 1); cur[0] = i; let low = i;
      for (let j = 1; j <= m; j++) {
        let v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        cur[j] = v; if (v < low) low = v;
      }
      if (low > max) return max + 1;
      p2 = p1; p1 = cur;
    }
    return p1[m];
  }
  const maxTypos = (n) => n >= 11 ? 3 : n >= 7 ? 2 : n >= 4 ? 1 : 0;

  /* ---------- the answer database (packed, unpacked on first use) ---------- */
  let DB = null, DBP = null;
  function decodeList(s) {
    const out = [];
    for (const t of s.split(',')) {
      const plus = t.indexOf('+');
      if (plus < 0) { out.push(parseInt(t, 36)); continue; }
      const a = parseInt(t.slice(0, plus), 36), n = parseInt(t.slice(plus + 1), 36);
      for (let x = 0; x <= n; x++) out.push(a + x);
    }
    return out;
  }
  function loadDB() {
    if (DB) return Promise.resolve(DB);
    if (!DBP) DBP = (async () => {
      if (!window.DecompressionStream || !window.Blob || !Blob.prototype.stream) throw new Error('This browser is too old for Outlier');
      const s = atob(OUTLIER_DATA); const bin = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) bin[i] = s.charCodeAt(i);
      const text = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
      const d = JSON.parse(text);
      const lists = {};
      for (const k in d.lists) lists[k] = decodeList(d.lists[k]);
      DB = { pool: d.pool.split('\n'), lists, prompts: d.prompts, cont: d.cont, parsed: [], mem: {}, idx: {}, global: null };
      return DB;
    })();
    DBP.catch(() => { DBP = null; });
    return DBP;
  }
  function entry(i) {
    let e = DB.parsed[i];
    if (!e) {
      const [names, ...tags] = DB.pool[i].split('#');
      const al = names.split('|').map(n => n[0] === '~' ? { k: norm(n.slice(1)), amb: true } : { k: norm(n), amb: false }).filter(a => a.k);
      const show = names.split('|')[0];
      e = DB.parsed[i] = { show, tags, al, first: norm(show) };
    }
    return e;
  }
  function members(pi) {
    if (DB.mem[pi]) return DB.mem[pi];
    const p = DB.prompts[pi];
    const out = DB.lists[p.l].filter(i => {
      const e = entry(i), n = e.first, t0 = e.tags[0] || '';
      if (p.t && !e.tags.includes(p.t)) return false;
      if (p.s && !n.startsWith(p.s)) return false;
      if (p.e && !n.endsWith(p.e)) return false;
      if (p.w && e.show.trim().split(/\s+/).length < p.w) return false;
      if (p.cc && !(t0 === p.cc || t0.startsWith(p.cc + '-'))) return false;
      if (p.ct && DB.cont[t0.slice(0, 2)] !== p.ct) return false;
      return true;
    });
    return (DB.mem[pi] = out);
  }
  function indexOf(arr) {
    const all = new Map(), strict = new Map(), keys = [];
    arr.forEach((pi, rank) => {
      for (const a of entry(pi).al) {
        if (!all.has(a.k)) all.set(a.k, rank);
        if (!a.amb && !strict.has(a.k)) strict.set(a.k, rank);
        keys.push(a.k, rank, a.amb ? 1 : 0);
      }
    });
    return { all, strict, keys, arr };
  }
  const memIndex = (pi) => DB.idx['p' + pi] || (DB.idx['p' + pi] = indexOf(members(pi)));
  const listIndex = (l) => DB.idx['l' + l] || (DB.idx['l' + l] = indexOf(DB.lists[l]));
  function globalIndex() {
    if (!DB.global) {
      const used = new Set(); for (const k in DB.lists) for (const i of DB.lists[k]) used.add(i);
      DB.global = indexOf([...used]);
    }
    return DB.global;
  }

  /* ---------- judging an answer ---------- */
  function judge(pi, input) {
    const p = DB.prompts[pi];
    let toks = tokenize(input);
    if (toks.length > 1 && (toks[0] === 'a' || toks[0] === 'an' || toks[0] === 'the')) toks = toks.slice(1);
    if (!toks.length) return { kind: 'empty' };
    const whole = toks.join('');
    const mem = members(pi), M = memIndex(pi), B = listIndex(p.l), G = globalIndex();
    const ok = (rank, extra) => { const tier = tierOf(rank, mem.length); return Object.assign({ kind: 'ok', rank, tier, pts: TIERS[tier].pts, show: entry(mem[rank]).show }, extra); };
    const showAt = (I, r) => entry(I.arr[r]).show;
    // 1. exactly an answer
    let r = look(M.all, whole);
    if (r !== undefined) return ok(r, {});
    // 2. a real thing, just not one that fits
    r = look(B.all, whole); if (r !== undefined) return { kind: 'nofit', show: showAt(B, r) };
    r = look(G.all, whole); if (r !== undefined) return { kind: 'nofit', show: showAt(G, r) };
    // 3. an answer hiding among extra words ("Japanese yen" -> Yen)
    const spans = [];
    let pending = null;
    if (toks.length > 1) {
      for (let i = 0; i < toks.length; i++) for (let j = i; j < Math.min(toks.length, i + 5); j++) {
        if (i === 0 && j === toks.length - 1) continue;
        const part = toks.slice(i, j + 1);
        if (part.every(t => STOP.has(t))) continue;
        const k = part.join('');
        if (k.length < 3) continue;
        spans.push({ i, j, k });
      }
      const mine = [], other = [];
      for (const s of spans) {
        let x = look(M.strict, s.k);
        if (x !== undefined) { mine.push(Object.assign({ rank: x }, s)); continue; }
        x = look(B.strict, s.k); if (x !== undefined) { other.push(Object.assign({ show: showAt(B, x) }, s)); continue; }
        x = look(G.strict, s.k); if (x !== undefined) other.push(Object.assign({ show: showAt(G, x) }, s));
      }
      const byLen = (a, b) => b.k.length - a.k.length || a.i - b.i;
      mine.sort(byLen); other.sort(byLen);
      if (mine.length) {
        const best = mine[0];
        // a longer known thing wrapped around it wins: "polar bear" is not just "bear"
        const cover = other.find(o => o.i <= best.i && o.j >= best.j && o.k.length > best.k.length);
        if (cover) return { kind: 'nofit', show: cover.show };
        const others = new Set(mine.filter(h => (h.j < best.i || h.i > best.j) && h.rank !== best.rank).map(h => h.rank));
        if (others.size && toks.some(t => CONJ.has(t))) return { kind: 'multi' };
        return ok(best.rank, { partial: true });
      }
      if (other.length) pending = other[0].show;
    }
    // a real word that just isn't an answer shouldn't be "corrected" into one ("beer" is not "bear")
    const realWord = toks.length === 1 && typeof inDict === 'function' && inDict(whole);
    // 4. close misspellings: "Did you mean ...?"
    let best = null;
    const scan = (q, I, whole) => {
      const md = maxTypos(q.length); if (!md) return;
      const K = I.keys;
      for (let x = 0; x < K.length; x += 3) {
        const k = K[x];
        if (!whole && K[x + 2]) continue;
        if (Math.abs(k.length - q.length) > md) continue;
        const d = osa(q, k, md);
        if (d > md) continue;
        const rank = K[x + 1];
        if (!best || d < best.d || (d === best.d && (whole > best.whole || (whole === best.whole && rank < best.rank)))) best = { d, rank, whole };
      }
    };
    if (!realWord) scan(whole, M, 1);
    if (!best && toks.length > 1 && toks.length <= 5) for (const s of spans) if (s.k.length >= 5) scan(s.k, M, 0);
    if (best) return ok(best.rank, { fuzzy: true });
    if (pending) return { kind: 'nofit', show: pending };
    if (whole.length >= 5 && !realWord) {
      best = null; scan(whole, G, 1);
      if (best) return { kind: 'nofit', show: showAt(G, best.rank), fuzzy: true };
    }
    return { kind: 'unknown' };
  }

  /* ---------- which prompts each day gets: least-recently-used first, so nothing repeats for weeks ---------- */
  const GROUP_MAX = { animal: 2, food: 2, object: 2, mind: 2, plant: 2, science: 2, people: 2 };
  const GEO = new Set(['country', 'state', 'capital', 'city', 'geo2']);
  const SCHED = []; let LAST = null;
  function promptsFor(day) {
    if (!LAST) { const r0 = rng(hashStr('outlier-order')); LAST = DB.prompts.map(() => -1000 - r0() * 1000); }
    while (SCHED.length <= day) {
      const d = SCHED.length, r = rng(hashStr('outlier-day-' + d));
      const order = DB.prompts.map((_, i) => i).map(i => [i, LAST[i] + r() * 5]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
      const out = [], usedL = new Set(), gc = {};
      let geo = 0, letters = 0;
      for (const i of order) {
        const p = DB.prompts[i], isGeo = GEO.has(p.g);
        if (usedL.has(p.l) || (gc[p.g] || 0) >= (GROUP_MAX[p.g] || 1) || (isGeo && geo >= 3) || (p.letter && letters >= 3)) continue;
        out.push(i); usedL.add(p.l); gc[p.g] = (gc[p.g] || 0) + 1; if (isGeo) geo++; if (p.letter) letters++;
        if (out.length === PER_DAY) break;
      }
      out.forEach(i => { LAST[i] = d; });
      SCHED.push(shuffle(out, r));
    }
    return SCHED[day];
  }

  /* ---------- the ocean: a full-screen dive that follows your score ---------- */
  const DEEPEST = 10935; // Challenger Deep, in metres
  const depthOf = (pts) => Math.round(pts * DEEPEST / MAX);
  const ZONES = [[0, 'Sunlight zone'], [200, 'Twilight zone'], [1000, 'Midnight zone'], [4000, 'Abyssal zone'], [6000, 'Hadal zone']];
  const zoneOf = (m) => m < 1 ? 'At the surface' : ZONES.reduce((z, [d, n]) => (m >= d ? n : z), ZONES[0][1]);
  const LANDMARKS = [[40, '🤿', 'Scuba divers stop here'], [332, '🏊', 'Deepest scuba dive ever'], [2086, '🏔️', "Everest's peak, if it sat on the sea floor"], [2250, '🐋', 'Sperm whales hunt down here'],
    [3700, '〰️', 'Average ocean depth'], [3800, '🚢', 'The Titanic wreck'], [8000, '🐟', 'Snailfish have been filmed below here'], [DEEPEST, '🏁', 'Challenger Deep: the very bottom!']];
  const SUB_SVG = `<svg viewBox="0 0 86 48"><defs><linearGradient id="olBeam" x1="0" x2="1"><stop offset="0" stop-color="#fff4b8" stop-opacity=".8"/><stop offset="1" stop-color="#fff4b8" stop-opacity="0"/></linearGradient>
    <linearGradient id="olHull" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb070"/><stop offset=".55" stop-color="#ff8a3d"/><stop offset="1" stop-color="#e2672a"/></linearGradient></defs>
    <path class="beam" d="M76 27L196 -4v62z" fill="url(#olBeam)"/>
    <ellipse class="prop" cx="6" cy="27" rx="2.4" ry="9" fill="#4d5560"/><rect x="7" y="24" width="8" height="6" rx="1.5" fill="#4d5560"/>
    <path d="M16 20l-6-7h7l5 7z" fill="#e0682a"/>
    <rect x="13" y="15" width="64" height="25" rx="12.5" fill="url(#olHull)" stroke="#d45f24" stroke-width="1.4"/>
    <rect x="15" y="31" width="60" height="3.5" rx="1.7" fill="#18a39a" opacity=".85"/>
    <rect x="37" y="6" width="20" height="13" rx="4.5" fill="#ff8a3d" stroke="#d45f24" stroke-width="1.4"/>
    <path d="M51 6V1.5h7" stroke="#4d5560" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <g fill="#c6f1ff" stroke="#18a39a" stroke-width="2"><circle cx="31" cy="24.5" r="4.4"/><circle cx="47" cy="24.5" r="4.4"/><circle cx="63" cy="24.5" r="4.4"/></g>
    <g fill="#fff" opacity=".7"><circle cx="29.6" cy="23" r="1.2"/><circle cx="45.6" cy="23" r="1.2"/><circle cx="61.6" cy="23" r="1.2"/></g>
    <circle cx="77" cy="27" r="2.8" fill="#fff7c9"/></svg>`;
  const ART = {
    fish: '<svg viewBox="0 0 30 16"><path d="M3 8c5-7 14-7 19 0-5 7-14 7-19 0z" fill="#ffb347"/><path d="M21 8l8-6v12z" fill="#ff9f2e"/><circle cx="8" cy="7" r="1.4" fill="#203040"/></svg>',
    fish2: '<svg viewBox="0 0 30 16"><path d="M3 8c5-7 14-7 19 0-5 7-14 7-19 0z" fill="#8fe3ff"/><path d="M21 8l8-6v12z" fill="#6cd0f5"/><circle cx="8" cy="7" r="1.4" fill="#203040"/></svg>',
    turtle: '<svg viewBox="0 0 40 26"><ellipse cx="19" cy="13" rx="12" ry="8" fill="#3f9d6b"/><path d="M11 9l16 0M10 14h18M13 18h12" stroke="#2b7550" stroke-width="1.2"/><ellipse cx="34" cy="12" rx="4.5" ry="3.4" fill="#7cc89a"/><path d="M12 6l-6-4 2 6zM26 6l6-4-2 6zM12 20l-6 4 2-6zM26 20l6 4-2-6z" fill="#7cc89a"/><circle cx="35.5" cy="11" r=".9" fill="#1d2633"/></svg>',
    jelly: '<svg viewBox="0 0 24 32"><path d="M2 13a10 10 0 0 1 20 0z" fill="#ff9fd6" opacity=".85"/><path d="M5 13q2 8-1 15M9.5 13q1 9 0 17M14.5 13q-1 9 0 17M19 13q-3 8 1 15" stroke="#ffc2e6" stroke-width="1.4" fill="none" opacity=".75"/></svg>',
    angler: '<svg viewBox="0 0 44 30"><path d="M14 11Q14 2 6 4" stroke="#7d8ca3" stroke-width="1.3" fill="none"/><circle class="lure" cx="6" cy="4.5" r="3" fill="#b9fff5"/><path d="M6 16c4-9 20-10 28-2l8-5v14l-8-5c-8 8-24 7-28-2z" fill="#3c4a63"/><path d="M8 17l4-2 2 3 2-3 2 3 2-3" stroke="#e8eef7" stroke-width="1" fill="none"/><circle cx="16" cy="12" r="1.6" fill="#d8f6ff"/></svg>',
    whale: '<svg viewBox="0 0 80 28"><path d="M4 12c0-7 10-9 30-9 20 0 30 4 34 9l9-7-2 10 2 10-9-6c-4 5-14 7-34 7C14 26 4 20 4 12z" fill="#6f7f95"/><circle cx="16" cy="11" r="1.6" fill="#1d2633"/></svg>',
    squid: '<svg viewBox="0 0 26 40"><path d="M13 2c6 6 7 14 5 20H8C6 16 7 8 13 2z" fill="#e2574c"/><path d="M8.5 22q-2 9-5 15M11 22q-1 10-2 16M15 22q1 10 2 16M17.5 22q2 9 5 15" stroke="#e2574c" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="11" cy="17" r="1.4" fill="#fff"/><circle cx="15" cy="17" r="1.4" fill="#fff"/></svg>',
    snail: '<svg viewBox="0 0 40 18"><path d="M3 9c3-7 14-8 22-4 4 2 8 2 13-1-2 4-2 8 0 12-5-3-9-3-13-1-8 4-19 3-22-6z" fill="#e9dcef" opacity=".9"/><circle cx="9" cy="8" r="1.3" fill="#5b4a66"/></svg>',
    wreck: '<svg viewBox="0 0 120 40"><path d="M4 30l10-12h44l6 8h30l10-8h12l-6 22H8z" fill="#3a3330"/><rect x="26" y="6" width="9" height="12" fill="#4a403b"/><rect x="42" y="2" width="9" height="16" fill="#4a403b"/><path d="M60 26l8-14h4l-6 14z" fill="#2d2725"/><g fill="#6b5d55"><circle cx="20" cy="26" r="1.6"/><circle cx="30" cy="26" r="1.6"/><circle cx="40" cy="26" r="1.6"/><circle cx="50" cy="26" r="1.6"/><circle cx="82" cy="31" r="1.6"/><circle cx="92" cy="31" r="1.6"/></g></svg>'
  };
  const CREATURES = [[16, 'fish', 8, 1], [30, 'fish2', 62, 0], [55, 'fish', 30, 0], [95, 'turtle', 76, 1], [150, 'fish2', 18, 1], [240, 'jelly', 84, 0], [420, 'jelly', 12, 0], [700, 'fish2', 52, 1],
    [1200, 'angler', 70, 0], [1700, 'jelly', 30, 0], [2250, 'whale', 58, 1], [2900, 'squid', 14, 0], [4600, 'angler', 80, 1], [5600, 'squid', 40, 0], [7200, 'jelly', 70, 0], [8200, 'snail', 24, 0], [9600, 'angler', 64, 1], [10400, 'snail', 82, 0]];

  function makeOcean() {
    const PX = 0.34, SKY = 900, FLOOR = 120;
    const H = SKY + DEEPEST * PX + FLOOR;
    const y = (m) => SKY + m * PX;
    const pct = (m) => (y(m) / H * 100).toFixed(2) + '%';
    const el = h('div', { class: 'ol-ocean', 'aria-hidden': 'true' });
    const world = h('div', { class: 'ol-world', style: { height: H + 'px', background: `linear-gradient(to bottom, #3f9fe6 0%, #7cc6f4 ${((SKY - 520) / H * 100).toFixed(2)}%, #c9eeff ${((SKY - 30) / H * 100).toFixed(2)}%, #5cc6f0 ${pct(0)}, #2a96d6 ${pct(60)}, #1667a8 ${pct(200)}, #0c3f78 ${pct(1000)}, #06244d ${pct(2500)}, #041733 ${pct(4000)}, #030f24 ${pct(6000)}, #020814 ${pct(DEEPEST)}, #120d0a 100%)` } });
    world.append(h('div', { class: 'ol-sun', style: { top: (SKY - 330) + 'px' } }), h('div', { class: 'ol-cloud', style: { top: (SKY - 250) + 'px', left: '12%' } }), h('div', { class: 'ol-cloud', style: { top: (SKY - 190) + 'px', left: '64%', transform: 'scale(.75)' } }),
      h('div', { class: 'ol-cloud', style: { top: (SKY - 420) + 'px', left: '84%', transform: 'scale(.55)' } }), h('div', { class: 'ol-cloud', style: { top: (SKY - 560) + 'px', left: '34%', transform: 'scale(.9)' } }));
    const waves = h('div', { class: 'ol-waves', style: { top: (SKY - 16) + 'px' }, html: '<svg class="w1" viewBox="0 0 240 16" preserveAspectRatio="none"><path d="M0 9Q15 1 30 9T60 9T90 9T120 9T150 9T180 9T210 9T240 9V16H0z" fill="#7fd4f5" opacity=".75"/></svg><svg class="w2" viewBox="0 0 240 16" preserveAspectRatio="none"><path d="M0 10Q10 4 20 10T40 10T60 10T80 10T100 10T120 10T140 10T160 10T180 10T200 10T220 10T240 10V16H0z" fill="#5cc6f0"/></svg>' });
    world.appendChild(waves);
    const rays = h('div', { class: 'ol-rays', style: { top: y(0) + 'px' } });
    for (let i = 0; i < 7; i++) rays.appendChild(h('i', { style: { left: (6 + i * 14 + (i % 2) * 5) + '%', animationDelay: (-i * 1.7) + 's', width: (60 + (i % 3) * 30) + 'px' } }));
    world.appendChild(rays);
    for (let m = 500; m < DEEPEST; m += 500) world.appendChild(h('div', { class: 'ol-tick' + (m % 1000 ? '' : ' major'), style: { top: y(m) + 'px' } }, m % 1000 ? null : h('span', {}, m.toLocaleString() + ' m')));
    ZONES.slice(1).forEach(([m, name]) => world.appendChild(h('div', { class: 'ol-zone', style: { top: y(m) + 'px' } }, h('span', {}, name, h('em', {}, m.toLocaleString() + ' m')))));
    LANDMARKS.forEach(([m, icon, text]) => world.appendChild(h('div', { class: 'ol-mark', style: { top: y(m) + 'px' } }, h('span', {}, h('b', {}, icon), text, h('em', {}, m.toLocaleString() + ' m')))));
    world.appendChild(h('div', { class: 'ol-wreck', style: { top: (y(3800) - 30) + 'px' }, html: ART.wreck }));
    CREATURES.forEach(([m, kind, x, flip], i) => world.appendChild(h('div', { class: 'ol-crit ol-' + kind + (flip ? ' flip' : ''), style: { top: y(m) + 'px', left: x + '%', animationDuration: (8 + (i % 5) * 2.5) + 's', animationDelay: (-i * 1.3) + 's' }, html: ART[kind] })));
    const r = rng(9);
    for (let i = 0; i < 70; i++) world.appendChild(h('i', { class: 'ol-glow', style: { top: y(700 + r() * (DEEPEST - 900)) + 'px', left: (2 + r() * 96).toFixed(1) + '%', animationDelay: (r() * 4).toFixed(2) + 's' } }));
    world.appendChild(h('div', { class: 'ol-floor', style: { top: (y(DEEPEST) - 14) + 'px', height: (FLOOR + 14) + 'px' }, html: '<svg viewBox="0 0 100 20" preserveAspectRatio="none"><path d="M0 20V8l7-3 8 4 9-6 11 7 8-3 10 5 9-7 11 6 8-3 9 4 10-3V20z" fill="#2b211a"/><path d="M0 20v-6l10-2 12 3 14-4 12 3 13-3 15 4 12-3 12 2V20z" fill="#1a130e"/></svg>' }));
    const snow = h('div', { class: 'ol-snow' }), vig = h('div', { class: 'ol-vignette' });
    const sub = h('div', { class: 'ol-sub' }, h('div', { class: 'ol-sub-bob', html: SUB_SVG }));
    const tag = h('div', { class: 'ol-tag' });
    const banner = h('div', { class: 'ol-banner' });
    el.append(world, snow, vig, sub, tag, banner);
    document.body.appendChild(el);
    document.body.classList.add('ol-on'); document.documentElement.classList.add('ol-on');

    let depth = 0, raf = 0, sx = 0, sy = 0, idleT = 0, bannerT = 0, zone = zoneOf(0);
    function measure() {
      const vw = window.innerWidth, vh = window.innerHeight;
      const head = document.querySelector('.game-head');
      const top = head ? head.getBoundingClientRect().bottom : 56;
      el.classList.toggle('wide', vw >= 900);
      if (vw >= 900) { sx = Math.max(96, (vw - 580) / 2 - 150); sy = Math.round(top + (vh - top) * 0.45); }
      else { sx = Math.round(vw * 0.66); sy = Math.round(top + 72); }
      place(depth);
    }
    function place(m) {
      const cam = y(m) - sy;
      world.style.transform = `translate3d(0,${-cam}px,0)`;
      sub.style.left = sx + 'px'; sub.style.top = sy + 'px';
      tag.style.left = sx + 'px'; tag.style.top = (sy + 30) + 'px';
      if (el.classList.contains('wide')) { banner.style.left = sx + 'px'; banner.style.top = (sy - 150) + 'px'; }
      else { banner.style.left = '10px'; banner.style.top = (sy - 34) + 'px'; banner.style.maxWidth = Math.max(120, sx - 62) + 'px'; }
      sub.classList.toggle('lit', m > 160);
      el.style.setProperty('--deep', Math.min(1, m / 3000).toFixed(3));
      tag.textContent = m < 1 ? 'At the surface' : Math.round(m).toLocaleString() + ' m · ' + zoneOf(m).replace(' zone', '');
    }
    function bubble(n = 1, big = false) {
      for (let i = 0; i < n; i++) {
        const size = (big ? 6 : 3) + Math.random() * (big ? 8 : 5);
        const b = h('i', { class: 'ol-bubble', style: { left: (sx - 38 - Math.random() * 12) + 'px', top: (sy - 4 + Math.random() * 14) + 'px', width: size + 'px', height: size + 'px', animationDuration: (1.1 + Math.random() * 0.8) + 's' } });
        el.appendChild(b); setTimeout(() => b.remove(), 2000);
      }
    }
    function showBanner(text, sub2) {
      clearTimeout(bannerT);
      banner.innerHTML = ''; banner.append(h('b', {}, text), sub2 ? h('span', {}, sub2) : '');
      banner.classList.remove('show'); void banner.offsetWidth; banner.classList.add('show');
      bannerT = setTimeout(() => banner.classList.remove('show'), 2400);
    }
    function ping() {
      if (!motionOK()) return;
      const p = h('i', { class: 'ol-ping', style: { left: sx + 'px', top: sy + 'px' } });
      el.appendChild(p); setTimeout(() => p.remove(), 1600);
    }
    function set(m) { cancelAnimationFrame(raf); depth = m; zone = zoneOf(m); sub.classList.remove('diving'); el.querySelectorAll('.ol-gain').forEach(x => x.remove()); place(m); }
    function animateTo(m) {
      cancelAnimationFrame(raf);
      const from = depth, to = m;
      if (to <= from || !motionOK()) { set(to); if (to > from) showBanner('↓ ' + (to - from).toLocaleString() + ' m', zoneOf(to)); return; }
      const dur = 1100 + Math.min(1800, (to - from) * 0.9), t0 = performance.now();
      const chip = h('div', { class: 'ol-gain', style: { left: sx + 'px', top: (sy - 52) + 'px' } }, '↓ ' + (to - from).toLocaleString() + ' m');
      el.appendChild(chip);
      sub.classList.add('diving'); ping(); bubble(6, true);
      let last = 0;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / dur);
        const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        depth = from + (to - from) * e; place(depth);
        const z = zoneOf(depth);
        if (z !== zone) { zone = z; showBanner('Entering the ' + z, Math.round(depth).toLocaleString() + ' m down'); }
        if (now - last > 70 && k < 0.95) { last = now; bubble(2); }
        if (k < 1) raf = requestAnimationFrame(step);
        else { depth = to; place(to); sub.classList.remove('diving'); setTimeout(() => chip.remove(), 900); }
      };
      raf = requestAnimationFrame(step);
    }
    window.addEventListener('resize', measure);
    idleT = setInterval(() => { if (motionOK() && !document.hidden && depth > 0) bubble(1); }, 1400);
    requestAnimationFrame(measure);
    measure();
    return {
      el, set, animateTo, ping, banner: showBanner,
      destroy() { cancelAnimationFrame(raf); clearInterval(idleT); clearTimeout(bannerT); window.removeEventListener('resize', measure); el.remove(); document.body.classList.remove('ol-on'); document.documentElement.classList.remove('ol-on'); }
    };
  }

  function countUp(node, to, ms = 700, prefix = '') {
    if (!motionOK() || to <= 0) { node.textContent = prefix + to.toLocaleString(); return; }
    const t0 = performance.now();
    const step = (now) => { const k = Math.min(1, (now - t0) / ms); node.textContent = prefix + Math.round(to * (1 - Math.pow(1 - k, 3))).toLocaleString(); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  const loadStats = () => store.get('stats:outlier', { days: {} });
  App.register('outlier', {
    name: 'Outlier', color: '#13a89e', icon: ICONS.outlier,
    tagline: 'Seven prompts. Skip the obvious answers.',
    pool: null,
    isSolved: (d) => store.get(KEY + d, {}).phase === 'done',
    isStarted: (d) => (store.get(KEY + d, {}).answers || []).length > 0,
    help: `<p>You get <b>7 prompts</b> a day, like "Name a fruit". Each has hundreds of right answers, and you have <b>${SECONDS} seconds</b> to give one.</p>
      <p>The less obvious your answer, the more it's worth:</p>
      <div class="ol-ladder">${TIERS.map(t => `<span style="background:${t.color}">${t.name} · ${t.pts}</span>`).join('')}</div>
      <p>"Apple" will barely score. "Rambutan" scores big. Answers must fit the prompt. If one doesn't count, try again while the clock runs.</p>
      <p>Close spellings count: type "girafe" and we'll ask <i>Did you mean: Giraffe?</i> Extra words are fine too, so "Japanese yen" counts as Yen.</p>
      <p><b>The dive:</b> every point sends your submarine deeper through the ocean's zones. A perfect day (${MAX} points) reaches the bottom of the Mariana Trench, ${DEEPEST.toLocaleString()} m down.</p>
      <p>About 180 prompts are in the rotation, so you won't see one again for at least three weeks.</p>`,
    stats() {
      const s = loadStats(); const vals = Object.values(s.days);
      const played = vals.length, best = vals.length ? Math.max(...vals.map(v => v.score)) : 0, avg = played ? Math.round(vals.reduce((a, v) => a + v.score, 0) / played) : 0;
      const outs = vals.reduce((a, v) => a + (v.outliers || 0), 0);
      modal('Statistics', h('div', { class: 'stat-nums' }, ...[[played, 'Days played'], [avg, 'Average'], [best, 'Best score'], [depthOf(best).toLocaleString() + ' m', 'Deepest dive'], [outs, 'Outliers found']].map(([n, l]) => h('div', { class: 'stat' }, h('div', { class: 'stat-n' }, String(n)), h('div', { class: 'stat-l' }, l)))));
    },
    render(root, day) {
      const key = KEY + day;
      let st = store.get(key, null) || { phase: 'intro', i: 0, started: 0, answers: [] };
      let timer = null, alive = true, plist = [];
      const sea = makeOcean();
      const wrap = h('div', { class: 'ol-wrap' });
      root.appendChild(wrap);
      const save = () => store.set(key, st);
      const total = () => st.answers.reduce((a, x) => a + (x.pts || 0), 0);
      function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
      wrap.append(h('div', { class: 'ol-card ol-loading' }, h('div', { class: 'ol-spinner' }), h('div', {}, 'Filling the ocean…')));
      loadDB().then(() => { if (!alive) return; plist = promptsFor(day); draw(); setTimeout(() => { if (alive) globalIndex(); }, 400); })
        .catch((err) => { if (!alive) return; wrap.innerHTML = ''; wrap.append(h('div', { class: 'ol-card' }, h('h2', {}, 'Outlier needs a newer browser'), h('p', {}, 'Try the latest Chrome, Edge, Safari or Firefox.'), h('p', { class: 'ol-small' }, String(err && err.message || err)))); });

      function progressDots() {
        return h('div', { class: 'ol-dots' }, ...plist.map((_, i) => {
          const a = st.answers[i];
          return h('span', { class: 'ol-dot' + (i === st.i && st.phase !== 'done' ? ' now' : '') + (a ? ' done' : ''), style: a ? { '--c': a.tier >= 0 ? TIERS[a.tier].color : '#5a5e66' } : {} });
        }));
      }
      function draw() {
        stopTimer();
        wrap.innerHTML = '';
        App.setKeyHandler(null);
        root.dataset.phase = st.phase;
        if (st.phase === 'intro') return drawIntro();
        if (st.phase === 'ask') return drawAsk();
        if (st.phase === 'reveal') return drawReveal();
        return drawDone();
      }
      function drawIntro() {
        sea.set(0);
        wrap.append(h('div', { class: 'ol-card ol-hero ol-in' },
          h('div', { class: 'ol-badge' }, 'Daily dive'),
          h('h2', {}, 'How deep can you go?'),
          h('p', {}, `${PER_DAY} prompts · ${SECONDS} seconds each. Skip the obvious: the rarer your answer, the deeper your sub dives.`),
          h('div', { class: 'ol-ladder' }, ...TIERS.map(t => h('span', { style: { background: t.color } }, `${t.name} · ${t.pts}`))),
          h('button', { class: 'btn primary ol-go', onclick: start }, 'Start dive'),
          h('p', { class: 'ol-small' }, `A perfect day reaches Challenger Deep, ${DEEPEST.toLocaleString()} m down.`)));
        App.setKeyHandler((e) => { if (e.key === 'Enter') start(); });
      }
      function start() { st.phase = 'ask'; st.i = 0; st.started = Date.now(); save(); draw(); }
      function drawAsk() {
        const pi = plist[st.i], p = DB.prompts[pi];
        sea.set(depthOf(total()));
        const left = () => SECONDS - (Date.now() - st.started) / 1000;
        if (left() <= 0) return finishPrompt({ kind: 'time' }, '');
        const C = 2 * Math.PI * 21;
        const secs = h('b', {});
        const ring = h('div', { class: 'ol-ring' }, secs);
        ring.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="21" class="trk"/><circle cx="25" cy="25" r="21" class="arc" stroke-dasharray="${C.toFixed(1)}"/></svg>`);
        const input = h('input', { class: 'ol-input', type: 'text', placeholder: 'Type your answer', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'go', maxlength: '48', 'aria-label': 'Your answer' });
        const msg = h('div', { class: 'ol-msg', role: 'status' });
        const form = h('form', { class: 'ol-form', onsubmit: (e) => { e.preventDefault(); submit(); } }, input, h('button', { class: 'btn primary', type: 'submit' }, 'Go'));
        wrap.append(progressDots(), h('div', { class: 'ol-card ol-ask ol-in' },
          h('div', { class: 'ol-ask-top' }, h('span', { class: 'ol-count' }, `Prompt ${st.i + 1} of ${PER_DAY}`), ring),
          h('div', { class: 'ol-q' }, p.q), form, msg));
        const arcEl = ring.querySelector('.arc');
        function tick() {
          const l = left();
          arcEl.style.strokeDashoffset = (C * (1 - Math.max(0, l) / SECONDS)).toFixed(1);
          ring.classList.toggle('low', l < 8);
          secs.textContent = Math.max(0, Math.ceil(l));
          if (l <= 0) { stopTimer(); finishPrompt({ kind: 'time' }, input.value); }
        }
        tick(); timer = setInterval(tick, 100);
        setTimeout(() => input.focus(), 60);
        function submit() {
          const v = input.value.trim();
          if (!v) return;
          const res = judge(pi, v);
          if (res.kind === 'ok') { stopTimer(); finishPrompt(res, v); return; }
          msg.className = 'ol-msg bad';
          msg.textContent = res.kind === 'nofit' ? (res.fuzzy ? `Did you mean ${res.show}? That doesn't fit this prompt.` : `${res.show} doesn't fit this prompt. Try another!`)
            : res.kind === 'multi' ? 'One answer at a time!' : res.kind === 'unknown' ? "That's not on our list. Try another!" : '';
          input.select(); form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); vibrate(60);
        }
      }
      function finishPrompt(res, input) {
        const q = DB.prompts[plist[st.i]].q;
        st.answers[st.i] = res.kind === 'ok' ? { q, input, show: res.show, tier: res.tier, pts: res.pts, rank: res.rank, fuzzy: !!res.fuzzy, partial: !!res.partial } : { q, input, tier: -1, pts: 0, time: true };
        st.phase = 'reveal'; save(); draw();
      }
      function allAnswers(pi, mine) {
        const mem = members(pi), p = DB.prompts[pi];
        const groups = TIERS.map(() => []);
        mem.forEach((i, r) => groups[tierOf(r, mem.length)].push(entry(i).show));
        const LIMIT = 90;
        return h('div', { class: 'ol-all' }, h('p', {}, `${mem.length.toLocaleString()} answers count for "${p.q}":`),
          ...groups.map((g, t) => g.length ? h('div', { class: 'ol-group' }, h('div', { class: 'ol-gh', style: { background: TIERS[t].color } }, `${TIERS[t].name} · ${TIERS[t].pts}`),
            h('div', { class: 'ol-gw' }, ...g.slice(0, LIMIT).map(w => h('span', { class: w === mine ? 'mine' : '' }, w)),
              g.length > LIMIT ? h('span', { class: 'ol-more' }, `+ ${(g.length - LIMIT).toLocaleString()} more`) : null)) : null));
      }
      function drawReveal() {
        const pi = plist[st.i], p = DB.prompts[pi], a = st.answers[st.i];
        const mem = members(pi);
        const top = mem.slice(0, 3).map(i => entry(i).show);
        const cut = Math.ceil(cutsFor(mem.length)[4]);
        const deepPool = mem.slice(cut, cut + 160);
        const deep = shuffle(deepPool.slice(), rng(hashStr(p.q + day))).slice(0, 3).map(i => entry(i).show);
        const last = st.i === PER_DAY - 1;
        const next = () => { if (last) { st.phase = 'done'; save(); recordStats(); draw(); celebrate(); } else { st.i++; st.phase = 'ask'; st.started = Date.now(); save(); draw(); } };
        const t = a.tier >= 0 ? TIERS[a.tier] : null;
        const before = depthOf(total() - a.pts), after = depthOf(total());
        sea.set(before);
        App.later(() => sea.animateTo(after), 300);
        const pts = h('div', { class: 'ol-r-pts' }, '+0');
        const note = !a.show ? null : a.fuzzy ? h('div', { class: 'ol-r-note' }, `You typed "${a.input}". Did you mean: `, h('b', {}, a.show), '?')
          : a.partial ? h('div', { class: 'ol-r-note' }, `"${a.input}" counted as `, h('b', {}, a.show)) : null;
        wrap.append(progressDots(), h('div', { class: 'ol-card ol-reveal ol-in' },
          h('div', { class: 'ol-count' }, `Prompt ${st.i + 1} of ${PER_DAY}`),
          h('div', { class: 'ol-q small' }, p.q),
          h('div', { class: 'ol-result' + (t ? '' : ' miss'), style: t ? { '--tc': t.color } : {} },
            h('div', { class: 'ol-r-tier' }, t ? t.name : "Time's up"),
            pts,
            h('div', { class: 'ol-r-ans' }, a.show ? a.show : (a.input ? `"${a.input}" didn't count` : 'No answer')),
            note),
          h('div', { class: 'ol-r-dive' }, after > before ? `↓ Your sub dives ${(after - before).toLocaleString()} m to ${after.toLocaleString()} m` : 'Your sub holds its depth'),
          h('div', { class: 'ol-facts' },
            h('div', {}, h('b', {}, 'Most common: '), top.join(' · ')),
            deep.length ? h('div', {}, h('b', {}, 'Deep cuts: '), deep.join(' · ')) : null),
          h('div', { class: 'ol-actions' },
            h('button', { class: 'btn', onclick: () => modal('All answers', allAnswers(pi, a.show), { wide: true }) }, 'See all answers'),
            h('button', { class: 'btn primary', onclick: next }, last ? 'Surface results' : 'Next prompt'))));
        countUp(pts, a.pts, 650, '+');
        App.setKeyHandler((e) => { if (e.key === 'Enter') next(); });
      }
      function recordStats() {
        const s = loadStats();
        s.days[day] = { score: total(), outliers: st.answers.filter(a => a.tier === 5).length };
        store.set('stats:outlier', s);
      }
      function drawDone() {
        const score = total();
        const depth = depthOf(score);
        sea.set(depth);
        const passed = LANDMARKS.filter(([m]) => m <= depth);
        const nextMark = LANDMARKS.find(([m]) => m > depth);
        const msg = score >= 1200 ? 'Legendary. Nobody saw that coming.' : score >= 800 ? 'Way off the beaten path!' : score >= 450 ? 'Nicely done. You went off-script.' : score >= 200 ? 'Solid. Dig deeper tomorrow!' : 'The crowd thinks like you. Try going stranger!';
        const scoreEl = h('span', {}, '0');
        wrap.append(h('div', { class: 'ol-card ol-done ol-in' },
          h('div', { class: 'ol-count' }, 'Dive complete'),
          h('div', { class: 'ol-score' }, scoreEl, h('small', {}, ` / ${MAX}`)),
          h('p', { class: 'ol-final' }, msg),
          h('div', { class: 'ol-dive-sum' },
            h('div', { class: 'ol-ds-depth' }, h('b', {}, `${depth.toLocaleString()} m`), h('span', {}, zoneOf(depth))),
            passed.length ? h('div', { class: 'ol-ds-marks' }, ...passed.map(([m, icon, text]) => h('span', { title: text }, icon))) : null,
            h('div', { class: 'ol-next' }, nextMark ? `Next landmark: ${nextMark[2]} (${nextMark[0].toLocaleString()} m)` : 'You reached the deepest point in the ocean!')),
          h('div', { class: 'ol-log-h' }, 'Dive log'),
          h('div', { class: 'ol-review' }, ...plist.map((pi, i) => {
            const a = st.answers[i] || { tier: -1, pts: 0 };
            const t = a.tier >= 0 ? TIERS[a.tier] : null;
            return h('button', { class: 'ol-row', style: { '--d': i }, onclick: () => modal('All answers', allAnswers(pi, a.show), { wide: true }) },
              h('span', { class: 'ol-chip', style: { background: t ? t.color : '#5a5e66' } }, t ? t.name : 'Missed'),
              h('span', { class: 'ol-rq' }, DB.prompts[pi].q), h('span', { class: 'ol-ra' }, a.show || '—'), h('span', { class: 'ol-rp' }, '+' + a.pts));
          })),
          h('div', { class: 'ol-actions' },
            h('button', { class: 'btn primary', onclick: () => shareResult(`${SITE_NAME} · Outlier ${App.curLabel}\n${st.answers.map(a => a.tier >= 0 ? TIERS[a.tier].emoji : '⬛').join('')}\n${score} points · 🌊 ${depth.toLocaleString()} m (${zoneOf(depth)})`) }, 'Share'),
            h('button', { class: 'btn', onclick: () => App.games.outlier.stats() }, 'Stats'))));
        countUp(scoreEl, score, 900);
      }
      return () => { alive = false; stopTimer(); sea.destroy(); };
    }
  });
  window.__olDebug = { judge: (pi, s) => judge(pi, s), load: loadDB, promptsFor: (d) => promptsFor(d), db: () => DB, members: (pi) => members(pi).map(i => entry(i).show) };
})();
