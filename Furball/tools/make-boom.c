/* Simulates a fireball (hot gas pushed out of a point, rising, cooling into smoke) and draws it as frames for the game's explosions.
     gcc -O3 -march=native -ffast-math -fopenmp -o /tmp/make-boom make-boom.c -lm && /tmp/make-boom <seed> <kind 0 fireball, 1 smoke puff> out.raw
   Output: 8 x 8 frames of 128 px, RGBA: light from the upper left, heat, light from the sky, and how opaque it is. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#define N 104
#define S ((N) * (N) * (N))
#define I(x, y, z) (((z) * N + (y)) * N + (x))
static float *u, *v, *w, *u0, *v0, *w0, *T, *T0, *D, *D0, *P, *P0, *Dv, *cx, *cy, *cz;
static unsigned sd = 1; static float rnd(void) { sd ^= sd << 13; sd ^= sd >> 17; sd ^= sd << 5; return (sd & 0xffffff) / 16777216.f; }
static inline float cl(float a, float b, float c) { return a < b ? b : a > c ? c : a; }
static inline float tri(const float *f, float x, float y, float z) { x = cl(x, 0.5f, N - 1.5f); y = cl(y, 0.5f, N - 1.5f); z = cl(z, 0.5f, N - 1.5f); int i = x, j = y, k = z; float a = x - i, b = y - j, c = z - k; const float *p = f + I(i, j, k);
#define L(o) (p[o] * (1 - a) + p[(o) + 1] * a)
  return (L(0) * (1 - b) + L(N) * b) * (1 - c) + (L(N * N) * (1 - b) + L(N * N + N) * b) * c; }
static void advect(float *to, const float *f, float dt, float keep) {
#pragma omp parallel for
  for (int z = 1; z < N - 1; z++) for (int y = 1; y < N - 1; y++) for (int x = 1; x < N - 1; x++) { int i = I(x, y, z); float mx = x - 0.5f * dt * u0[i], my = y - 0.5f * dt * v0[i], mz = z - 0.5f * dt * w0[i]; to[i] = keep * tri(f, x - dt * tri(u0, mx, my, mz), y - dt * tri(v0, mx, my, mz), z - dt * tri(w0, mx, my, mz)); } }
static void project(void) {
#pragma omp parallel for
  for (int z = 1; z < N - 1; z++) for (int y = 1; y < N - 1; y++) for (int x = 1; x < N - 1; x++) { int i = I(x, y, z); Dv[i] = -0.5f * (u[i + 1] - u[i - 1] + v[i + N] - v[i - N] + w[i + N * N] - w[i - N * N]) + P0[i]; }
  for (int k = 0; k < 34; k++) for (int c = 0; c < 2; c++) {
#pragma omp parallel for
    for (int z = 1; z < N - 1; z++) for (int y = 1; y < N - 1; y++) for (int x = 1 + ((y + z + c) & 1); x < N - 1; x += 2) { int i = I(x, y, z); float q = (Dv[i] + P[i - 1] + P[i + 1] + P[i - N] + P[i + N] + P[i - N * N] + P[i + N * N]) / 6; P[i] += 1.75f * (q - P[i]); } }
#pragma omp parallel for
  for (int z = 1; z < N - 1; z++) for (int y = 1; y < N - 1; y++) for (int x = 1; x < N - 1; x++) { int i = I(x, y, z); u[i] -= 0.5f * (P[i + 1] - P[i - 1]); v[i] -= 0.5f * (P[i + N] - P[i - N]); w[i] -= 0.5f * (P[i + N * N] - P[i - N * N]); } }
static void swirl(float e) {
#pragma omp parallel for
  for (int z = 1; z < N - 1; z++) for (int y = 1; y < N - 1; y++) for (int x = 1; x < N - 1; x++) { int i = I(x, y, z); cx[i] = 0.5f * (w[i + N] - w[i - N] - v[i + N * N] + v[i - N * N]); cy[i] = 0.5f * (u[i + N * N] - u[i - N * N] - w[i + 1] + w[i - 1]); cz[i] = 0.5f * (v[i + 1] - v[i - 1] - u[i + N] + u[i - N]); T0[i] = sqrtf(cx[i] * cx[i] + cy[i] * cy[i] + cz[i] * cz[i]); }
#pragma omp parallel for
  for (int z = 2; z < N - 2; z++) for (int y = 2; y < N - 2; y++) for (int x = 2; x < N - 2; x++) { int i = I(x, y, z); float a = T0[i + 1] - T0[i - 1], b = T0[i + N] - T0[i - N], c = T0[i + N * N] - T0[i - N * N], l = 1 / (sqrtf(a * a + b * b + c * c) + 1e-4f); a *= l; b *= l; c *= l; u[i] += e * (b * cz[i] - c * cy[i]); v[i] += e * (c * cx[i] - a * cz[i]); w[i] += e * (a * cy[i] - b * cx[i]); } }
int main(int ac, char **av) {
  sd = atoi(av[1]) * 7919 + 13; int kind = atoi(av[2]); float **A[] = { &u, &v, &w, &u0, &v0, &w0, &T, &T0, &D, &D0, &P, &P0, &Dv, &cx, &cy, &cz }; for (int i = 0; i < 16; i++) *A[i] = calloc(S, 4);
  struct { float x, y, z, r, a, vx, vy, vz; } b[26]; int nb = kind ? 9 : 26; for (int i = 0; i < nb; i++) { float a = rnd() * 6.283f, c = rnd() * 2 - 1, q = sqrtf(1 - c * c), r = (kind ? 9 : 10.5f) * powf(rnd(), 0.7f), k = (kind ? 1.6f : 5.6f) * (0.35f + rnd()); b[i].x = N * 0.5f + cosf(a) * q * r; b[i].y = N * 0.47f + c * r; b[i].z = N * 0.5f + sinf(a) * q * r; b[i].r = (kind ? 4 : 2.6f) + rnd() * rnd() * 7; b[i].a = 0.55f + rnd() * 0.9f; b[i].vx = cosf(a) * q * k; b[i].vy = c * k; b[i].vz = sinf(a) * q * k; }
  unsigned char *out = calloc(1024 * 1024, 4); float dt = 0.5f, *lit = calloc(S, 4), *sky = calloc(S, 4);
  for (int f = 0; f < 64; f++) {
    int sub = f < 14 ? 2 : 3; float dq = f < 14 ? 0.55f : 0.8f; dt = dq;
    for (int s = 0; s < sub; s++) {
      memset(P0, 0, S * 4); float tnow = f + s / (float)sub;
      if (tnow < (kind ? 3 : 4.5f)) for (int q = 0; q < nb; q++) { float R = b[q].r; int r = (int)R + 2; for (int z = -r; z <= r; z++) for (int y = -r; y <= r; y++) for (int x = -r; x <= r; x++) { float d = sqrtf(x * x + y * y + z * z) / R; if (d > 1) continue; int i = I((int)b[q].x + x, (int)b[q].y + y, (int)b[q].z + z); float k = (1 - d * d) * b[q].a * (0.8f + 0.4f * rnd()); T[i] = fmaxf(T[i], (kind ? 0.12f : 2.3f) * k); D[i] = fmaxf(D[i], 1.25f * k); P0[i] += k * (kind ? 0.5f : 2.1f) * (1 - tnow / 5); if (tnow < 1.6f) { u[i] += k * b[q].vx * 0.5f; v[i] += k * b[q].vy * 0.5f; w[i] += k * b[q].vz * 0.5f; } } }
      memcpy(u0, u, S * 4); memcpy(v0, v, S * 4); memcpy(w0, w, S * 4); float drag = f < 10 ? 0.965f : 0.985f; float *tu = cx, *tv = cy, *tw = cz; advect(tu, u0, dt, drag); advect(tv, v0, dt, drag); advect(tw, w0, dt, drag); memcpy(u, tu, S * 4); memcpy(v, tv, S * 4); memcpy(w, tw, S * 4);
      memcpy(T0, T, S * 4); advect(T, T0, dt, 1); memcpy(D0, D, S * 4); advect(D, D0, dt, f < 30 ? 0.9975f : 0.9975f - (f - 30) * 0.00095f);
#pragma omp parallel for
      for (int i = 0; i < S; i++) { float t = T[i]; T[i] = t - dt * (0.010f + 0.012f * t + 0.017f * t * t * t); if (T[i] < 0) T[i] = 0; v[i] += dt * (0.022f * T[i] + 0.003f * D[i]); }
      swirl(dt * (kind ? 0.26f : 0.46f)); project();
    }
    /* light through the smoke: from the upper left front, and from straight above */
    for (int m = 0; m < 2; m++) { float lx = m ? 0 : -0.50f, ly = m ? 1 : 0.72f, lz = m ? 0 : 0.48f, *o = m ? sky : lit;
#pragma omp parallel for
      for (int z = 1; z < N - 1; z++) for (int y = 1; y < N - 1; y++) for (int x = 1; x < N - 1; x++) { float s = 0; if (D[I(x, y, z)] > 0.004f) for (float t = 1.5f; t < 46; t += 2.4f) { float a = x + lx * t, b = y + ly * t, c = z + lz * t; if (a < 1 || b < 1 || c < 1 || a > N - 2 || b > N - 2 || c > N - 2) break; s += tri(D, a, b, c) * 2.4f; } o[I(x, y, z)] = 0.72f * expf(-s * 0.20f) + 0.28f * expf(-s * 0.05f); } }
    float zoom = kind ? 0.56f : 0.94f;
