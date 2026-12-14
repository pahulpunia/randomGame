/* ===== Rungs: climb from one word to another, one letter at a time ===== */
(() => {
  const PUZ = DATA.ladders;
  const byLen = {};
  function wordsOf(L) { if (!byLen[L]) byLen[L] = new Set(dictWords().filter(w => w.length === L)); return byLen[L]; }
  const oneOff = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && ++d > 1) return false; return d === 1; };
  function path(from, to) {
    const W = wordsOf(from.length);
    const prev = { [from]: null }; const q = [from];
    for (let qi = 0; qi < q.length; qi++) {
      const u = q[qi];
      if (u === to) break;
      for (let i = 0; i < u.length; i++) for (let c = 97; c <= 122; c++) {
        const ch = String.fromCharCode(c); if (ch === u[i]) continue;
        const v = u.slice(0, i) + ch + u.slice(i + 1);
        if ((v === to || W.has(v)) && !(v in prev)) { prev[v] = u; q.push(v); }
      }
    }
    if (!(to in prev)) return null;
    const out = []; for (let v = to; v; v = prev[v]) out.unshift(v);
    return out;
  }
  App.register('rungs', {
    name: 'Rungs', color: '#7a6cf0', icon: ICONS.rungs,
    tagline: 'Change one letter at a time to reach the target word.',
    pool: PUZ.length,
    isSolved: (i) => store.get('rg:' + i, {}).status === 'won',
    isStarted: (i) => (store.get('rg:' + i, {}).steps || []).length > 0,
    help: `<p>Get from the top word to the bottom word by changing <b>one letter at a time</b>. Every step must be a real word.</p>
      <p>Example: COLD → CORD → CARD → WARD → WARM.</p>
      <p>Type each new word and press Enter. When your word is one letter away from the target, the ladder finishes itself. Try to match the par, the fewest steps possible.</p>
      <p>Tap ✕ on a rung to take it back. Stuck? A hint fills in the next word on a shortest route.</p>`,
    render(root, idx) {
      const P = PUZ[idx];
      const L = P.a.length;
      const key = 'rg:' + idx;
      const best = path(P.a, P.b);
      const par = best ? best.length - 1 : P.par;
      const st = store.get(key, { steps: [], hints: 0, status: 'playing' });
      let cur = '';
      const ladder = h('div', { class: 'rg-ladder', style: { '--n': L } });
      const info = h('div', { class: 'rg-info' });
      const kb = makeKeyboard(onKey);
      const after = h('div', { class: 'rg-after' });
      root.append(h('div', { class: 'rg-wrap' }, info, ladder,
        h('div', { class: 'rg-btns' }, h('button', { class: 'btn small', onclick: hint }, 'Hint'), h('button', { class: 'btn small', onclick: reveal }, 'Show a solution')), after), kb);
      const save = () => store.set(key, st);
      const last = () => st.steps.length ? st.steps[st.steps.length - 1] : P.a;
      function row(word, cls, prev, removable) {
        const r = h('div', { class: 'rg-row ' + cls });
        for (let i = 0; i < L; i++) r.appendChild(h('span', { class: 'rg-tile' + (prev && word[i] && word[i] !== prev[i] ? ' changed' : '') + (word[i] ? ' filled' : '') }, (word[i] || '').toUpperCase()));
        if (removable) r.appendChild(h('button', { class: 'rg-x', 'aria-label': 'Remove this step', onclick: () => { st.steps.splice(removable - 1); save(); draw(); } }, '✕'));
        return r;
      }
      function draw() {
        ladder.innerHTML = '';
        ladder.appendChild(row(P.a, 'end start'));
        let prev = P.a;
        st.steps.forEach((w, i) => { const done = st.status === 'won' && w === P.b; ladder.appendChild(row(w, done ? 'end goal reached' : 'step', prev, st.status === 'playing' ? i + 1 : 0)); prev = w; });
        if (st.status === 'playing') ladder.appendChild(row(cur, 'input', null));
        if (!(st.status === 'won')) ladder.appendChild(row(P.b, 'end goal'));
        const n = st.steps.length;
        info.innerHTML = '';
        info.append(h('span', {}, h('b', {}, String(n)), ` step${n === 1 ? '' : 's'}`), h('span', {}, 'Par ', h('b', {}, String(par))), ...(st.hints ? [h('span', {}, `${st.hints} hint${st.hints > 1 ? 's' : ''}`)] : []));
      }
      function fail(msg) { toast(msg); const r = ladder.querySelector('.rg-row.input'); if (r) { r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake'); } vibrate(60); }
      function accept(w) {
        st.steps.push(w);
        if (w !== P.b && oneOff(w, P.b)) st.steps.push(P.b);
        if (st.steps[st.steps.length - 1] === P.b) { st.status = 'won'; save(); draw(); finish(true); return; }
        save(); draw();
      }
      function submit() {
        const w = cur;
        if (w.length < L) return fail('Not enough letters');
        const p = last();
        if (!oneOff(w, p)) return fail('Change exactly one letter');
        if (w !== P.b && !wordsOf(L).has(w)) return fail('Not in word list');
        if (w === P.a || st.steps.includes(w)) return fail('Already used');
        cur = ''; accept(w);
      }
      function hint() {
        if (st.status !== 'playing') return;
        const p = path(last(), P.b);
        if (!p || p.length < 2) { toast('No route from here. Try removing a step.'); return; }
        st.hints++; cur = ''; accept(p[1]);
      }
      function reveal() {
        if (!best) return;
        modal('One shortest route', h('div', { class: 'rg-sol' }, ...best.map(w => h('div', {}, w.toUpperCase())), h('p', {}, `${par} steps. Other routes may work too.`)));
      }
      function finish(party) {
        const n = st.steps.length;
        if (party) celebrate();
        after.innerHTML = '';
        after.append(h('p', { class: 'rg-final' }, n <= par ? (st.hints ? `Solved at par with ${st.hints} hint${st.hints > 1 ? 's' : ''}.` : 'Par! The shortest possible ladder.') : `Solved in ${n} steps (par ${par}).`),
          h('button', { class: 'btn primary', onclick: () => shareResult(`${SITE_NAME} · Rungs ${App.curLabel}\n${P.a.toUpperCase()} → ${P.b.toUpperCase()}\n${n} steps (par ${par})${st.hints ? ` · ${st.hints} hints` : ''}`) }, 'Share'));
      }
      function onKey(k) {
        if (st.status !== 'playing') return;
        if (k === 'Enter') return submit();
        if (k === 'Backspace') { cur = cur.slice(0, -1); draw(); return; }
        if (/^[a-z]$/.test(k) && cur.length < L) { cur += k; draw(); }
      }
      App.setKeyHandler((e) => {
        if (e.key === 'Enter' || e.key === 'Backspace') { e.preventDefault(); onKey(e.key); }
        else if (/^[a-zA-Z]$/.test(e.key)) onKey(e.key.toLowerCase());
      });
      draw();
      if (st.status === 'won') finish(false);
      window.__rgDebug = { best };
    }
  });
})();
