/* Icons: the shared icon set in libs/icons (Tabler Icons, MIT, see LICENSE-tabler.txt). Plain script, sets
   window.Icons. Load it, then the icon data: all.js (every icon, about 360 KB, fine while trying things out) or a
   small file with only the icons a game uses, made by `node libs/icons/pick.mjs`. See README.md.

     Icons.svg('heart')                          '<svg ...>' string, 1em, currentColor (CSS colours it)
     Icons.svg('heart', { filled: true, size: 32, color: '#e5484d', title: 'Lives' })
     Icons.svg('spear', { tone: 0.3 })           two-tone: the filled shape faintly under the line, for big colourful ones
     Icons.el('settings')                        an <svg> element
     Icons.url('trophy', { color: '#fc0' })      a data: URL, for <img src> or CSS background-image
     Icons.draw(ctx, 'ghost', x, y, 32, { color: '#fff', filled: true })   on a canvas, centred on x, y
     Icons.hydrate()                             fills every <i data-icon="name" data-filled data-size> on the page
     Icons.has('heart', true), Icons.names()     what's loaded ("true" = has a filled version)
*/
(function (root) {
  'use strict';
  const DATA = Object.create(null), P2D = new Map(), warned = new Set();
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function paths(name, filled) {
    const e = DATA[name];
    if (!e) {
      if (!warned.has(name)) { warned.add(name); console.warn(`Icons: no icon "${name}" loaded` + (Object.keys(DATA).length ? '' : ' (load all.js or a pick.mjs file after icons.js)')); }
      return null;
    }
    return filled && e[1] ? { d: e[1], filled: true } : { d: e[0], filled: false };
  }
  const Icons = {
    add(data) { Object.assign(DATA, data); return Icons; },
    has(name, filled) { const e = DATA[name]; return !!e && (!filled || !!e[1]); },
    names(filled) { return Object.keys(DATA).filter(n => !filled || DATA[n][1]).sort(); },
    // the raw path data: { d: ['M...', ...], filled } (filled falls back to the outline when there's no filled version)
    paths,
    svg(name, o = {}) {
      const p = paths(name, o.filled); const size = o.size === undefined ? '1em' : o.size, col = o.color || 'currentColor';
      const paint = p && p.filled ? `fill="${esc(col)}"` : `fill="none" stroke="${esc(col)}" stroke-width="${o.stroke || 2}" stroke-linecap="round" stroke-linejoin="round"`;
      const label = o.title ? ` role="img" aria-label="${esc(o.title)}"><title>${esc(o.title)}</title` : ' aria-hidden="true"';
      const cls = o.class ? ` class="${esc(o.class)}"` : '', style = o.size === undefined ? ' style="vertical-align:-0.125em"' : '';
      const under = o.tone && p && !p.filled && Icons.has(name, true) ? DATA[name][1].map(d => `<path d="${d}" fill="${esc(col)}" fill-opacity="${o.tone === true ? 0.3 : +o.tone}" stroke="none"/>`).join('') : '';
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" ${paint}${cls}${style}${label}>` + under +
        (p ? p.d.map(d => `<path d="${d}"/>`).join('') : '') + '</svg>';
    },
    el(name, o) { const t = document.createElement('template'); t.innerHTML = Icons.svg(name, o); return t.content.firstChild; },
    url(name, o = {}) { return 'data:image/svg+xml,' + encodeURIComponent(Icons.svg(name, { size: 24, ...o, color: o.color || '#000' })); },
    // canvas: centred on (x, y), or with its top-left corner there when o.align === 'topleft'. o.stroke is the
    // line width at 24 px (scales with size). Returns false if the icon isn't loaded.
    draw(ctx, name, x, y, size = 24, o = {}) {
      const p = paths(name, o.filled); if (!p) return false;
      const k = size / 24; ctx.save();
      ctx.translate(o.align === 'topleft' ? x : x - size / 2, o.align === 'topleft' ? y : y - size / 2); ctx.scale(k, k);
      if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
      if (p.filled) ctx.fillStyle = o.color || '#fff';
      else { ctx.strokeStyle = o.color || '#fff'; ctx.lineWidth = o.stroke || 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; }
      for (const d of p.d) { let q = P2D.get(d); if (!q) P2D.set(d, q = new Path2D(d)); if (p.filled) ctx.fill(q); else ctx.stroke(q); }
      ctx.restore(); return true;
    },
    // <i data-icon="trophy"></i>, optional data-filled, data-size="32", data-color, data-title
    hydrate(rootEl = document) {
      for (const e of rootEl.querySelectorAll('[data-icon]')) {
        const s = e.dataset;
        e.innerHTML = Icons.svg(s.icon, { filled: 'filled' in s, size: s.size ? +s.size || s.size : undefined, color: s.color, title: s.title });
      }
    }
  };
  root.Icons = Icons;
})(typeof window !== 'undefined' ? window : globalThis);
