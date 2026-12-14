/* ===== Domino Logic: place dominoes to satisfy every region ===== */
(() => {
  const LEVELS = [['easy', 'Easy', 4, 4, 5], ['medium', 'Medium', 5, 5, 7], ['hard', 'Hard', 6, 6, 10]];
  const REGION_COLORS = ['#e2557f', '#2f9e62', '#3478f6', '#ef8f1c', '#8b5cf6', '#0fa3a3', '#d9480f', '#6a9a12'];
  const PIPS = { 0: [], 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[26, 26], [50, 50], [74, 74]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]] };
  const pipSvg = (n) => '<svg viewBox="0 0 100 100">' + PIPS[n].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11"/>`).join('') + '</svg>';
  function generate(seed, W, H, k, level) {
    const r = rng(seed);
    for (let attempt = 0; attempt < 400; attempt++) {
      const occ = new Map(); const doms = [];
      const inB = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
      const id = (x, y) => y * W + x;
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const x0 = Math.floor(r() * (W - 1)), y0 = Math.floor(r() * H);
      doms.push([id(x0, y0), id(x0 + 1, y0)]); occ.set(id(x0, y0), 0); occ.set(id(x0 + 1, y0), 0);
      let guard = 0;
      while (doms.length < k && guard++ < 2000) {
        const cellsArr = [...occ.keys()];
        const base = cellsArr[Math.floor(r() * cellsArr.length)];
        const bx = base % W, by = Math.floor(base / W);
        const [dx, dy] = dirs[Math.floor(r() * 4)];
        const ax = bx + dx, ay = by + dy;
        if (!inB(ax, ay) || occ.has(id(ax, ay))) continue;
        const opts = dirs.map(([ex, ey]) => [ax + ex, ay + ey]).filter(([cx, cy]) => inB(cx, cy) && !occ.has(id(cx, cy)));
        if (!opts.length) continue;
        const [cx, cy] = opts[Math.floor(r() * opts.length)];
        const n = doms.length; doms.push([id(ax, ay), id(cx, cy)]); occ.set(id(ax, ay), n); occ.set(id(cx, cy), n);
      }
      if (doms.length < k) continue;
      // pick distinct dominoes from a double-six set
      const set = []; for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) set.push([a, b]);
      const tiles = shuffle(set, r).slice(0, k).map(t => r() < 0.5 ? t : [t[1], t[0]]);
      const val = new Map(); doms.forEach((d, i) => { val.set(d[0], tiles[i][0]); val.set(d[1], tiles[i][1]); });
      // regions
      const cells = shuffle([...occ.keys()], r);
      const region = new Map(); const regions = [];
      const maxSize = level === 'easy' ? 3 : 4;
      for (const c of cells) {
        if (region.has(c)) continue;
        const target = 1 + Math.floor(r() * r() * maxSize + r() * 1.2);
        const reg = [c]; region.set(c, regions.length);
        while (reg.length < target) {
          const frontier = [];
          reg.forEach(q => dirs.forEach(([dx, dy]) => { const x = q % W + dx, y = Math.floor(q / W) + dy; const n = id(x, y); if (inB(x, y) && occ.has(n) && !region.has(n)) frontier.push(n); }));
          if (!frontier.length) break;
          const n = frontier[Math.floor(r() * frontier.length)]; region.set(n, regions.length); reg.push(n);
        }
        regions.push({ cells: reg });
      }
      // constraints
      const pBlank = level === 'easy' ? 0.08 : level === 'medium' ? 0.15 : 0.22;
      regions.forEach(rg => {
        const vs = rg.cells.map(c => val.get(c)); const sum = vs.reduce((a, b) => a + b, 0);
        const allEq = vs.every(v => v === vs[0]), allDiff = new Set(vs).size === vs.length;
        const roll = r();
        if (rg.cells.length >= 2 && allEq && roll < 0.85) rg.rule = { t: 'eq' };
        else if (r() < pBlank) rg.rule = { t: 'none' };
        else if (rg.cells.length >= 3 && allDiff && level !== 'easy' && roll < 0.35) rg.rule = { t: 'ne' };
        else if (level !== 'easy' && roll < (level === 'hard' ? 0.4 : 0.22)) {
          if (r() < 0.5 && sum < 6 * rg.cells.length) rg.rule = { t: 'lt', n: sum + 1 + Math.floor(r() * 2) };
          else if (sum > 0) rg.rule = { t: 'gt', n: Math.max(0, sum - 1 - Math.floor(r() * 2)) };
          else rg.rule = { t: 'sum', n: sum };
        } else rg.rule = { t: 'sum', n: sum };
      });
      if (regions.filter(x => x.rule.t !== 'none').length < Math.ceil(regions.length * 0.6)) continue;
      // shrink the bounding box to the cells actually used
      const used = [...occ.keys()];
      const xs = used.map(c => c % W), ys = used.map(c => Math.floor(c / W));
      const minX = Math.min(...xs), minY = Math.min(...ys), nW = Math.max(...xs) - minX + 1, nH = Math.max(...ys) - minY + 1;
      const remap = (c) => (Math.floor(c / W) - minY) * nW + (c % W - minX);
      regions.forEach(rg => { rg.cells = rg.cells.map(remap); });
      return { W: nW, H: nH, cells: used.map(remap), doms: tiles, regions, solution: doms.map(d => d.map(remap)) };
    }
    return null;
  }
  const ruleText = (rule) => rule.t === 'eq' ? '=' : rule.t === 'ne' ? '≠' : rule.t === 'sum' ? String(rule.n) : rule.t === 'lt' ? '<' + rule.n : rule.t === 'gt' ? '>' + rule.n : '';
  const ruleOk = (rule, vs) => {
    if (rule.t === 'none') return true;
    const sum = vs.reduce((a, b) => a + b, 0);
    if (rule.t === 'eq') return vs.every(v => v === vs[0]);
    if (rule.t === 'ne') return new Set(vs).size === vs.length;
    if (rule.t === 'sum') return sum === rule.n;
    if (rule.t === 'lt') return sum < rule.n;
    if (rule.t === 'gt') return sum > rule.n;
    return true;
  };
  App.register('domino', {
    name: 'Domino Logic', color: '#e0578b', icon: ICONS.domino,
    tagline: 'Place every domino so each colored region checks out.',
    pool: null,
    isSolved: (i) => LEVELS.some(([k]) => store.get(`dm:${i}:${k}`, {}).done),
    isStarted: (i) => LEVELS.some(([k]) => (store.get(`dm:${i}:${k}`, {}).place || []).some(p => p != null)),
    help: `<p>Place all the dominoes on the board so every colored region follows its rule.</p>
      <ul><li><b>Number</b>: the pips in the region add up to that number.</li>
      <li><b>=</b>: every pip count in the region is the same.</li>
      <li><b>≠</b>: every pip count in the region is different.</li>
      <li><b>&lt;N</b> or <b>&gt;N</b>: the region's total is less than or greater than N.</li>
      <li>Striped squares have no rule but still need to be covered.</li></ul>
      <p><b>Important:</b> a region doesn't have to be covered by one domino. A 2-square region marked 6 can be the 4-half of one domino next to the 2-half of another.</p>
      <p>Stuck? <b>Hint</b> places one domino correctly for you.</p>
      <p><b>Controls:</b> tap a domino to select it, tap it again to rotate it, then tap a square on the board to place it. You can also drag dominoes. Tap a placed domino to pick it back up.</p>`,
    render(root, idx) {
      let level = store.get('dm:level', 'easy');
      const tabs = h('div', { class: 'seg' });
      const area = h('div', { class: 'dm-area' });
      root.append(h('div', { class: 'dm-wrap' }, tabs, area));
      let cleanup = null;
      function drawTabs() {
        tabs.innerHTML = '';
        LEVELS.forEach(([k, label]) => tabs.appendChild(h('button', { class: 'seg-btn' + (k === level ? ' on' : '') + (store.get(`dm:${idx}:${k}`, {}).done ? ' done' : ''), onclick: () => { if (k === level) return; level = k; store.set('dm:level', k); drawTabs(); mount(); } }, label)));
      }
      function mount() { if (cleanup) cleanup(); area.innerHTML = ''; cleanup = board(area, idx, level, drawTabs); }
      drawTabs(); mount();
      return () => { if (cleanup) cleanup(); };
    }
  });
  function board(area, idx, level, onDone) {
    const L = LEVELS.find(x => x[0] === level);
    const G = generate(hashStr('domino' + idx + level), L[2], L[3], L[4], level);
    window.__dmDebug = G;
    const key = `dm:${idx}:${level}`;
    const fresh = () => ({ place: G.doms.map(() => null), rot: G.doms.map(() => 0), done: false });
    let st = store.get(key, null) || fresh();
    if (!st.place || st.place.length !== G.doms.length) st = fresh();
    let sel = -1;
    const cellSet = new Set(G.cells);
    const regionOf = new Map(); G.regions.forEach((rg, i) => rg.cells.forEach(c => regionOf.set(c, i)));
    // give touching regions different colours
    const colorOf = [];
    G.regions.forEach((rg, i) => {
      const near = new Set();
      rg.cells.forEach(c => [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const x = c % G.W + dx, y = Math.floor(c / G.W) + dy, n = y * G.W + x;
        if (x >= 0 && y >= 0 && x < G.W && y < G.H && regionOf.has(n) && regionOf.get(n) !== i && colorOf[regionOf.get(n)] != null) near.add(colorOf[regionOf.get(n)]);
      }));
      let k = i % REGION_COLORS.length; while (near.has(k)) k = (k + 1) % REGION_COLORS.length;
      colorOf[i] = k;
    });
    const colorFor = (ri) => REGION_COLORS[colorOf[ri]];
    // each rule badge goes on a corner of its own region that no other region touches, if there is one
    const corners = []; const usedCorner = new Set();
    G.regions.forEach((rg, ri) => {
      if (rg.rule.t === 'none') return;
      let best = null;
      rg.cells.forEach(c => {
        const x = c % G.W, y = Math.floor(c / G.W);
        [[1, 1], [0, 1], [1, 0], [0, 0]].forEach(([qx, qy], pref) => {
          const px = x + qx, py = y + qy, key = px + ',' + py;
          let foreign = 0;
          [[px - 1, py - 1], [px, py - 1], [px - 1, py], [px, py]].forEach(([ax, ay]) => {
            const n = ay * G.W + ax;
            if (ax >= 0 && ay >= 0 && ax < G.W && ay < G.H && cellSet.has(n) && regionOf.get(n) !== ri) foreign++;
          });
          const score = foreign * 10 + (usedCorner.has(key) ? 100 : 0) + pref - y * 0.1 - x * 0.01;
          if (!best || score < best.score) best = { score, px, py, key, cx: x + 0.5, cy: y + 0.5 };
        });
      });
      usedCorner.add(best.key); corners[ri] = best;
    });
    const boardEl = h('div', { class: 'dm-board' });
    const tray = h('div', { class: 'dm-tray' });
    const after = h('div', { class: 'dm-after' });
    area.append(h('div', { class: 'dm-boardwrap' }, boardEl), h('p', { class: 'dm-tip' }, 'Tap a domino to select it, tap again to rotate, then tap the board. A region can be covered by halves of different dominoes.'), tray,
      h('div', { class: 'dm-btns' }, h('button', { class: 'btn', onclick: () => { st = fresh(); sel = -1; save(); draw(); after.innerHTML = ''; } }, 'Reset'), h('button', { class: 'btn', onclick: hint }, 'Hint')), after);
    // a hint puts one domino where the answer has it, moving anything that is in the way back to the tray
    function hint() {
      if (st.done) return;
      const want = G.solution.map(([c0, c1]) => c1 === c0 + 1 ? [c0, 0] : c1 === c0 + G.W ? [c0, 1] : c1 === c0 - 1 ? [c1, 2] : [c1, 3]);
      const right = (i) => st.place[i] === want[i][0] && st.rot[i] === want[i][1];
      const i = G.doms.findIndex((_, k) => !right(k));
      if (i < 0) return;
      const cells = new Set(G.solution[i]);
      st.place.forEach((p, k) => { if (p != null && k !== i && cellsFor(k, p, st.rot[k]).some(c => cells.has(c))) st.place[k] = null; });
      st.place[i] = want[i][0]; st.rot[i] = want[i][1]; st.hints = (st.hints || 0) + 1;
      sel = -1; save(); draw(); checkDone();
    }
    let cs = 52;
    function size() {
      const avail = Math.min(area.clientWidth || 340, 420) - 16;
      cs = Math.max(34, Math.min(60, Math.floor(avail / G.W)));
      boardEl.style.width = cs * G.W + 'px'; boardEl.style.height = cs * G.H + 'px';
      boardEl.style.setProperty('--cs', cs + 'px');
      area.style.setProperty('--cs', cs + 'px');
    }
    const save = () => store.set(key, st);
    // rotation: 0 = [a|b], 1 = a over b, 2 = [b|a], 3 = b over a. The anchor is always the top-left half.
    const OFF = [[1, 0], [0, 1], [1, 0], [0, 1]];
    function cellsFor(d, anchor, rot) {
      const x = anchor % G.W, y = Math.floor(anchor / G.W);
      const [dx, dy] = OFF[rot]; const x2 = x + dx, y2 = y + dy;
      if (x2 < 0 || y2 < 0 || x2 >= G.W || y2 >= G.H) return null;
      return [anchor, y2 * G.W + x2];
    }
    function occupied(except) {
      const m = new Map();
      st.place.forEach((p, i) => { if (p && i !== except) { const cc = cellsFor(i, p, st.rot[i]); m.set(cc[0], i); m.set(cc[1], i); } });
      return m;
    }
    function canPlace(d, anchor, rot) {
      const cc = cellsFor(d, anchor, rot); if (!cc) return null;
      const occ = occupied(d);
      if (!cc.every(c => cellSet.has(c) && !occ.has(c))) return null;
      return cc;
    }
    function tryPlace(d, cell) {
      // place so that the tapped cell holds the first half; if that fails try the other half or other rotations
      const tries = [[cell, st.rot[d]], [null, st.rot[d]], ...[0, 1, 2, 3].map(r => [cell, r])];
      for (const [a, r] of tries) {
        let anchor = a;
        if (anchor == null) { const [dx, dy] = OFF[r]; const x = cell % G.W - dx, y = Math.floor(cell / G.W) - dy; if (x < 0 || y < 0 || x >= G.W || y >= G.H) continue; anchor = y * G.W + x; }
        if (canPlace(d, anchor, r)) { st.place[d] = anchor; st.rot[d] = r; return true; }
      }
      return false;
    }
    function domEl(i, onBoard) {
      const [a, b] = G.doms[i];
      const rot = st.rot[i];
      const vertical = rot % 2 === 1;
      const first = rot < 2 ? a : b, second = rot < 2 ? b : a;
      const el = h('div', { class: 'dm-dom' + (vertical ? ' v' : '') + (sel === i ? ' sel' : '') + (onBoard ? ' placed' : ''), 'data-i': i },
        h('div', { class: 'dm-half', html: pipSvg(first) }), h('div', { class: 'dm-half', html: pipSvg(second) }));
      attachDrag(el, i);
      return el;
    }
    function draw() {
      if (!drag) clearGhosts();
      boardEl.innerHTML = '';
      for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) {
        const c = y * G.W + x;
        if (!cellSet.has(c)) continue;
        const ri = regionOf.get(c), rg = G.regions[ri];
        const same = (dx, dy) => { const xx = x + dx, yy = y + dy; const n = yy * G.W + xx; return xx >= 0 && yy >= 0 && xx < G.W && yy < G.H && cellSet.has(n) && regionOf.get(n) === ri; };
        const none = rg.rule.t === 'none';
        const el = h('div', { class: 'dm-cell' + (none ? ' plain' : ''), 'data-c': c, style: { left: x * cs + 'px', top: y * cs + 'px', '--rc': none ? 'transparent' : colorFor(ri) } });
        el.addEventListener('click', () => { if (sel >= 0 && !st.done) { if (tryPlace(sel, c)) { sel = -1; save(); draw(); checkDone(); } else toast("That domino doesn't fit there"); } });
        boardEl.appendChild(el);
        // region outline drawn above the dominoes so you can always see which squares belong together
        if (!none) {
          const ol = h('div', { class: 'dm-outline', style: { left: x * cs + 'px', top: y * cs + 'px', '--rc': colorFor(ri) } });
          ol.style.borderTopStyle = same(0, -1) ? 'none' : 'solid'; ol.style.borderBottomStyle = same(0, 1) ? 'none' : 'solid';
          ol.style.borderLeftStyle = same(-1, 0) ? 'none' : 'solid'; ol.style.borderRightStyle = same(1, 0) ? 'none' : 'solid';
          boardEl.appendChild(ol);
        }
      }
      const vals = placedValues();
      G.regions.forEach((rg, ri) => {
        if (rg.rule.t === 'none') return;
        const k = corners[ri];
        const full = rg.cells.every(c => vals.has(c));
        const state = full ? (ruleOk(rg.rule, rg.cells.map(c => vals.get(c))) ? ' ok' : ' bad') : '';
        // nudge the badge a little toward its own square so it reads as belonging to it
        const lx = k.px * cs + (k.cx - k.px) * 10, ly = k.py * cs + (k.cy - k.py) * 10;
        boardEl.appendChild(h('div', { class: 'dm-label' + state, style: { left: lx - 15 + 'px', top: ly - 15 + 'px', background: colorFor(ri) } }, h('span', {}, ruleText(rg.rule))));
      });
      st.place.forEach((p, i) => {
        if (p == null) return;
        const el = domEl(i, true);
        const x = p % G.W, y = Math.floor(p / G.W);
        el.style.left = (x * cs + 3) + 'px'; el.style.top = (y * cs + 3) + 'px';
        boardEl.appendChild(el);
      });
      tray.innerHTML = '';
      G.doms.forEach((_, i) => { if (st.place[i] == null) tray.appendChild(h('div', { class: 'dm-slot' }, domEl(i, false))); });
      if (!tray.children.length && !st.done) tray.appendChild(h('div', { class: 'dm-empty' }, 'All dominoes placed'));
    }
    function placedValues() {
      const val = new Map();
      st.place.forEach((p, i) => { if (p == null) return; const cc = cellsFor(i, p, st.rot[i]); const [a, b] = G.doms[i]; const f = st.rot[i] < 2 ? [a, b] : [b, a]; val.set(cc[0], f[0]); val.set(cc[1], f[1]); });
      return val;
    }
    function shade(hex) { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.round(v * 0.62)); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
    function checkDone() {
      G.regions.forEach(rg => delete rg.bad);
      if (st.place.some(p => p == null)) return;
      const val = new Map();
      st.place.forEach((p, i) => { const cc = cellsFor(i, p, st.rot[i]); const [a, b] = G.doms[i]; const f = st.rot[i] < 2 ? [a, b] : [b, a]; val.set(cc[0], f[0]); val.set(cc[1], f[1]); });
      let ok = true;
      G.regions.forEach(rg => { if (!ruleOk(rg.rule, rg.cells.map(c => val.get(c)))) { rg.bad = true; ok = false; } });
      if (ok) {
        st.done = true; save(); draw(); onDone && onDone(); celebrate();
        after.innerHTML = '';
        after.append(h('p', { class: 'dm-final' }, 'Solved! Every region checks out.'),
          h('button', { class: 'btn primary', onclick: () => shareResult(`${SITE_NAME} · Domino Logic (${L[1]}) ${fmtDate(dateForIndex(idx))}\nSolved!`) }, 'Share'));
      } else { draw(); toast('Not quite. Check the highlighted rules.', 2200); }
    }
    // One drag at a time. Movement and release are tracked on the window, so a drag can never get "stuck"
    // (a lost pointer capture used to leave a faded copy floating over the board and tray).
    let drag = null;
    function clearGhosts() {
      document.querySelectorAll('.dm-dom.ghost').forEach(g => g.remove());
      area.querySelectorAll('.dm-dom').forEach(d => { d.style.opacity = ''; });
    }
    function endDrag(e, cancelled) {
      const d = drag; if (!d) return;
      drag = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('blur', onCancel);
      const i = d.i;
      if (cancelled) { clearGhosts(); draw(); return; }
      if (!d.dragging) {
        // tap: select / rotate / pick up
        if (st.place[i] != null) { st.place[i] = null; sel = i; save(); draw(); return; }
        if (sel === i) st.rot[i] = (st.rot[i] + 1) % 4; else sel = i;
        save(); draw(); return;
      }
      const gr = d.ghost.getBoundingClientRect();
      clearGhosts();
      const vertical = st.rot[i] % 2 === 1;
      const hx = vertical ? gr.left + gr.width / 2 : gr.left + gr.width / 4, hy = vertical ? gr.top + gr.height / 4 : gr.top + gr.height / 2;
      const br = boardEl.getBoundingClientRect();
      const cx = Math.floor((hx - br.left) / cs), cy = Math.floor((hy - br.top) / cs);
      const prev = st.place[i];
      st.place[i] = null;
      if (cx >= 0 && cy >= 0 && cx < G.W && cy < G.H) {
        const anchor = cy * G.W + cx;
        if (canPlace(i, anchor, st.rot[i])) st.place[i] = anchor;
        else if (prev != null) { st.place[i] = prev; toast("That domino doesn't fit there"); }
      }
      sel = -1; save(); draw(); checkDone();
    }
    function onMove(e) {
      const d = drag; if (!d || e.pointerId !== d.ptr) return;
      if (!d.dragging && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 8) {
        d.dragging = true;
        const rect = d.el.getBoundingClientRect();
        const g = d.el.cloneNode(true); g.classList.add('ghost'); g.classList.remove('placed');
        g.style.width = rect.width + 'px'; g.style.height = rect.height + 'px';
        d.ox = d.sx - rect.left; d.oy = d.sy - rect.top; d.ghost = g;
        document.body.appendChild(g); d.el.style.opacity = '.25';
      }
      if (d.dragging) { d.ghost.style.left = e.clientX - d.ox + 'px'; d.ghost.style.top = e.clientY - d.oy + 'px'; }
    }
    function onUp(e) { if (drag && e.pointerId === drag.ptr) endDrag(e, false); }
    function onCancel() { endDrag(null, true); }
    function attachDrag(el, i) {
      el.addEventListener('pointerdown', (e) => {
        if (st.done || drag || (e.button != null && e.button > 0)) return;
        e.preventDefault(); e.stopPropagation();
        drag = { i, el, ptr: e.pointerId, sx: e.clientX, sy: e.clientY, dragging: false, ghost: null };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onCancel);
        window.addEventListener('blur', onCancel);
      });
    }
    const onResize = () => { size(); draw(); };
    window.addEventListener('resize', onResize);
    size(); draw();
    requestAnimationFrame(() => { size(); draw(); });
    if (st.done) { after.append(h('p', { class: 'dm-final' }, 'Solved! Every region checks out.')); }
    App.setKeyHandler((e) => { if ((e.key === 'r' || e.key === 'R' || e.key === ' ') && sel >= 0) { e.preventDefault(); st.rot[sel] = (st.rot[sel] + 1) % 4; save(); draw(); } });
    return () => { window.removeEventListener('resize', onResize); if (drag) endDrag(null, true); document.querySelectorAll('.dm-dom.ghost').forEach(g => g.remove()); };
  }
})();
