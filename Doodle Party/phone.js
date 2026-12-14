/* Doodle Telephone: everyone writes a sentence, then the "books" go round: draw the sentence you get,
   describe the drawing you get, and so on. At the end the host flips through every book for everyone.
   Book b at step k is done by order[(b + k) % N]. Sentences live in the state (they're small); drawings are
   sent once as events ({t:'blob'}) and kept by everyone, and anyone missing one asks for it ({t:'want'}).  */
(function () {
  'use strict';
  const TIMES = { fast: { write: 30, draw: 60, desc: 30 }, normal: { write: 45, draw: 100, desc: 45 }, slow: { write: 70, draw: 160, desc: 70 } };
  const GRACE = 3000;            // after the deadline, wait this long for late submissions before skipping them
  const kind = (k) => k === 0 ? 'write' : k % 2 ? 'draw' : 'desc';
  const K = (b, k) => b + ':' + k;
  const N = (s) => s.order.length;
  const bookOf = (s, pid, k) => { const i = s.order.indexOf(pid); return i < 0 ? -1 : ((i - k) % N(s) + N(s)) % N(s); };
  const holder = (s, b, k) => s.order[(b + k) % N(s)];
  const stepMs = (s, k) => TIMES[s.speed][kind(k)] * 1000;

  function nextStep(s, now) {
    if (s.step + 1 >= s.steps) return Object.assign({}, s, { sub: 'reveal', rv: { b: 0, k: 0 }, deadline: null });
    const step = s.step + 1;
    return Object.assign({}, s, { step, deadline: now + stepMs(s, step), total: stepMs(s, step) });
  }
  const stepDone = (s) => { for (let b = 0; b < N(s); b++) if (!s.done[K(b, s.step)]) return false; return true; };

  const Phone = {
    init(players, cfg, now) {
      const order = shuffle(players.map(p => p.id));
      const s = { gid: rid(8), players, order, steps: Math.max(order.length, 3), step: 0, speed: cfg.speed, texts: {}, done: {}, sub: 'play', rv: null };
      return Object.assign(s, { deadline: now + stepMs(s, 0), total: stepMs(s, 0) });
    },
    advance(s, now) {
      if (s.sub !== 'play') return null;
      let done = null;
      for (let b = 0; b < N(s); b++) {
        const key = K(b, s.step);
        if (s.done[key]) continue;
        if (!present(holder(s, b, s.step)) || now > s.deadline + GRACE) { done = done || Object.assign({}, s.done); done[key] = 2; }
      }
      if (!done) return null;
      const n = Object.assign({}, s, { done });
      return stepDone(n) ? nextStep(n, now) : n;
    },
    reduce(s, a, pid, now) {
      if (a.sub) {
        if (s.sub !== 'play' || a.sub.k !== s.step) return null;
        const b = bookOf(s, pid, s.step); if (b < 0) return null;
        const key = K(b, s.step);
        if (s.done[key]) return null;
        const n = Object.assign({}, s, { done: Object.assign({}, s.done, { [key]: 1 }) });
        if (kind(s.step) !== 'draw') n.texts = Object.assign({}, s.texts, { [key]: String(a.sub.text || '').replace(/\s+/g, ' ').trim().slice(0, 140) });
        return stepDone(n) ? nextStep(n, now) : n;
      }
      const isHost = App.room && pid === App.room.me;    // reduce runs on the host, so "me" is the host
      if (a.page && isHost && (s.sub === 'reveal')) {
        let { b, k } = s.rv;
        if (k < s.steps - 1) k++;
        else if (b < N(s) - 1) { b++; k = 0; }
        else return Object.assign({}, s, { sub: 'done', rv: null });
        return Object.assign({}, s, { rv: { b, k } });
      }
      if (a.skipBook && isHost && s.sub === 'reveal') {
        const b = s.rv.b;
        return b < N(s) - 1 ? Object.assign({}, s, { rv: { b: b + 1, k: 0 } }) : Object.assign({}, s, { sub: 'done', rv: null });
      }
      return null;
    }
  };

  /* ---------- drawings, shared by everyone ---------- */
  const Blobs = {
    map: new Map(), wantAt: {}, ansT: {}, listeners: new Set(),
    get(k) {
      if (this.map.has(k)) return this.map.get(k);
      try { const v = sessionStorage.getItem('dp:blob:' + k); if (v) { const o = JSON.parse(v); this.map.set(k, o); return o; } } catch (e) {}
      return null;
    },
    put(k, ops) {
      this.map.set(k, ops);
      try { sessionStorage.setItem('dp:blob:' + k, JSON.stringify(ops)); } catch (e) {}
      this.listeners.forEach(f => f(k));
    },
    forget(exceptGid) {
      try { for (let i = sessionStorage.length - 1; i >= 0; i--) { const k = sessionStorage.key(i); if (/^dp:(blob|draft):/.test(k) && !k.includes(exceptGid)) sessionStorage.removeItem(k); } } catch (e) {}
      for (const k of [...this.map.keys()]) if (!k.startsWith(exceptGid)) this.map.delete(k);
    },
    want(keys) {
      keys = keys.filter(k => !this.get(k) && Date.now() - (this.wantAt[k] || 0) > 2500);
      if (!keys.length) return;
      keys.forEach(k => this.wantAt[k] = Date.now());
      App.room.emit({ t: 'want', keys });
    },
    send(k) { const ops = this.get(k); if (ops) App.room.emit({ t: 'blob', key: k, ops }); },
    onEvent(d) {
      if (d.t === 'blob' && typeof d.key === 'string' && Array.isArray(d.ops)) {
        clearTimeout(this.ansT[d.key]);
        if (!this.get(d.key)) this.put(d.key, d.ops);
      } else if (d.t === 'want' && Array.isArray(d.keys)) {
        for (const k of d.keys.slice(0, 40)) if (this.get(k)) {
          clearTimeout(this.ansT[k]);
          this.ansT[k] = setTimeout(() => this.send(k), 120 + Math.random() * 700);
        }
      }
    }
  };
  Phone.onEvent = (d) => { if (d.t === 'blob' || d.t === 'want') Blobs.onEvent(d); };
  const bkey = (s, b, k) => `${s.gid}:${b}:${k}`;

  /* ---------- screen ---------- */
  Phone.View = function () {
    const el = h('div', { class: 'phone' });
    let s = null, key = null, screen = null, gid = null;
    const submitted = {};
    const onBlob = () => { if (screen && screen.blob) screen.blob(); };
    Blobs.listeners.add(onBlob);

    function update(st) {
      s = st;
      if (s.gid !== gid) { gid = s.gid; Blobs.forget(gid); }
      const me = App.room.me, seat = s.order.includes(me);
      const myBook = bookOf(s, me, s.step);
      let k2;
      if (s.sub === 'play') k2 = !seat ? `${gid}|spec|${s.step}` : `${gid}|play|${s.step}|${s.done[K(myBook, s.step)] || submitted[bkey(s, myBook, s.step)] ? 'wait' : 'go'}`;
      else if (s.sub === 'reveal') k2 = `${gid}|reveal|${s.rv.b}`;
      else k2 = `${gid}|done`;
      if (k2 !== key) {
        key = k2;
        if (screen && screen.destroy) screen.destroy();
        screen = s.sub === 'reveal' ? Reveal() : s.sub === 'done' ? Album() : (!seat || k2.endsWith('wait')) ? Wait(!seat) : Task(myBook);
        el.replaceChildren(screen.el);
        if (s.sub === 'play' && !k2.endsWith('wait') && seat) Sfx.turn();
      }
      if (screen.update) screen.update();
    }
    function tick() {
      if (!s) return;
      if (screen && screen.tick) screen.tick();
    }

    function header(title, timer) {
      const steps = h('div', { class: 'p-steps' }, Array.from({ length: s.steps }, (_, k) =>
        h('i', { class: [kind(k), k < s.step ? 'past' : '', k === s.step ? 'now' : ''].join(' '), title: kind(k) })));
      return h('div', { class: 'p-head' }, h('div', {}, h('small', {}, `Step ${s.step + 1} of ${s.steps}`), h('h2', {}, title)), steps, timer);
    }

    // one task: write / draw / describe
    function Task(b) {
      const step = s.step, kd = kind(step), mkey = bkey(s, b, step);
      const timer = timerEl();
      const prevKey = K(b, step - 1);
      const prevText = step > 0 ? s.texts[prevKey] : null;
      const prevMissing = step > 0 && s.done[prevKey] === 2;
      let board = null, tb = null, ta = null, shown = null;
      const draftKey = 'dp:draft:' + mkey;
      const done = h('button', { class: 'btn big primary done-btn', onclick: () => submit() }, h('span', { html: ICONS.check }), ' Done');
      let body;
      if (kd === 'write' || kd === 'desc') {
        ta = h('textarea', { class: 'field p-text', maxlength: 140, rows: 2, placeholder: kd === 'write' ? 'e.g. A cat running for president' : 'Describe what you see...' });
        try { ta.value = sessionStorage.getItem(draftKey) || ''; } catch (e) {}
        ta.addEventListener('input', () => { try { sessionStorage.setItem(draftKey, ta.value); } catch (e) {} });
        ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } });
        const idea = kd === 'write' ? h('button', { class: 'btn', onclick: () => { ta.value = IDEAS[Math.floor(Math.random() * IDEAS.length)]; ta.dispatchEvent(new Event('input')); ta.focus(); } }, h('span', { html: ICONS.dice }), ' Give me an idea') : null;
        if (kd === 'desc') {
          const cv = h('canvas', { class: 'board' });
          shown = new Doodle.Board(cv, { input: false });
          body = h('div', { class: 'p-task desc' }, header('What is this drawing?', timer),
            h('div', { class: 'board-wrap static' }, cv, h('div', { class: 'ov-note', hidden: true })),
            h('div', { class: 'p-answer' }, ta, done));
        } else {
          body = h('div', { class: 'p-task write' }, header('Write a sentence for someone to draw', timer),
            h('div', { class: 'p-paper' }, h('p', { class: 'muted' }, 'Something fun, weird or hard to draw. Keep it short.'), ta,
              h('div', { class: 'row' }, idea, h('div', { class: 'grow' }), done)));
        }
        setTimeout(() => ta.focus(), 60);
      } else {
        const cv = h('canvas', { class: 'board' });
        board = new Doodle.Board(cv, { onChange: () => { try { sessionStorage.setItem(draftKey, JSON.stringify(board.ops)); } catch (e) {} } });
        try { board.reset(JSON.parse(sessionStorage.getItem(draftKey) || '[]')); } catch (e) {}
        board.setEditable(true);
        const tbHost = h('div', { class: 'tb-host' });
        tb = Doodle.toolbar(board, tbHost);
        body = h('div', { class: 'p-task draw' }, header('Draw this', timer),
          h('div', { class: 'p-prompt' }, prevMissing || !prevText ? h('i', { class: 'muted', text: "They didn't write anything. Draw whatever you like!" }) : h('q', { text: prevText })),
          h('div', { class: 'board-wrap' }, cv), h('div', { class: 'p-tools' }, tbHost, done));
      }
      function fillShown() {
        if (!shown) return;
        const note = body.querySelector('.ov-note');
        if (prevMissing) { note.hidden = false; note.textContent = "They didn't draw anything. Make something up!"; return; }
        const ops = Blobs.get(bkey(s, b, step - 1));
        if (ops) { if (!shown.loaded) { shown.loaded = true; shown.reset(ops); } note.hidden = true; }
        else { note.hidden = false; note.textContent = 'Loading the drawing...'; Blobs.want([bkey(s, b, step - 1)]); }
      }
      function submit() {
        if (submitted[mkey]) return;
        submitted[mkey] = true;
        if (board) {
          board.setEditable(false);
          Blobs.put(mkey, Doodle.visible(board.ops));
          Blobs.send(mkey);
          App.room.act({ sub: { k: step } });
        } else App.room.act({ sub: { k: step, text: ta.value } });
        App.render();
      }
      fillShown();
      return {
        el: body,
        blob: fillShown,
        tick() {
          setTimer(timer, s.deadline, s.total);
          if (shown && !shown.loaded) fillShown();
          if (!submitted[mkey] && s.step === step && App.room.now() >= s.deadline - 700) submit();   // time's up: hand in what's there
        },
        destroy() { if (tb) tb.destroy(); }
      };
    }

    function Wait(spectator) {
      const timer = timerEl();
      const chips = h('div', { class: 'p-chips' });
      const box = h('div', { class: 'p-wait card' },
        spectator ? h('h2', {}, 'A game is in progress') : h('h2', {}, 'Nice! Waiting for the others...'),
        spectator ? h('p', { class: 'muted' }, "You'll be in the next one. You can watch the books when they're revealed.") : null,
        timer, chips);
      return {
        el: h('div', { class: 'p-wait-wrap' }, box),
        update() {
          chips.replaceChildren(...s.order.map(id => {
            const d = s.done[K(bookOf(s, id, s.step), s.step)];
            return h('span', { class: 'chip ' + (d ? 'done' : '') + (present(id) ? '' : ' off') }, avatar(id, nameOf(s, id), 26), nameOf(s, id), d ? h('i', { html: ICONS.check }) : h('i', { class: 'dots' }));
          }));
        },
        tick() { setTimer(timer, s.deadline, s.total); }
      };
    }

    // one entry of a book: who did it, and the sentence or drawing
    function entry(b, k, animate) {
      const who = holder(s, b, k), st = s.done[K(b, k)];
      const head = h('div', { class: 'e-who' }, avatar(who, nameOf(s, who), 28), h('b', { text: nameOf(s, who) }),
        h('span', { class: 'muted', text: k === 0 ? 'wrote' : kind(k) === 'draw' ? 'drew' : 'thought it was' }));
      if (kind(k) !== 'draw') {
        const t = s.texts[K(b, k)];
        return { el: h('div', { class: 'entry text ' + (k % 2 ? 'r' : 'l') }, head, h('div', { class: 'bubble' + (t ? '' : ' empty'), text: t || '(nothing written)' })), fill() {} };
      }
      const cv = h('canvas', { class: 'board' }), bd = new Doodle.Board(cv, { input: false });
      const note = h('div', { class: 'ov-note' });
      const e = { el: h('div', { class: 'entry draw ' + (k % 2 ? 'r' : 'l') }, head, h('div', { class: 'board-wrap static' }, cv, note)), bd, ok: false };
      e.fill = () => {
        if (e.ok) return;
        if (st === 2) { note.textContent = '(nothing drawn)'; e.ok = true; return; }
        const ops = Blobs.get(bkey(s, b, k));
        if (!ops) { note.textContent = 'Loading drawing...'; Blobs.want([bkey(s, b, k)]); return; }
        e.ok = true; note.hidden = true;
        if (animate) bd.play(ops, Math.min(4500, 1200 + ops.length * 25)); else bd.reset(ops);
      };
      e.fill();
      return e;
    }

    function Reveal() {
      const b = s.rv.b, owner = holder(s, b, 0);
      const list = h('div', { class: 'entries' });
      const next = h('button', { class: 'btn big primary', onclick: () => App.room.act({ page: 1 }) });
      const skip = h('button', { class: 'btn ghost', onclick: () => App.room.act({ skipBook: 1 }) }, 'Skip to next book');
      const foot = h('div', { class: 'album-foot' });
      const el2 = h('div', { class: 'album card' },
        h('div', { class: 'album-head' }, h('span', { class: 'book-ico', html: ICONS.book }), h('h2', {}, `${nameOf(s, owner)}'s book`),
          h('span', { class: 'muted', text: `Book ${b + 1} of ${s.order.length}` })), list, foot);
      const shownE = [];
      // ask for every drawing in this book now, so they're here by the time their page comes up
      Blobs.want(Array.from({ length: s.steps }, (_, k) => k).filter(k => kind(k) === 'draw' && s.done[K(b, k)] === 1).map(k => bkey(s, b, k)));
      return {
        el: el2,
        update() {
          if (s.sub !== 'reveal' || s.rv.b !== b) return;
          while (shownE.length <= s.rv.k) {
            const e = entry(b, shownE.length, true);
            shownE.push(e); list.appendChild(e.el);
            requestAnimationFrame(() => e.el.scrollIntoView({ behavior: 'smooth', block: 'end' }));
            Sfx.tick();
          }
          const host = App.room.isHost(), last = s.rv.k >= s.steps - 1;
          next.textContent = !last ? 'Next page' : b < s.order.length - 1 ? 'Next book' : 'Finish';
          foot.replaceChildren(...(host ? (last ? [next] : [skip, next]) : [h('p', { class: 'muted' }, `${nameOf(s, App.room.hostId()) || 'The host'} is turning the pages`)]));
        },
        blob() { shownE.forEach(e => e.fill()); },
        tick() { shownE.forEach(e => { if (!e.ok) e.fill(); }); }
      };
    }

    function Album() {
      let cur = 0;
      const tabs = h('div', { class: 'tabs' });
      const list = h('div', { class: 'entries' });
      let ents = [];
      const host = App.room.isHost();
      function show(b) {
        cur = b;
        tabs.querySelectorAll('button').forEach((t, i) => t.classList.toggle('on', i === b));
        ents = Array.from({ length: s.steps }, (_, k) => entry(b, k, false));
        list.replaceChildren(...ents.map(e => e.el));
      }
      tabs.append(...s.order.map((id, b) => h('button', { class: 'tab', onclick: () => show(b) }, avatar(id, nameOf(s, id), 22), nameOf(s, id))));
      Blobs.want(Object.keys(s.done).filter(k => s.done[k] === 1 && kind(+k.split(':')[1]) === 'draw').map(k => `${s.gid}:${k}`));
      const el2 = h('div', { class: 'album card done' },
        h('div', { class: 'album-head' }, h('h2', {}, 'All the books'), h('div', { class: 'grow' }),
          h('button', { class: 'btn', onclick: () => saveImage(cur) }, 'Save this book as an image')),
        tabs, list,
        h('div', { class: 'album-foot' }, host ? [
          h('button', { class: 'btn big primary', onclick: () => { App.room.act({ lobby: true }); App.room.act({ start: true }); } }, 'Play again'),
          h('button', { class: 'btn big', onclick: () => App.room.act({ lobby: true }) }, 'Back to lobby')]
          : h('p', { class: 'muted' }, 'Waiting for the host to start another game...')));
      show(0);
      Sfx.end();
      return { el: el2, blob() { ents.forEach(e => e.fill()); }, tick() { ents.forEach(e => { if (e.fill && !e.ok && e.bd) e.fill(); }); } };
    }

    // one tall picture of a whole book
    function saveImage(b) {
      const W = 800, pad = 28, items = [];
      const c = document.createElement('canvas'), x = c.getContext('2d');
      x.font = '600 30px Nunito, sans-serif';
      const wrapText = (t) => { const words = t.split(' '), lines = []; let line = ''; for (const w of words) { const tt = line ? line + ' ' + w : w; if (x.measureText(tt).width > W - pad * 4 && line) { lines.push(line); line = w; } else line = tt; } if (line) lines.push(line); return lines; };
      let y = 90;
      for (let k = 0; k < s.steps; k++) {
        const who = nameOf(s, holder(s, b, k));
        if (kind(k) === 'draw') { items.push({ k, who, y, hgt: 600 * (W - pad * 2) / 800 + 40 }); }
        else { const lines = wrapText(s.texts[K(b, k)] || '(nothing written)'); items.push({ k, who, y, lines, hgt: lines.length * 40 + 70 }); }
        y += items[items.length - 1].hgt + 20;
      }
      c.width = W; c.height = y + 20;
      x.fillStyle = '#f6efe2'; x.fillRect(0, 0, W, c.height);
      x.fillStyle = '#1d1b26'; x.font = '800 36px Nunito, sans-serif';
      x.fillText(`${nameOf(s, holder(s, b, 0))}'s book`, pad, 56);
      for (const it of items) {
        x.font = '700 20px Nunito, sans-serif'; x.fillStyle = '#6b6577';
        x.fillText(it.who, pad, it.y + 20);
        if (it.lines) {
          x.fillStyle = '#fff'; x.strokeStyle = '#1d1b26'; x.lineWidth = 3;
          x.beginPath(); x.roundRect(pad, it.y + 32, W - pad * 2, it.hgt - 40, 16); x.fill(); x.stroke();
          x.fillStyle = '#1d1b26'; x.font = '600 30px Nunito, sans-serif';
          it.lines.forEach((l, i) => x.fillText(l, pad * 2, it.y + 76 + i * 40));
        } else {
          const tmp = document.createElement('canvas'), bd = new Doodle.Board(tmp, { input: false });
          const ops = Blobs.get(bkey(s, b, it.k)); if (ops) bd.reset(ops);
          const w = W - pad * 2, hh = 600 * w / 800;
          x.drawImage(tmp, pad, it.y + 32, w, hh);
          x.strokeStyle = '#1d1b26'; x.lineWidth = 3; x.strokeRect(pad, it.y + 32, w, hh);
        }
      }
      const a = document.createElement('a');
      a.download = `doodle-telephone-${nameOf(s, holder(s, b, 0)).replace(/[^a-z0-9]+/gi, '-')}.png`;
      a.href = c.toDataURL('image/png'); a.click();
    }

    return { el, update, tick, destroy() { Blobs.listeners.delete(onBlob); if (screen && screen.destroy) screen.destroy(); } };
  };

  MODES.phone = Phone;
})();
