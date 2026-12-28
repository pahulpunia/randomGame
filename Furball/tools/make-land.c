/* Makes the game's maps: mountains worn down by rivers for a long time, on a square that repeats at its edges (so the land goes on for ever).
     gcc -O3 -march=native -ffast-math -o /tmp/make-land make-land.c -lm && /tmp/make-land <isles|peaks|mesa> <out folder>
   Method: uplift against stream-power erosion (Braun & Willett 2013, solved implicitly downstream to upstream) with flow routed over
   filled hollows (priority flood), slopes limited to what rock and scree can hold, coarse grid first, then finer. Writes <map>.h.f32 (heights,
   metres, 1024 x 1024) and <map>.r.f32 (distance to the nearest river's edge, metres). tools/make-land.mjs packs them for the game. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#define TAU 6.283185307f
static int n; static float dx; static unsigned seed0 = 1;
static inline int ix(int x, int y) { return (y & (n - 1)) * n + (x & (n - 1)); }
static unsigned hsh(unsigned x, unsigned y, unsigned s) { unsigned h = x * 374761393u + y * 668265263u + (s + seed0 * 977) * 1274126177u; h = (h ^ (h >> 13)) * 1274126177u; return h ^ (h >> 16); }
static float rnd(int x, int y, unsigned s) { return (hsh(x, y, s) & 0xffffff) / 16777216.f; }
static float sm(float t) { return t * t * t * (t * (t * 6 - 15) + 10); }
static float ss(float a, float b, float v) { float t = (v - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
static float lerp(float a, float b, float t) { return a + (b - a) * t; }
/* gradient noise that repeats every per cells; u, v in 0..1 over the whole map */
static float gn(float u, float v, int per, unsigned s) {
  float x = u * per, y = v * per; int i = (int)floorf(x), j = (int)floorf(y); float fx = x - i, fy = y - j, w[4]; for (int k = 0; k < 4; k++) { int a = i + (k & 1), b = j + (k >> 1); float t = rnd(((a % per) + per) % per, ((b % per) + per) % per, s + per * 131) * TAU; w[k] = cosf(t) * (fx - (k & 1)) + sinf(t) * (fy - (k >> 1)); }
  return lerp(lerp(w[0], w[1], sm(fx)), lerp(w[2], w[3], sm(fx)), sm(fy)) * 1.5f;
}
static float fbm(float u, float v, int per, int oct, float gain, unsigned s) { float a = 1, t = 0, r = 0; for (int o = 0; o < oct; o++) { r += gn(u, v, per, s + o * 17) * a; t += a; a *= gain; per *= 2; } return r / t; }
static float ridge(float u, float v, int per, int oct, unsigned s) { float a = 1, t = 0, r = 0, w = 1; for (int o = 0; o < oct; o++) { float q = 1 - fabsf(gn(u, v, per, s + o * 17)) * 1.6f; if (q < 0) q = 0; q *= q; r += q * a * w; t += a; w = q > 1 ? 1 : q; a *= 0.5f; per *= 2; } return r / t; }

/* ---- a heap for the flood ---- */
typedef struct { float k; int i; } N; static N *hp; static int hn;
static void push(float k, int i) { int c = hn++; while (c) { int p = (c - 1) >> 1; if (hp[p].k <= k) break; hp[c] = hp[p]; c = p; } hp[c].k = k; hp[c].i = i; }
static N pop(void) { N r = hp[0], l = hp[--hn]; int c = 0; for (;;) { int d = 2 * c + 1; if (d >= hn) break; if (d + 1 < hn && hp[d + 1].k < hp[d].k) d++; if (hp[d].k >= l.k) break; hp[c] = hp[d]; c = d; } hp[c] = l; return r; }
static const int DX[8] = { 1, 1, 0, -1, -1, -1, 0, 1 }, DY[8] = { 0, 1, 1, 1, 0, -1, -1, -1 };

