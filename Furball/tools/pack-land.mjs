// How a map is stored (src/land/<map>.bin), for make-land.mjs: three planes of N x N bytes one after the other, gzipped. The first two are the high and the low
// byte of each height (half metres above -64, as the difference from what the neighbours to the left and above predict), the third is how far it is to the nearest river's
// edge ((metres + 50) x 1.02, as the difference from the one to the left). src/land.js reads it (unpackLand).
// It used to be a lossless picture. Browsers that hide who you are (Brave, Firefox with strict protection, Safari in private windows) scramble a few bits of what a page
// reads back from a picture; one wrong bit lifts everything behind it, so two people flew over different ground.
import zlib from 'node:zlib';
const guess = (q, i, x, y, N) => { const a = x ? q[i - 1] : y ? q[i - N] : 0, b = y ? q[i - N] : a, c = x && y ? q[i - N - 1] : b; return c >= Math.max(a, b) ? Math.min(a, b) : c <= Math.min(a, b) ? Math.max(a, b) : a + b - c; };
export function pack(q, r, N) {
  const o = Buffer.alloc(N * N * 3), n = N * N;
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const d = q[i] - guess(q, i, x, y, N), z = d < 0 ? -2 * d - 1 : 2 * d; o[i] = z >> 8; o[n + i] = z & 255; o[2 * n + i] = r[i] - (i ? r[i - 1] : 0) & 255; }
  return zlib.gzipSync(o, { level: 9, memLevel: 9 });
}
export function unpack(b, N) {
  const o = zlib.gunzipSync(b), n = N * N, q = new Int32Array(n), r = new Uint8Array(n);
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const z = o[i] << 8 | o[n + i]; q[i] = guess(q, i, x, y, N) + (z & 1 ? -(z + 1 >> 1) : z >> 1); r[i] = o[2 * n + i] + (i ? r[i - 1] : 0); }
  return { q, r };
}