#pragma omp parallel for
    for (int py = 0; py < 128; py++) for (int px = 0; px < 128; px++) { float X = (px + 0.5f) / 128 * N, Y = (1 - (py + 0.5f) / 128) * N; X = N / 2.f + (X - N / 2.f) * zoom; Y = N / 2.f + (Y - N / 2.f) * zoom; float t = 1, R = 0, H = 0, K = 0; for (float z = N - 2; z > 1 && t > 0.01f; z -= 0.8f) { float d = tri(D, X, Y, z), q = tri(T, X, Y, z); if (d < 0.003f && q < 0.03f) continue; float e = expf(-d * 0.8f * 0.36f), g = t * (1 - e); R += g * tri(lit, X, Y, z); K += g * tri(sky, X, Y, z); H += t * q * q * 0.8f * 0.062f; t *= e; }
      float a = 1 - t, ex = cl(cl(fminf(fminf(px, 127 - px), fminf(py, 127 - py)) / 9.f, 0, 1), 0, 1); a *= ex; H *= ex; unsigned char *o = out + (((f >> 3) * 128 + py) * 1024 + (f & 7) * 128 + px) * 4; float al = a > 0.003f ? 1 / fmaxf(1 - t, 0.004f) : 0; o[0] = cl(R * al * 255, 0, 255); o[1] = cl((1 - expf(-H * 1.5f)) * 255, 0, 255); o[2] = cl(K * al * 255, 0, 255); o[3] = cl(a * 255, 0, 255); }
  }
  FILE *o = fopen(av[3], "wb"); fwrite(out, 4, 1024 * 1024, o); fclose(o); return 0;
}