typedef struct { float relief, talus, keep; int strata; } Kind;
static float *h, *base, *up, *fill, *area; static int *ord, *rec; static char *fix, *seen;
static float hard(float z, float u, float v) { float q = sinf((z + 26 * gn(u, v, 5, 77)) / 47.f) * 0.6f + sinf(z / 21.f + 1.3f) * 0.4f; return ss(-0.1f, 0.35f, q); }   /* mesa: hard and soft layers of rock */
static void route(int it) {
  int N2 = n * n; hn = 0; memset(seen, 0, N2); int c = 0; for (int i = 0; i < N2; i++) if (fix[i]) { fill[i] = h[i]; push(h[i], i); seen[i] = 1; }
  while (hn) { N q = pop(); ord[c++] = q.i; int x = q.i % n, y = q.i / n; for (int k = 0; k < 8; k++) { int j = ix(x + DX[k], y + DY[k]); if (seen[j]) continue; seen[j] = 1; fill[j] = h[j] > q.k + 0.002f ? h[j] : q.k + 0.002f; push(fill[j], j); } }
  for (int i = 0; i < N2; i++) { rec[i] = i; if (fix[i]) continue; int x = i % n, y = i / n; float b = 0; for (int k = 0; k < 8; k++) { int j = ix(x + DX[k], y + DY[k]); float s = (fill[i] - fill[j]) / (k & 1 ? 1.41421f : 1) * (0.72f + 0.56f * rnd(i, k, 900 + (it >> 3))); if (s > b) { b = s; rec[i] = j; } } }
  for (int i = 0; i < N2; i++) area[i] = dx * dx; for (int k = N2 - 1; k >= 0; k--) { int i = ord[k]; if (rec[i] != i) area[rec[i]] += area[i]; }
}
static void erode(Kind K, int its, float dt) {
  int N2 = n * n; float tal = tanf(K.talus * TAU / 360);
  for (int it = 0; it < its; it++) {
    route(it);
    for (int k = 0; k < N2; k++) {
      int i = ord[k], r = rec[i]; if (fix[i] || r == i) continue; int a = i % n, b = i / n, c = r % n, d = r / n; float L = (a != c && b != d) ? dx * 1.41421f : dx, kk = 1, tt = tal;
      if (K.strata) { float q = hard(h[i], a / (float)n, b / (float)n); kk = lerp(1.7f, 0.10f, q); tt = lerp(0.62f, 3.4f, q); } else tt *= 0.82f + 0.4f * rnd(a, b, 5);
      float e = kk * sqrtf(area[i]) * dt / L / K.relief, z = (h[i] + dt * up[i] + e * h[r]) / (1 + e); if (z < h[r]) z = h[r]; float m = h[r] + tt * L; h[i] = z > m ? m : z;
    }
    if (it % 4 == 3) { for (int i = 0; i < N2; i++) { int x = i % n, y = i / n; fill[i] = (h[ix(x + 1, y)] + h[ix(x - 1, y)] + h[ix(x, y + 1)] + h[ix(x, y - 1)]) * 0.25f; } for (int i = 0; i < N2; i++) if (!fix[i]) h[i] += (fill[i] - h[i]) * (K.strata ? 0.05f : 0.10f); }
  }
}
/* base level (sea floor, lakes, the plains) and how fast the land rises, for each kind of map */
static void shape(const char *m, int fresh) {
  for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) {
    float u = (x + 0.5f) / n, v = (y + 0.5f) / n; int i = y * n + x; float wu = u + 0.045f * fbm(u, v, 4, 4, 0.5f, 301), wv = v + 0.045f * fbm(u, v, 4, 4, 0.5f, 302);
    if (m[0] == 'i') { float c = fbm(wu, wv, 4, 5, 0.52f, 11) + 0.16f * ridge(wu, wv, 5, 4, 12) - 0.055f; fix[i] = c < 0.0f; base[i] = c < 0 ? -2 + c * 520 - 90 * ss(0, -0.25f, c) : 0; up[i] = 0.07f + ss(0.015f, 0.2f, c) * (0.12f + 1.55f * ss(0.12f, 0.62f, ridge(wu, wv, 6, 3, 13))); }
    else if (m[0] == 'p') { float c = fbm(wu, wv, 3, 4, 0.5f, 21); float lake = fabsf(c - 0.02f); fix[i] = lake < 0.021f && fbm(u, v, 9, 3, 0.5f, 29) > -0.30f; base[i] = fix[i] ? -1.5f - 60 * ss(0.021f, 0, lake) : 0; up[i] = 0.18f + ss(0.02f, 0.30f, lake) * (0.75f + 0.7f * ridge(wu, wv, 6, 3, 23)); }
    else { float c = fbm(wu, wv, 2, 4, 0.55f, 31), r = fabsf(c); fix[i] = r < 0.0125f; base[i] = fix[i] ? -1.5f - 22 * ss(0.0125f, 0, r) : 0; up[i] = 0; if (fresh) h[i] = 520 + 110 * fbm(u, v, 4, 4, 0.5f, 33) + 230 * ss(0.06f, 0.2f, fbm(wu, wv, 7, 3, 0.5f, 35)) + 260 * ss(0.22f, 0.34f, fbm(wu, wv, 5, 3, 0.5f, 37)) - 400 * ss(0.13f, 0.0f, r) - 170 * ss(0.10f, 0.02f, fabsf(fbm(wu, wv, 5, 3, 0.5f, 39))); }
    if (fix[i]) h[i] = base[i]; else if (fresh && m[0] != 'm') h[i] = 4 + 30 * rnd(x, y, 3); else if (h[i] < 0.5f) h[i] = 0.5f + rnd(x, y, 4);
  }
}
static float cub(float a, float b, float c, float d, float t) { return b + 0.5f * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }
static void finer(float rough) {   /* twice the resolution, with a little new roughness */
  int o = n; float *g = malloc(sizeof(float) * o * o); memcpy(g, h, sizeof(float) * o * o); n *= 2; dx /= 2;
#define G(x, y) g[(((y) + o) & (o - 1)) * o + (((x) + o) & (o - 1))]
  for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) { float fx = (x + 0.5f) / 2 - 0.5f, fy = (y + 0.5f) / 2 - 0.5f; int i = (int)floorf(fx), j = (int)floorf(fy); fx -= i; fy -= j; float c[4]; for (int k = 0; k < 4; k++) c[k] = cub(G(i - 1, j - 1 + k), G(i, j - 1 + k), G(i + 1, j - 1 + k), G(i + 2, j - 1 + k), fx); h[y * n + x] = cub(c[0], c[1], c[2], c[3], fy) + (rnd(x, y, 50 + n) - 0.5f) * rough * dx; }
  free(g);
}
int main(int ac, char **av) {
  const char *m = av[1]; const int F = 1024; const float S = 40960; seed0 = ac > 3 ? atoi(av[3]) : m[0] == 'i' ? 4 : m[0] == 'p' ? 2 : 3;
#define A(p, t) p = malloc(sizeof(t) * F * F)
  A(h, float); A(base, float); A(up, float); A(fill, float); A(area, float); A(ord, int); A(rec, int); A(fix, char); A(seen, char); hp = malloc(sizeof(N) * F * F);
  Kind K = m[0] == 'i' ? (Kind){ 225, 39, 0, 0 } : m[0] == 'p' ? (Kind){ 470, 46, 0, 0 } : (Kind){ 90, 60, 0, 1 }; float dt = m[0] == 'm' ? 5.f : m[0] == 'p' ? 44.f : 30.f;
  n = 128; dx = S / n; shape(m, 1); int its[4] = { 160, 90, 50, 34 }; if (m[0] == 'm') { its[0] = 40; its[1] = 32; its[2] = 22; its[3] = 16; }
  for (int l = 0; l < 4; l++) { erode(K, its[l], dt / (1 << l) * 1.6f); fprintf(stderr, "%s %d done\n", m, n); if (l < 3) { finer(l == 2 ? 0.10f : 0.16f); shape(m, 0); } }
  for (int s = 0; s < 3; s++) { for (int i = 0; i < n * n; i++) { int x = i % n, y = i / n; float w = 1, t = h[i], z = h[i]; for (int k = 0; k < 8; k++) { float q = h[ix(x + DX[k], y + DY[k])], e = (k & 1 ? 0.5f : 1) / (1 + (q - z) * (q - z) / (dx * dx * 0.55f)); w += e * 0.8f; t += q * e * 0.8f; } fill[i] = fix[i] ? z : t / w; } memcpy(h, fill, sizeof(float) * n * n); }
  /* rivers: where a lot of water has gathered. Smoothed paths, then the distance to them */
  route(0); int N2 = n * n; float *px = malloc(sizeof(float) * N2), *py = malloc(sizeof(float) * N2), *riv = malloc(sizeof(float) * N2), amin = m[0] == 'i' ? 5e6f : m[0] == 'p' ? 9e6f : 1.4e7f;
  for (int i = 0; i < N2; i++) { px[i] = 0; py[i] = 0; riv[i] = 400; } float *qx = malloc(sizeof(float) * N2), *qy = malloc(sizeof(float) * N2); int *upw = malloc(sizeof(int) * N2); for (int i = 0; i < N2; i++) upw[i] = -1; for (int i = 0; i < N2; i++) if (rec[i] != i && (upw[rec[i]] < 0 || area[upw[rec[i]]] < area[i])) upw[rec[i]] = i;
  for (int s = 0; s < 6; s++) { for (int i = 0; i < N2; i++) { qx[i] = px[i]; qy[i] = py[i]; if (area[i] < amin || upw[i] < 0 || rec[i] == i) continue; int a = upw[i], b = rec[i], x = i % n, y = i / n; int ax = ((a % n - x + n + n / 2) & (n - 1)) - n / 2, ay = ((a / n - y + n + n / 2) & (n - 1)) - n / 2, bx = ((b % n - x + n + n / 2) & (n - 1)) - n / 2, by = ((b / n - y + n + n / 2) & (n - 1)) - n / 2; qx[i] = 0.4f * px[i] + 0.3f * (ax + px[a] + bx + px[b]); qy[i] = 0.4f * py[i] + 0.3f * (ay + py[a] + by + py[b]); } float *t = px; px = qx; qx = t; t = py; py = qy; qy = t; }
  for (int i = 0; i < N2; i++) if (area[i] >= amin && rec[i] != i && !fix[i]) { int x = i % n, y = i / n, b = rec[i], bx = ((b % n - x + n + n / 2) & (n - 1)) - n / 2, by = ((b / n - y + n + n / 2) & (n - 1)) - n / 2; float x0 = px[i], y0 = py[i], x1 = bx + px[b], y1 = by + py[b], w = 7 + 13 * sqrtf(area[i] / amin) * 0.55f; if (w > 46) w = 46;
    for (int oy = -10; oy <= 10; oy++) for (int ox = -10; ox <= 10; ox++) { float vx = x1 - x0, vy = y1 - y0, t = ((ox - x0) * vx + (oy - y0) * vy) / (vx * vx + vy * vy + 1e-6f); t = t < 0 ? 0 : t > 1 ? 1 : t; float d = hypotf(ox - x0 - vx * t, oy - y0 - vy * t) * dx - w; int j = ix(x + ox, y + oy); if (d < riv[j]) riv[j] = d; } }
  /* a flat bed for each river to lie in, and beaches */
  for (int i = 0; i < N2; i++) { fill[i] = h[i]; } for (int i = 0; i < N2; i++) if (riv[i] < 60 && !fix[i]) { int x = i % n, y = i / n; float lo = 1e9f; for (int k = 0; k < 8; k++) { float q = fill[ix(x + DX[k], y + DY[k])]; if (q < lo) lo = q; } if (fill[i] < lo) lo = fill[i]; h[i] = lerp(h[i], lo, 0.75f * ss(60, 0, riv[i])); }
  char f[600]; snprintf(f, 600, "%s/%s.h.f32", av[2], m); FILE *o = fopen(f, "wb"); fwrite(h, 4, N2, o); fclose(o); snprintf(f, 600, "%s/%s.r.f32", av[2], m); o = fopen(f, "wb"); fwrite(riv, 4, N2, o); fclose(o);
  float hi = -1e9f, lo = 1e9f; double sum = 0; int wet = 0; for (int i = 0; i < N2; i++) { if (h[i] > hi) hi = h[i]; if (h[i] < lo) lo = h[i]; sum += h[i]; wet += h[i] < 0; } printf("%s: %.0f to %.0f m, mean %.0f, water %.0f%%\n", m, lo, hi, sum / N2, 100. * wet / N2); return 0;
}
