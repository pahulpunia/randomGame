/* Doodle Party: the drawing board shared by both games.
   Every drawing is a list of small "ops" on a fixed 800x600 canvas, so it looks the same on every screen
   (the canvas is only scaled with CSS) and can be sent over the network, saved, and replayed stroke by stroke.
     ['s', id, color, size, x0, y0, x1, y1, ...]   a piece of a brush/eraser stroke (one stroke = several pieces, same id)
     ['f', id, color, x, y]                          bucket fill
     ['c', id]                                       clear
     ['u']                                           undo: removes everything with the last id still showing   */
(function () {
  'use strict';
  const W = 800, H = 600, PAPER = '#ffffff';

  const PALETTE = ['#1d1b26', '#ffffff', '#7c7a86', '#c9c6cf', '#e8412c', '#ff9b8a', '#f58b1f', '#ffcf8a',
    '#f7c82f', '#fff08f', '#3aa845', '#a8e0a0', '#118c7e', '#2c7be5', '#9dcbff', '#3b3fb5', '#8a3fd1',
    '#d4a6ff', '#e0357d', '#ffb0d0', '#7a4a2b', '#d2b48c'];
  const SIZES = [3, 7, 14, 26, 44];

  // What is on the paper after undos: the ops that still count, in order.
  function visible(ops) {
    const out = [], ids = [];
    for (const o of ops) {
      if (o[0] === 'u') {
        const id = ids.pop();
        if (id != null) for (let i = out.length - 1; i >= 0; i--) if (out[i][1] === id) out.splice(i, 1);
      } else {
        out.push(o);
        if (ids[ids.length - 1] !== o[1]) ids.push(o[1]);
      }
    }
    return out;
  }

  function hexRgb(hex) {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
    return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [0, 0, 0];
  }

  // Scanline flood fill with a little tolerance, so antialiased edges don't leave a pale halo.
  function floodFill(ctx, sx, sy, color) {
    sx = Math.max(0, Math.min(W - 1, sx | 0)); sy = Math.max(0, Math.min(H - 1, sy | 0));
    const img = ctx.getImageData(0, 0, W, H), d = img.data;
    const at = (sy * W + sx) * 4;
    const tr = d[at], tg = d[at + 1], tb = d[at + 2];
    const [fr, fg, fb] = hexRgb(color);
    if (Math.abs(tr - fr) < 6 && Math.abs(tg - fg) < 6 && Math.abs(tb - fb) < 6) return;
    const TOL = 60;
    const seen = new Uint8Array(W * H);
    const ok = (p) => {
      if (seen[p]) return false;
      const i = p * 4;
      return Math.abs(d[i] - tr) + Math.abs(d[i + 1] - tg) + Math.abs(d[i + 2] - tb) <= TOL;
    };
    const set = (p) => { seen[p] = 1; const i = p * 4; d[i] = fr; d[i + 1] = fg; d[i + 2] = fb; d[i + 3] = 255; };
    const stack = [sx, sy];
    while (stack.length) {
      const y = stack.pop(), x0 = stack.pop();
      let x = x0;
      const row = y * W;
      if (!ok(row + x)) continue;
      while (x > 0 && ok(row + x - 1)) x--;
      let up = false, down = false;
      for (; x < W && ok(row + x); x++) {
        set(row + x);
        if (y > 0) { const u = ok(row - W + x); if (u && !up) stack.push(x, y - 1); up = u; }
        if (y < H - 1) { const dn = ok(row + W + x); if (dn && !down) stack.push(x, y + 1); down = dn; }
      }
    }
    // grow the fill one pixel into the antialiased edge it stopped at
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = y * W + x;
      if (seen[p]) continue;
      if ((x > 0 && seen[p - 1] === 1) || (x < W - 1 && seen[p + 1] === 1) || (y > 0 && seen[p - W] === 1) || (y < H - 1 && seen[p + W] === 1)) {
        const i = p * 4;
        const lum = d[i] + d[i + 1] + d[i + 2], tl = tr + tg + tb;
        if (Math.abs(lum - tl) < 300) { seen[p] = 2; d[i] = (d[i] + fr) >> 1; d[i + 1] = (d[i + 1] + fg) >> 1; d[i + 2] = (d[i + 2] + fb) >> 1; }
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function drawOp(ctx, o) {
    if (o[0] === 's') {
      const c = o[2], sz = o[3];
      ctx.strokeStyle = ctx.fillStyle = c; ctx.lineWidth = sz; ctx.lineCap = ctx.lineJoin = 'round';
      if (o.length <= 6) { ctx.beginPath(); ctx.arc(o[4], o[5], sz / 2, 0, Math.PI * 2); ctx.fill(); return; }
      ctx.beginPath(); ctx.moveTo(o[4], o[5]);
      for (let i = 6; i < o.length; i += 2) ctx.lineTo(o[i], o[i + 1]);
      ctx.stroke();
    } else if (o[0] === 'f') floodFill(ctx, o[3], o[4], o[2]);
    else if (o[0] === 'c') { ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H); }
  }

  class Board {
    constructor(canvas, opts = {}) {
      this.c = canvas; canvas.width = W; canvas.height = H;
      this.ctx = canvas.getContext('2d', { willReadFrequently: true });
      this.opts = opts; this.ops = []; this.nextId = 1;
      this.editable = false; this.tool = 'brush'; this.color = PALETTE[0]; this.size = SIZES[1];
      this.cur = null; this.anim = 0;
      this.redraw();
      if (opts.input !== false) this.bind();
    }
    get blank() { return visible(this.ops).length === 0; }
    paper() { this.ctx.fillStyle = PAPER; this.ctx.fillRect(0, 0, W, H); }
    redraw() { this.stop(); this.paper(); for (const o of visible(this.ops)) drawOp(this.ctx, o); }
    reset(ops) {
      this.endStroke(false);
      this.ops = (ops || []).slice();
      this.nextId = 1 + this.ops.reduce((m, o) => typeof o[1] === 'number' ? Math.max(m, o[1]) : m, 0);
      this.redraw();
    }
    apply(o) {                       // an op from someone else (or a replay)
      this.ops.push(o);
      if (o[0] === 'u') this.redraw(); else drawOp(this.ctx, o);
    }
    commit(o, drawn) {               // an op I made
      this.ops.push(o);
      if (!drawn) { if (o[0] === 'u') this.redraw(); else drawOp(this.ctx, o); }
      if (this.opts.onOp) this.opts.onOp(o);
      if (this.opts.onChange) this.opts.onChange();
    }
    undo() { if (!this.editable) return; this.endStroke(true); if (!this.blank) this.commit(['u']); }
    clear() { if (!this.editable) return; this.endStroke(true); if (!this.blank) this.commit(['c', this.nextId++]); }
    setEditable(on) { if (!on) this.endStroke(true); this.editable = !!on; this.c.classList.toggle('editable', !!on); this.cursor(); }

    /* --- input --- */
    bind() {
      const c = this.c;
      c.style.touchAction = 'none';
      c.addEventListener('pointerdown', (e) => this.down(e));
      c.addEventListener('pointermove', (e) => { this.hover(e); this.move(e); });
      c.addEventListener('pointerup', () => this.endStroke(true));
      c.addEventListener('pointercancel', () => this.endStroke(true));
      c.addEventListener('pointerleave', () => { if (this.ring) this.ring.style.display = 'none'; });
      c.addEventListener('contextmenu', (e) => { if (this.editable) e.preventDefault(); });
    }
    pt(e) {
      const r = this.c.getBoundingClientRect();
      return { x: Math.round(Math.max(0, Math.min(W, (e.clientX - r.left) / r.width * W))), y: Math.round(Math.max(0, Math.min(H, (e.clientY - r.top) / r.height * H))) };
    }
    down(e) {
      if (!this.editable || (e.button && e.button !== 0)) return;
      e.preventDefault();
      try { this.c.setPointerCapture(e.pointerId); } catch (err) {}
      const p = this.pt(e);
      if (this.tool === 'fill') { this.commit(['f', this.nextId++, this.color, p.x, p.y]); return; }
      const color = this.tool === 'eraser' ? PAPER : this.color;
      this.cur = { id: this.nextId++, color, size: this.size, pend: [p.x, p.y], last: p, sent: false };
      drawOp(this.ctx, ['s', 0, color, this.size, p.x, p.y]);
      clearInterval(this.flushT);
      this.flushT = setInterval(() => this.flush(false), 60);
    }
    move(e) {
      const cur = this.cur; if (!cur) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of (evs.length ? evs : [e])) {
        const p = this.pt(ev);
        if (Math.hypot(p.x - cur.last.x, p.y - cur.last.y) < 1.5) continue;
        drawOp(this.ctx, ['s', 0, cur.color, cur.size, cur.last.x, cur.last.y, p.x, p.y]);
        cur.pend.push(p.x, p.y); cur.last = p;
      }
    }
    flush(final) {
      const cur = this.cur; if (!cur) return;
      if (cur.pend.length > 2) {
        this.commit(['s', cur.id, cur.color, cur.size, ...cur.pend], true);
        cur.sent = true; cur.pend = [cur.last.x, cur.last.y];
      } else if (final && !cur.sent) {
        this.commit(['s', cur.id, cur.color, cur.size, ...cur.pend], true); cur.sent = true;
      }
    }
    endStroke(send) {
      if (!this.cur) return;
      clearInterval(this.flushT);
      if (send) this.flush(true);
      this.cur = null;
    }
    // a circle that shows the brush size under the pointer
    hover(e) {
      if (!this.ring) {
        if (!this.c.parentElement) return;
        this.ring = document.createElement('div'); this.ring.className = 'brush-ring';
        this.c.parentElement.appendChild(this.ring);
      }
      if (!this.editable || this.tool === 'fill' || e.pointerType === 'touch') { this.ring.style.display = 'none'; return; }
      const r = this.c.getBoundingClientRect(), pr = this.c.parentElement.getBoundingClientRect();
      const d = Math.max(4, this.size * r.width / W);
      Object.assign(this.ring.style, { display: 'block', width: d + 'px', height: d + 'px', left: (e.clientX - pr.left - d / 2) + 'px', top: (e.clientY - pr.top - d / 2) + 'px' });
    }
    cursor() { this.c.dataset.tool = this.editable ? this.tool : 'none'; }

    /* --- replay: draws the visible ops again bit by bit over `ms` milliseconds --- */
    play(ops, ms = 2600, done) {
      this.stop();
      const vis = visible(ops || this.ops);
      this.ops = (ops || this.ops).slice();
      const cost = (o) => o[0] === 's' ? Math.max(1, (o.length - 4) / 2 - 1) : 25;
      const total = vis.reduce((n, o) => n + cost(o), 0) || 1;
      this.paper();
      let oi = 0, si = 0, spent = 0;
      const t0 = performance.now(), token = ++this.animTok;
      const step = () => {
        if (token !== this.animTok) return;
        const goal = Math.min(total, (performance.now() - t0) / ms * total);
        while (oi < vis.length && spent < goal) {
          const o = vis[oi];
          if (o[0] !== 's' || o.length <= 6) { drawOp(this.ctx, o); spent += cost(o); oi++; si = 0; continue; }
          const n = (o.length - 4) / 2;                 // points in this piece
          const want = Math.min(n - 1, si + Math.ceil(goal - spent));
          const seg = ['s', 0, o[2], o[3]];
          for (let k = si; k <= want; k++) seg.push(o[4 + k * 2], o[5 + k * 2]);
          if (seg.length > 6) drawOp(this.ctx, seg);
          spent += want - si; si = want;
          if (si >= n - 1) { oi++; si = 0; }
        }
        if (oi < vis.length) this.anim = requestAnimationFrame(step);
        else { this.anim = 0; if (done) done(); }
      };
      step();
    }
    stop() { this.animTok = (this.animTok || 0) + 1; if (this.anim) cancelAnimationFrame(this.anim); this.anim = 0; }
    toImage(type = 'image/png') { return this.c.toDataURL(type); }
  }
  Board.prototype.animTok = 0;

  /* --- the toolbar under a board --- */
  function toolbar(board, host) {
    const el = (t, cls, html) => { const e = document.createElement(t); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
    const bar = el('div', 'toolbar');
    const tools = el('div', 'tb-group tools');
    const TOOLS = [['brush', 'Brush (B)', '<svg viewBox="0 0 24 24"><path d="M14.5 3.5l6 6L10 20H4v-6z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M12.5 5.5l6 6" stroke="currentColor" stroke-width="2.2"/></svg>'],
      ['eraser', 'Eraser (E)', '<svg viewBox="0 0 24 24"><path d="M8 20h12M4.5 14.5l9-9a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L12 19H9z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>'],
      ['fill', 'Fill (F)', '<svg viewBox="0 0 24 24"><path d="M5 11l7-7 8 8-7 7a2 2 0 0 1-2.8 0L5 13.8a2 2 0 0 1 0-2.8z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M4 11h16" stroke="currentColor" stroke-width="2.2"/><path d="M20.5 16s-1.8 2.2-1.8 3.3a1.8 1.8 0 0 0 3.6 0c0-1.1-1.8-3.3-1.8-3.3z" fill="currentColor"/></svg>']];
    const toolBtns = {};
    for (const [t, title, svg] of TOOLS) {
      const b = el('button', 'tb-btn', svg); b.title = title; b.type = 'button';
      b.onclick = () => setTool(t); toolBtns[t] = b; tools.appendChild(b);
    }
    const sw = el('div', 'tb-group swatches');
    const swBtns = [];
    for (const c of PALETTE) {
      const b = el('button', 'swatch'); b.type = 'button'; b.style.setProperty('--c', c); b.title = c;
      b.onclick = () => setColor(c); swBtns.push([c, b]); sw.appendChild(b);
    }
    const pick = el('label', 'swatch custom', '<span>+</span>'); pick.title = 'Any colour';
    const input = el('input'); input.type = 'color'; input.value = '#4a90e2';
    input.oninput = () => setColor(input.value);
    pick.appendChild(input); sw.appendChild(pick);
    const sizes = el('div', 'tb-group sizes');
    const sizeBtns = [];
    SIZES.forEach((s, i) => {
      const b = el('button', 'tb-btn size'); b.type = 'button'; b.title = `Size ${i + 1}`;
      const dot = el('i'); dot.style.width = dot.style.height = Math.max(4, Math.min(26, s * 0.62)) + 'px'; b.appendChild(dot);
      b.onclick = () => setSize(s); sizeBtns.push([s, b]); sizes.appendChild(b);
    });
    const acts = el('div', 'tb-group acts');
    const undo = el('button', 'tb-btn', '<svg viewBox="0 0 24 24"><path d="M9 7L4 12l5 5M4.5 12H15a5 5 0 0 1 0 10h-3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>');
    undo.title = 'Undo (Ctrl+Z)'; undo.type = 'button'; undo.onclick = () => board.undo();
    const clear = el('button', 'tb-btn', '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>');
    clear.title = 'Clear'; clear.type = 'button'; clear.onclick = () => board.clear();
    acts.append(undo, clear);
    bar.append(tools, sizes, sw, acts);
    host.appendChild(bar);

    function sync() {
      for (const t in toolBtns) toolBtns[t].classList.toggle('on', board.tool === t);
      for (const [c, b] of swBtns) b.classList.toggle('on', board.color === c);
      pick.classList.toggle('on', !PALETTE.includes(board.color));
      pick.style.setProperty('--c', PALETTE.includes(board.color) ? 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' : board.color);
      for (const [s, b] of sizeBtns) { b.classList.toggle('on', board.size === s); b.querySelector('i').style.background = board.tool === 'eraser' ? '#bbb' : board.color; }
      board.cursor();
    }
    function setTool(t) { board.tool = t; sync(); }
    function setColor(c) { board.color = c; if (board.tool === 'eraser') board.tool = 'brush'; sync(); }
    function setSize(s) { board.size = s; if (board.tool === 'fill') board.tool = 'brush'; sync(); }
    const key = (e) => {
      if (!board.editable || !document.body.contains(bar)) return;
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); board.undo(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'b') setTool('brush'); else if (k === 'e') setTool('eraser'); else if (k === 'f') setTool('fill');
      else if (k >= '1' && k <= '5') setSize(SIZES[+k - 1]);
    };
    document.addEventListener('keydown', key);
    sync();
    return { el: bar, sync, destroy() { document.removeEventListener('keydown', key); bar.remove(); } };
  }

  window.Doodle = { Board, toolbar, visible, PALETTE, SIZES, W, H };
})();
