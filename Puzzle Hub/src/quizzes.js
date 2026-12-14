/* ===== Trivia quizzes: Capital Quiz, More or Less, Element Quiz, Rabbit Hole =====
   makeQuiz(def) runs ten questions a day. def.gen(r, day) returns the questions:
     { q, options, answer, short, note,
       sub:   [text per option] shown on the options after answering,
       vs:    { vals: [a, b], fmt(v), say(winner, amount, loser, hi, lo), known: [bool, bool],
                subs: [..], tags: [..], tagColors: [..], bar(v) } -> two head-to-head cards; after you pick,
              a bar pops up on each side (height = value) and a line says how big the difference is,
       show(revealed): element above the question (element tile, theme banner),
       after():        element under the answer (map, periodic table) }                              */
const GEO = DATA.geo;
const CONT = { AF: 'Africa', AS: 'Asia', EU: 'Europe', NA: 'North America', SA: 'South America', OC: 'Oceania' };

function quizCount(node, to, fmt, ms = 900) {
  if (!motionOK()) { node.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = (now) => {
    if (!node.isConnected) return;
    const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
    node.textContent = fmt(k < 1 ? to * e : to);
    if (k < 1) requestAnimationFrame(step);
  };
  node.textContent = fmt(0);
  requestAnimationFrame(step);
}
// "31×", "2.4×" or "24%": how much bigger hi is than lo
function quizRatio(hi, lo) {
  const r = hi / lo;
  if (!isFinite(r)) return '';
  if (r >= 1.995) return (r >= 100 ? Math.round(r).toLocaleString() : r >= 9.95 ? String(Math.round(r)) : r.toFixed(1).replace(/\.0$/, '')) + '×';
  return Math.max(1, Math.round((r - 1) * 100)) + '%';
}

/* a small world map with pins: [{lat, lng, label, cls}] (cls: 'win', 'lose', '') */
function quizMap(pins) {
  const xs = pins.map(p => p.lng + 180), ys = pins.map(p => 84 - p.lat);
  let x0 = Math.min(...xs) - 22, x1 = Math.max(...xs) + 22, y0 = Math.min(...ys) - 14, y1 = Math.max(...ys) + 14;
  const ASPECT = 2.2;
  let w = Math.max(x1 - x0, 96), hgt = Math.max(y1 - y0, w / ASPECT);
  w = Math.max(w, hgt * ASPECT); hgt = w / ASPECT;
  let cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  w = Math.min(w, 360); hgt = Math.min(hgt, 142);
  cx = Math.min(Math.max(cx, w / 2), 360 - w / 2); cy = Math.min(Math.max(cy, hgt / 2), 142 - hgt / 2);
  const vb = [cx - w / 2, cy - hgt / 2, w, hgt].map(v => +v.toFixed(1));
  const s = w / 120; // pin and label size follow the zoom so they look the same on screen
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const fs = 3.4 * s, placed = [];
  const labels = pins.map((p, i) => {
    const right = xs[i] < cx + w * 0.25, lw = String(p.label || '').length * fs * 0.56;
    const lx = xs[i] + (right ? 2.6 : -2.6) * s, x0 = right ? lx : lx - lw;
    let ly = ys[i] + 1.2 * s;
    for (let n = 0; n < 6 && placed.some(q => Math.abs(q.y - ly) < fs * 1.05 && x0 < q.x0 + q.w && q.x0 < x0 + lw); n++) ly += fs * 1.1;
    placed.push({ x0, y: ly, w: lw });
    return `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${right ? 'start' : 'end'}" font-size="${fs.toFixed(2)}" class="${p.cls || ''}">${esc(p.label || '')}</text>`;
  }).join('');
  const dots = pins.map((p, i) => `<g class="pin ${p.cls || ''}" transform="translate(${xs[i].toFixed(1)} ${ys[i].toFixed(1)}) scale(${s.toFixed(2)})"><circle class="pulse" r="3.4"/><circle r="1.5"/></g>`).join('');
  return h('div', { class: 'qz-map', html: `<svg viewBox="${vb.join(' ')}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><rect x="-10" y="-10" width="380" height="170" class="sea"/><path class="land" d="${GEO.land}"/>${dots}${labels}</svg>` });
}

function makeQuiz(def) {
  const N = 10;
  const K = (i) => def.id + ':q2:' + i; // ':q2' = the redesigned questions; answers saved by the old version don't apply
  App.register(def.id, {
    name: def.name, color: def.color, icon: def.icon, tagline: def.tagline, pool: null, help: def.help,
    isSolved: (i) => (store.get(K(i), {}).ans || []).length >= N,
    isStarted: (i) => (store.get(K(i), {}).ans || []).length > 0,
    stats() { modal('Statistics', statsView(def.id, [10, 9, 8, 7, 6, 5, '0-4'])); },
    render(root, idx) {
      const Q = def.gen(rng(hashStr(def.id + '-' + idx)), idx);
      const key = K(idx);
      const st = store.get(key, { ans: [] });
      const save = () => store.set(key, st);
      const wrap = h('div', { class: 'qz-wrap' });
      root.appendChild(wrap);
      let shown = false;
      const ok = (k) => st.ans[k] === Q[k].answer;
      const streakAt = (n) => { let s = 0; for (let k = n - 1; k >= 0 && ok(k); k--) s++; return s; };
      const bestStreak = () => { let b = 0, s = 0; st.ans.forEach((_, k) => { s = ok(k) ? s + 1 : 0; b = Math.max(b, s); }); return b; };

      function draw() {
        wrap.innerHTML = ''; App.setKeyHandler(null);
        const i = st.ans.length;
        const dots = h('div', { class: 'qz-dots' }, ...Q.map((_, k) => h('i', { class: k < i ? (ok(k) ? 'ok' : 'no') : k === i ? 'now' : '' })));
        if (i >= Q.length && !shown) return done(dots);
        const k = shown ? i - 1 : i, q = Q[k];
        const streak = streakAt(i);
        const top = h('div', { class: 'qz-top' }, dots, streak >= 2 ? h('span', { class: 'qz-streak' + (shown && ok(k) ? ' bump' : '') }, `🔥 ${streak} in a row`) : null);
        let body;
        if (q.vs) body = versus(q, k);
        else body = h('div', { class: 'qz-opts' + (q.options.length === 2 ? ' two' : '') }, ...q.options.map((o, j) => {
          const cls = shown ? (j === q.answer ? ' right' : j === st.ans[k] ? ' wrong' : ' dim') : '';
          return h('button', { class: 'qz-opt' + cls, disabled: shown, onclick: () => answer(j) }, h('span', { class: 'qz-key' }, 'ABCD'[j]), h('span', { class: 'qz-ot' }, o), q.sub && shown ? h('small', {}, q.sub[j]) : null);
        }));
        wrap.append(top, h('div', { class: 'qz-card' + (shown ? '' : ' in') },
          h('div', { class: 'qz-num' }, `Question ${k + 1} of ${Q.length}`),
          q.show ? q.show(shown) : null,
          q.big ? h('div', { class: 'qz-big' }, q.big) : null,
          h('div', { class: 'qz-q' }, q.q), q.hint ? h('div', { class: 'qz-hint' }, q.hint) : null, body,
          shown ? h('div', { class: 'qz-fb ' + (ok(k) ? 'ok' : 'no') }, ok(k) ? 'Correct! ' : 'Not quite. ', q.note || '') : null,
          shown && q.after ? h('div', { class: 'qz-after' }, q.after()) : null,
          shown ? h('button', { class: 'btn primary qz-next', onclick: next }, k + 1 >= Q.length ? 'See results' : 'Next') : null));
        App.setKeyHandler((e) => {
          if (shown && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault && e.preventDefault(); next(); }
          else if (!shown) {
            const n = q.options.length, j = 'abcd'.indexOf(e.key.toLowerCase()), d = +e.key;
            if (q.vs && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) answer(e.key === 'ArrowLeft' ? 0 : 1);
            else if (j >= 0 && j < n) answer(j); else if (d >= 1 && d <= n) answer(d - 1);
          }
        });
      }

      // two cards side by side; after answering, bars rise to show the real numbers
      function versus(q, k) {
        const vs = q.vs, pick = st.ans[k];
        const barOf = (v) => Math.max(0, vs.bar ? vs.bar(v) : v);
        const max = Math.max(...vs.vals.map(barOf)) || 1;
        const cards = q.options.map((name, j) => {
          const known = vs.known && vs.known[j];
          const val = h('div', { class: 'vs-val' + (shown || known ? '' : ' hidden') }, shown || known ? vs.fmt(vs.vals[j]) : '?');
          const bar = h('i', { class: 'vs-bar' });
          const cls = shown ? (j === q.answer ? ' win' : ' lose') + (j === pick ? ' picked' : '') : '';
          const card = h('button', { class: 'vs-card' + cls, disabled: shown, onclick: () => answer(j), 'aria-label': name },
            vs.tags ? h('span', { class: 'vs-tag', style: vs.tagColors ? { background: vs.tagColors[j] } : {} }, vs.tags[j]) : null,
            h('div', { class: 'vs-name' }, name),
            vs.subs ? h('div', { class: 'vs-sub' }, vs.subs[j]) : null,
            shown && j === pick ? h('span', { class: 'vs-you' + (ok(k) ? ' ok' : '') }, 'Your pick') : null,
            h('div', { class: 'vs-barbox' }, bar),
            val);
          if (shown) {
            const pct = Math.max(2.5, barOf(vs.vals[j]) / max * 100);
            if (motionOK()) { bar.style.height = '0%'; App.later(() => { bar.style.height = pct + '%'; }, 60 + j * 140); quizCount(val, vs.vals[j], vs.fmt, 900); }
            else bar.style.height = pct + '%';
          }
          return card;
        });
        const out = h('div', { class: 'vs-wrap' }, h('div', { class: 'vs' }, cards[0], h('div', { class: 'vs-mid' }, h('span', {}, 'VS')), cards[1]));
        if (shown) {
          const w = q.answer, l = 1 - w, hi = vs.vals[w], lo = vs.vals[l];
          const diff = h('div', { class: 'vs-diff' }, vs.say(q.options[w], quizRatio(hi, lo), q.options[l], hi, lo));
          if (motionOK()) diff.classList.add('pop');
          out.appendChild(diff);
        }
        return out;
      }

      function answer(j) {
        if (shown) return;
        st.ans.push(j); save(); shown = true;
        const k = st.ans.length - 1;
        vibrate(ok(k) ? 20 : [40, 40, 40]);
        if (st.ans.length >= Q.length) {
          const score = st.ans.filter((a, n) => a === Q[n].answer).length;
          statsRecord(def.id, idx, score >= 5, score >= 5 ? (score >= 10 ? 10 : score) : '0-4');
        }
        draw();
      }
      function next() { shown = false; draw(); wrap.scrollIntoView && wrap.getBoundingClientRect().top < 0 && wrap.scrollIntoView({ block: 'start', behavior: motionOK() ? 'smooth' : 'auto' }); }
      function done(dots) {
        const score = st.ans.filter((a, k) => a === Q[k].answer).length, best = bestStreak();
        const msg = score === 10 ? 'Perfect score!' : score >= 8 ? 'Excellent!' : score >= 6 ? 'Nice work!' : score >= 4 ? 'Not bad!' : 'Tough one today.';
        wrap.append(dots, h('div', { class: 'qz-card qz-end' },
          h('div', { class: 'qz-score' }, String(score), h('small', {}, ' / 10')), h('div', { class: 'qz-msg' }, msg),
          best >= 2 ? h('div', { class: 'qz-best' }, `🔥 Best streak: ${best} in a row`) : null,
          h('div', { class: 'qz-review' }, ...Q.map((q, k) => h('div', { class: 'qz-row ' + (ok(k) ? 'ok' : 'no') },
            h('span', {}, ok(k) ? '✓' : '✗'), h('div', {}, h('div', { class: 'qz-rq' }, q.short || q.q), h('b', {}, q.options[q.answer] + (q.vs ? ' · ' + q.vs.fmt(q.vs.vals[q.answer]) : '')))))),
          def.footer ? h('p', { class: 'qz-foot' }, def.footer) : null,
          h('button', { class: 'btn primary', onclick: () => shareResult(`${SITE_NAME} · ${def.name} ${App.curLabel}\n${st.ans.map((a, k) => ok(k) ? '🟩' : '🟥').join('')} ${score}/10${best >= 3 ? ` · 🔥${best}` : ''}`) }, 'Share')));
        if (score >= 8 && !st.cele) { st.cele = 1; save(); App.later(() => celebrate(root), 250); }
      }
      draw();
    }
  });
}

(() => {
  const C = DATA.extra.countries.filter(c => GEO.c[c.iso]);
  const withCap = C.filter(c => c.cap && GEO.cap[c.iso]);
  const fmtN = (n) => n >= 1e9 ? (n / 1e9).toFixed(2) + ' billion' : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + ' million' : n >= 1e3 ? Math.round(n / 1000) + ' thousand' : String(Math.round(n));
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const choose = (r, arr, n, not) => shuffle(arr.filter(x => !not.includes(x)), r).slice(0, n);
  function opts(r, right, pool) { const o = shuffle([right, ...choose(r, [...new Set(pool)], 3, [right])], r); return { options: o, answer: o.indexOf(right) }; }
  const capPin = (c, cls) => ({ lat: GEO.cap[c.iso][0], lng: GEO.cap[c.iso][1], label: c.cap, cls });
  const midPin = (c, cls) => ({ lat: GEO.c[c.iso][0], lng: GEO.c[c.iso][1], label: c.n, cls });
  const ISOS = new Set(DATA.extra.countries.map(c => c.iso));
  const nbrs = (c) => GEO.c[c.iso][3].filter(n => ISOS.has(n));

  /* ---------- Capital Quiz ---------- */
  makeQuiz({
    id: 'capitals', name: 'Capital Quiz', color: '#d9822b', icon: ICONS.capitals,
    tagline: 'Capitals, maps and neighbours. Starts easy, ends hard.',
    help: `<p>Ten questions about the world's capital cities and where they are: a country's capital, which country a capital belongs to, which capital is on a continent, which is farthest north or south, and which countries are neighbours.</p>
      <p>After each answer a map shows you where everything is. Questions start with big, well-known countries and get harder. Tap an answer (or press A–D). Get several right in a row to build a 🔥 streak.</p>`,
    gen(r, day) {
      const KINDS = ['c2cap', 'c2cap', 'cap2c', 'region', 'c2cap', 'north', 'cap2c', 'border', 'c2cap', 'cap2c'];
      const used = new Set();
      return KINDS.map((kind, k) => {
        const tier = withCap.slice(0, k < 4 ? 50 : k < 8 ? 100 : withCap.length).filter(c => !used.has(c));
        const take = (c) => { used.add(c); return c; };
        if (kind === 'region') {
          const c = take(pick(r, tier)), others = choose(r, tier.filter(x => x.ct !== c.ct), 3, []);
          const o = opts(r, c.cap, others.map(x => x.cap));
          const all = [c, ...others];
          return Object.assign(o, { q: `Which of these capitals is in ${CONT[c.ct]}?`, short: `A capital in ${CONT[c.ct]}`, note: `${c.cap} is the capital of ${c.n}.`,
            sub: o.options.map(cap => all.find(x => x.cap === cap).n),
            after: () => quizMap(all.map(x => capPin(x, x === c ? 'win' : 'lose'))) });
        }
        if (kind === 'north') {
          const south = day % 2 === 1;
          const lat = (c) => GEO.cap[c.iso][0] * (south ? -1 : 1);
          for (let tries = 0; tries < 200; tries++) {
            const four = choose(r, tier, 4, []).sort((a, b) => lat(b) - lat(a));
            if (lat(four[0]) - lat(four[1]) < 4) continue;
            four.forEach(take);
            const o = opts(r, four[0].cap, four.slice(1).map(x => x.cap));
            const deg = (c) => { const v = GEO.cap[c.iso][0]; return `${Math.abs(v).toFixed(0)}° ${v >= 0 ? 'N' : 'S'}`; };
            return Object.assign(o, { q: `Which capital is farthest ${south ? 'south' : 'north'}?`, short: `Farthest ${south ? 'south' : 'north'}`,
              note: `${four[0].cap} (${four[0].n}) is at ${deg(four[0])}.`, sub: o.options.map(cap => deg(four.find(x => x.cap === cap))),
              after: () => quizMap(four.map((x, i) => capPin(x, i === 0 ? 'win' : 'lose'))) });
          }
        }
        if (kind === 'border') {
          const cand = tier.filter(c => nbrs(c).filter(n => C.some(x => x.iso === n)).length >= 2);
          const c = take(pick(r, cand.length ? cand : tier));
          const ns = C.filter(x => nbrs(c).includes(x.iso));
          const right = pick(r, ns);
          const far = C.filter(x => x !== c && !nbrs(c).includes(x.iso) && x.ct === c.ct && x.pop > 2e6);
          const wrong = choose(r, far.length >= 3 ? far : C.filter(x => x !== c && !nbrs(c).includes(x.iso)), 3, []);
          const o = opts(r, right.n, wrong.map(x => x.n));
          return Object.assign(o, { q: `Which country shares a border with ${c.n}?`, short: `Borders ${c.n}`,
            note: `${c.n}'s neighbours: ${ns.map(x => x.n).join(', ')}.`,
            after: () => quizMap([midPin(c, ''), ...[right, ...wrong].map(x => midPin(x, x === right ? 'win' : 'lose'))]) });
        }
        const c = take(pick(r, tier));
        const same = withCap.filter(x => x.ct === c.ct && x !== c);
        const pool = same.length >= 3 ? same : withCap.filter(x => x !== c);
        if (kind === 'cap2c') {
          const o = opts(r, c.n, pool.map(x => x.n));
          return Object.assign(o, { q: `${c.cap} is the capital of which country?`, short: c.cap, note: `${c.cap} is the capital of ${c.n}.`,
            after: () => quizMap([capPin(c, 'win')]) });
        }
        const o = opts(r, c.cap, pool.map(x => x.cap));
        return Object.assign(o, { q: `What is the capital of ${c.n}?`, short: c.n, note: `The capital of ${c.n} is ${c.cap}.`,
          after: () => quizMap([capPin(c, 'win')]) });
      });
    }
  });

  /* ---------- More or Less ---------- */
  const STATS = {
    pop: { q: 'Which country has more people?', val: (c) => c.pop, fmt: (v) => fmtN(v) + ' people', say: (w, a, l) => `${w} has ${a} more people than ${l}` },
    area: { q: 'Which country is bigger?', val: (c) => c.area, fmt: (v) => Math.round(v).toLocaleString() + ' km²', say: (w, a, l) => `${w} is ${a} bigger than ${l}` },
    density: { q: 'Which country is more crowded?', hint: 'people per km²', val: (c) => c.pop / c.area, fmt: (v) => (v < 10 ? v.toFixed(1) : Math.round(v).toLocaleString()) + ' per km²', say: (w, a, l) => `${w} is ${a} more crowded than ${l}` },
    nbrs: { q: 'Which country has more neighbours?', hint: 'countries it shares a land border with', val: (c) => nbrs(c).length, fmt: (v) => Math.round(v) + (Math.round(v) === 1 ? ' neighbour' : ' neighbours'), say: (w, a, l, hi, lo) => `${w} borders ${hi - lo} more ${hi - lo === 1 ? 'country' : 'countries'} than ${l}` }
  };
  makeQuiz({
    id: 'moreless', name: 'More or Less', color: '#5b8def', icon: ICONS.moreless,
    tagline: 'More people? Bigger? More crowded? Pick the winner.',
    help: `<p>Ten head-to-head questions about two countries. Pick the one with <b>more people</b>, the <b>bigger area</b>, the <b>most crowded</b> (people per km²) or the <b>most neighbours</b>, whichever the question asks.</p>
      <p>After you pick, a bar rises on each side to show the real numbers and how big the difference is, and a map shows where the two countries are. Tap a card or press ← / →.</p><p>Populations are recent estimates.</p>`,
    gen(r) {
      const known = C.filter(c => c.pop >= 1.5e6 && c.area >= 5000);
      const KINDS = ['pop', 'area', 'pop', 'density', 'nbrs', 'pop', 'area', 'density', 'pop', 'area'];
      const out = [];
      for (let k = 0; out.length < 10 && k < 20000; k++) {
        const n = out.length, kind = KINDS[n], S = STATS[kind];
        const a = pick(r, known), b = pick(r, known);
        if (a === b || out.some(q => q.pair.includes(a.n) || q.pair.includes(b.n))) continue;
        const va = S.val(a), vb = S.val(b);
        if (kind === 'nbrs') { const d = Math.abs(va - vb); if (d < (n < 4 ? 4 : n < 8 ? 2 : 1) || d > 9) continue; }
        else {
          const ratio = Math.max(va, vb) / Math.min(va, vb);
          const want = n < 4 ? [2.5, 30] : n < 8 ? [1.6, 6] : [1.25, 2.2];
          if (ratio < want[0] || ratio > want[1]) continue;
        }
        const right = va > vb ? 0 : 1;
        out.push({ pair: [a.n, b.n], q: S.q, short: `${a.n} vs ${b.n}`, options: [a.n, b.n], answer: right,
          hint: S.hint,
          vs: { vals: [va, vb], fmt: S.fmt, say: S.say, subs: [CONT[a.ct], CONT[b.ct]] },
          after: () => quizMap([midPin(a, right === 0 ? 'win' : 'lose'), midPin(b, right === 1 ? 'win' : 'lose')]) });
      }
      return out;
    }
  });

  /* ---------- Element Quiz ---------- */
  const E = DATA.elements;
  const FAM = { 'alkali metal': '#ff9d76', 'alkaline earth metal': '#ffc46b', 'transition metal': '#f3d36b', 'post-transition metal': '#9fd49c', 'metalloid': '#7fcfc2',
    'nonmetal': '#8ccaf5', 'halogen': '#a9b7ff', 'noble gas': '#d1a2ef', 'lanthanide': '#f5a3c7', 'actinide': '#f19a9a' };
  const GASES = new Set(['H', 'He', 'N', 'O', 'F', 'Ne', 'Cl', 'Ar', 'Kr', 'Xe', 'Rn']);
  const FAMOUS = new Set(['Ag', 'Sn', 'I', 'Xe', 'Cs', 'Ba', 'W', 'Pt', 'Au', 'Hg', 'Pb', 'Rn', 'Ra', 'U', 'Pu', 'Ti', 'Ni', 'Zn', 'Cu', 'Fe', 'Co', 'Bi', 'Sr', 'Kr']);
  const common = E.filter(e => e.z <= 38 || FAMOUS.has(e.s));
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const at = (e) => e.f === 'lanthanide' ? [9, 3 + e.z - 57] : e.f === 'actinide' && e.z <= 103 ? [10, 3 + e.z - 89] : [e.p, e.g];
  function tile(e, hide = {}) {
    return h('div', { class: 'el-tile', style: { '--fc': hide.fam ? 'var(--card2)' : FAM[e.f] } },
      h('span', { class: 'el-z' }, hide.z ? '?' : String(e.z)), h('b', { class: 'el-sym' }, hide.sym ? '?' : e.s),
      h('span', { class: 'el-name' }, hide.name ? '?' : e.n), h('span', { class: 'el-m' }, hide.z || !e.m ? '' : String(+e.m.toFixed(e.m < 100 ? 3 : 2))));
  }
  function table(hl, famHl) {
    const grid = h('div', { class: 'el-table' });
    for (const e of E) {
      const [row, col] = at(e);
      const on = hl.includes(e.z), fam = famHl && e.f === famHl;
      grid.appendChild(h('i', { class: 'el-cell' + (on ? ' on' : '') + (fam ? ' fam' : ''), style: { gridRow: row, gridColumn: col, '--fc': FAM[e.f] }, title: e.n }, on ? e.s : ''));
    }
    return h('div', { class: 'el-tablewrap' }, grid, h('div', { class: 'el-legend' }, ...[...new Set(hl.map(z => E[z - 1].f).concat(famHl ? [famHl] : []))].map(f => h('span', {}, h('i', { style: { background: FAM[f] } }), cap(f)))));
  }
  const fact = (e) => `${e.n} (${e.s}) is element #${e.z}, a${/^[aeiou]/.test(e.f) ? 'n' : ''} ${e.f}.`;
  const C2 = (k) => Math.round(k - 273.15).toLocaleString() + ' °C';
  const VS = {
    protons: { q: 'Which element has more protons?', ok: (e) => true, val: (e) => e.z, fmt: (v) => Math.round(v) + ' protons', say: (w, a, l, hi, lo) => `${w} has ${Math.round(hi - lo)} more protons than ${l}` },
    density: { q: 'Which is denser?', hint: 'mass of one cubic centimetre, at room temperature', ok: (e) => e.d && !GASES.has(e.s), val: (e) => e.d, fmt: (v) => (v < 10 ? v.toFixed(2) : v.toFixed(1)) + ' g/cm³', say: (w, a, l) => `${w} is ${a} denser than ${l}` },
    melt: { q: 'Which has the higher melting point?', ok: (e) => e.mp && !GASES.has(e.s), val: (e) => e.mp, fmt: C2, bar: (v) => v, say: (w, a, l, hi, lo) => `${w}'s melting point is ${Math.round(hi - lo).toLocaleString()} °C higher than ${l}'s` },
    mass: { q: 'Which atom is heavier?', hint: 'atomic mass', ok: (e) => e.m, val: (e) => e.m, fmt: (v) => (v < 100 ? v.toFixed(2) : v.toFixed(1)) + ' u', say: (w, a, l) => `An atom of ${w} is ${a} heavier than one of ${l}` }
  };
  makeQuiz({
    id: 'periodic', name: 'Element Quiz', color: '#14a37f', icon: ICONS.periodic,
    tagline: 'Symbols, families and element face-offs.',
    help: `<p>Ten questions about the chemical elements: symbols, names, atomic numbers, element families, which ones are gases, and when they were discovered.</p>
      <p>Some questions are face-offs: which element is <b>denser</b>, <b>heavier</b>, has <b>more protons</b> or a <b>higher melting point</b>. After you pick, bars show the real numbers. A mini periodic table shows where each element lives.</p>`,
    gen(r) {
      const KINDS = ['sym2name', 'name2sym', ...shuffle(['protons', 'family', 'num2name', 'density', 'gas', 'melt', 'first', 'mass'], r)];
      const used = new Set();
      const fresh = (list) => { const l = list.filter(e => !used.has(e.z)); return l.length ? l : list; };
      const take = (e) => { used.add(e.z); return e; };
      return KINDS.map((kind) => {
        if (VS[kind]) {
          const S = VS[kind], pool = fresh(common.filter(S.ok));
          for (let t = 0; t < 500; t++) {
            const a = pick(r, pool), b = pick(r, pool);
            if (a === b) continue;
            const va = S.val(a), vb = S.val(b), ratio = Math.max(va, vb) / Math.min(va, vb);
            if (ratio < 1.15 || ratio > 9 || (kind === 'protons' && (Math.abs(va - vb) < 3 || Math.abs(va - vb) > 40))) continue;
            take(a); take(b);
            const right = va > vb ? 0 : 1;
            return { q: S.q, short: `${a.n} vs ${b.n}`, options: [a.n, b.n], answer: right, hint: S.hint,
              vs: { vals: [va, vb], fmt: S.fmt, say: S.say, bar: S.bar, tags: [a.s, b.s], tagColors: [FAM[a.f], FAM[b.f]], subs: [cap(a.f), cap(b.f)] },
              after: () => table([a.z, b.z]) };
          }
        }
        if (kind === 'family') {
          const e = take(pick(r, fresh(common.filter(x => x.z > 2))));
          const o = opts(r, cap(e.f), Object.keys(FAM).filter(f => f !== 'lanthanide' && f !== 'actinide').map(cap));
          return Object.assign(o, { show: () => tile(e, { fam: true }), q: `Which family does ${e.n} belong to?`, short: `${e.n}'s family`, note: fact(e), after: () => table([e.z], e.f) });
        }
        if (kind === 'gas') {
          const g = take(pick(r, fresh(common.filter(x => GASES.has(x.s)))));
          const solids = choose(r, common.filter(x => !GASES.has(x.s) && x.s !== 'Hg' && x.s !== 'Br'), 3, []);
          const o = opts(r, g.n, solids.map(x => x.n));
          return Object.assign(o, { q: 'Which of these is a gas at room temperature?', short: 'The gas', note: `${g.n} is a gas. The other three are solids.`, after: () => table([g.z, ...solids.map(x => x.z)]) });
        }
        if (kind === 'first') {
          const pool = common.filter(x => x.y > 0);
          for (let t = 0; t < 500; t++) {
            const four = choose(r, pool, 4, []).sort((a, b) => a.y - b.y);
            if (four[1].y - four[0].y < 15) continue;
            const o = opts(r, four[0].n, four.slice(1).map(x => x.n));
            return Object.assign(o, { q: 'Which element was discovered first?', short: 'Discovered first', note: `${four[0].n} was discovered in ${four[0].y}.`,
              sub: o.options.map(n => String(four.find(x => x.n === n).y)), after: () => table(four.map(x => x.z)) });
          }
        }
        const near = (e) => shuffle(common.filter(x => x !== e), r);
        if (kind === 'name2sym') {
          const e = take(pick(r, fresh(common.filter(x => x.s[0] !== x.n[0] || x.s.length > 1))));
          const similar = near(e).filter(x => x.s[0] === e.s[0] || x.n[0] === e.n[0]).concat(near(e));
          const o = opts(r, e.s, [...new Set(similar.map(x => x.s))].slice(0, 6));
          return Object.assign(o, { show: (rev) => tile(e, rev ? {} : { sym: true }), q: `What is the chemical symbol for ${e.n}?`, short: e.n, note: fact(e), after: () => table([e.z]) });
        }
        if (kind === 'num2name') {
          const e = take(pick(r, fresh(common)));
          const o = opts(r, e.n, near(e).filter(x => Math.abs(x.z - e.z) <= 12).map(x => x.n).concat(near(e).map(x => x.n)).slice(0, 8));
          return Object.assign(o, { show: (rev) => tile(e, rev ? {} : { sym: true, name: true }), q: `Which element has atomic number ${e.z}?`, short: `Atomic number ${e.z}`, note: fact(e), after: () => table([e.z]) });
        }
        const e = take(pick(r, fresh(common)));
        const o = opts(r, e.n, near(e).map(x => x.n));
        return Object.assign(o, { show: (rev) => tile(e, rev ? {} : { name: true }), q: `Which element has the symbol ${e.s}?`, short: `Symbol ${e.s}`, note: fact(e), after: () => table([e.z]) });
      });
    }
  });

  /* ---------- Rabbit Hole: which did more people look up? ---------- */
  const LK = DATA.lookups;
  const fmtV = (v) => Math.round(v).toLocaleString() + ' views';
  makeQuiz({
    id: 'rabbithole', name: 'Rabbit Hole', color: '#c2569b', icon: ICONS.rabbithole,
    tagline: 'Which did more people look up? Real page-view numbers.',
    help: `<p>Two topics, one question: <b>which one did more people look up?</b> The numbers are real: how many times each topic's English Wikipedia article was read in one month.</p>
      <p>The winner stays on the left with its number showing, and a new challenger arrives. Is the newcomer looked up more, or less? Tap a card or press ← / →. Ten rounds a day, two themes, and the gaps get closer as you go.</p>
      <p>Each round says which month its numbers are from.</p>`,
    footer: 'Numbers: English Wikipedia page views for one month, from Wikipedia’s WikiProject “Popular pages” reports.',
    gen(r, day) {
      const T = LK.themes;
      const themes = [T[((day % T.length) + T.length) % T.length], T[(((day + 1) % T.length) + T.length) % T.length]];
      const out = [];
      themes.forEach((th, ti) => {
        const items = th.items.map(([name, v]) => ({ name, v }));
        const used = new Set();
        const band = (k) => k < 3 ? [2, 14] : k < 7 ? [1.3, 3] : [1.08, 1.7];
        let champ = null;
        for (let n = 0; n < 5; n++) {
          const k = ti * 5 + n, [lo, hi] = band(k);
          let a = champ, b = null;
          const up = r() < 0.5; // does the challenger beat the champion this round?
          for (let t = 0; t < 6000 && !b; t++) {
            const x = a || pick(r, items), y = pick(r, items);
            if (x === y || used.has(y.name) || (!a && used.has(x.name))) continue;
            if (a && t < 4000 && (y.v > x.v) !== up) continue;
            const ratio = Math.max(x.v, y.v) / Math.min(x.v, y.v);
            if (ratio >= lo && ratio <= hi) { a = x; b = y; }
          }
          if (!b) { b = items.find(y => y !== a && !used.has(y.name)); }
          used.add(a.name); used.add(b.name);
          const right = a.v > b.v ? 0 : 1;
          const known = [n > 0, false];
          out.push({ q: 'Which did more people look up?', short: `${a.name} vs ${b.name}`, options: [a.name, b.name], answer: right,
            show: () => h('div', { class: 'rh-theme' }, h('b', {}, th.emoji + ' ' + th.name), h('span', {}, `Wikipedia views, ${th.period}`)),
            vs: { vals: [a.v, b.v], fmt: fmtV, known, subs: n > 0 ? ['Still standing', 'Challenger'] : null,
              say: (w, amt, l) => `${w} was looked up ${amt} more than ${l}` } });
          champ = right === 0 ? a : b;
        }
      });
      return out;
    }
  });
})();
