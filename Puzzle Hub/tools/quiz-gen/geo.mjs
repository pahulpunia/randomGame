// Builds data/geo.json for the Capital Quiz and More or Less: a small world map (land outline as one SVG path,
// equirectangular, viewBox 0 0 360 142 = longitude -180..180, latitude 84..-58) and, per country (ISO-2),
// [latitude, longitude, landlocked 0/1, [neighbour ISO-2 codes]].
// Needs npm packages world-countries, world-atlas and topojson-client:  NODE_PATH=<their node_modules> node geo.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(path.join(process.env.NODE_PATH || process.cwd(), 'x.js'));
const countries = require('world-countries');
const topo = require('world-atlas/land-110m.json');
const { feature } = require('topojson-client');
const OUT = new URL('../../data/geo.json', import.meta.url);

const X = (lng) => +(lng + 180).toFixed(1), Y = (lat) => +(84 - lat).toFixed(1);
const land = feature(topo, topo.objects.land);
let d = '';
for (const poly of land.features.flatMap(f => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates)) {
  for (const ring of poly) {
    // unwrap rings that cross the 180° line so they don't draw a stripe across the map (the overhang is clipped)
    let prev = null;
    const pts = ring.filter(([, lat]) => lat > -60).map(([lng, lat]) => {
      if (prev !== null) { while (lng - prev > 180) lng -= 360; while (prev - lng > 180) lng += 360; }
      prev = lng; return [X(lng), Math.min(142, Y(lat))];
    });
    if (pts.length < 3) continue;
    // and keep the bulk of each ring on the map (a ring that starts just past the 180° line would otherwise sit off-screen)
    const mid = pts.map(p => p[0]).sort((u, v) => u - v)[pts.length >> 1];
    const shift = mid < 0 ? 360 : mid > 360 ? -360 : 0;
    if (shift) pts.forEach(p => { p[0] = +(p[0] + shift).toFixed(1); });
    // drop points that move less than 0.4 units to keep the path small
    const keep = [pts[0]];
    for (const p of pts.slice(1)) { const q = keep[keep.length - 1]; if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) >= 0.4) keep.push(p); }
    if (keep.length < 3) continue;
    d += 'M' + keep.map(p => p.join(' ')).join('L') + 'Z';
  }
}
const byCca3 = Object.fromEntries(countries.map(c => [c.cca3, c.cca2]));
const c = {};
for (const k of countries) c[k.cca2] = [+k.latlng[0].toFixed(1), +k.latlng[1].toFixed(1), k.landlocked ? 1 : 0, (k.borders || []).map(b => byCca3[b]).filter(Boolean)];
fs.writeFileSync(OUT, JSON.stringify({ land: d, c }));
console.log('geo.json', fs.statSync(OUT).size, 'bytes,', Object.keys(c).length, 'countries, path', d.length, 'chars');
