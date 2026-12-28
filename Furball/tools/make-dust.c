/* Draws a cloud of dust that tears apart, as frames for what tracks, guns and shells stir up (soft and ragged, where make-boom's smoke is a solid ball).
     gcc -O3 -march=native -ffast-math -o /tmp/make-dust make-dust.c -lm && /tmp/make-dust <seed> out.raw
   Output like make-boom: 8 x 8 frames of 128 px, RGBA: light from the upper left, nothing, light from the sky, how opaque it is. Packed by make-boom.mjs. */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#define G 88
#define P 128
static float D[G][G][G]; static int sd;
static inline float cl(float a, float b, float c) { return a < b ? b : a > c ? c : a; }
static inline float ss(float a, float b, float x) { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
static inline float h3(int x, int y, int z) { unsigned h = x * 374761393u + y * 668265263u + z * 2147483647u + sd * 1274126177u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; return (h & 0xffffff) / 16777215.f; }
static float vn(float x, float y, float z) { int i = floorf(x), j = floorf(y), k = floorf(z); float a = x - i, b = y - j, c = z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
#define E(p, q, r) h3(i + p, j + q, k + r)
  float l = (E(0,0,0) * (1 - a) + E(1,0,0) * a) * (1 - b) + (E(0,1,0) * (1 - a) + E(1,1,0) * a) * b, m = (E(0,0,1) * (1 - a) + E(1,0,1) * a) * (1 - b) + (E(0,1,1) * (1 - a) + E(1,1,1) * a) * b; return l * (1 - c) + m * c; }
static float fbm(float x, float y, float z, int o) { float s = 0, a = 0.5f, t = 0; for (int i = 0; i < o; i++) { s += a * vn(x, y, z); t += a; a *= 0.52f; x = x * 2.03f + 3.1f; y = y * 2.03f + 1.7f; z = z * 2.03f + 5.3f; } return s / t; }
static float at(float x, float y, float z) { x = (x + 1) * 0.5f * G - 0.5f; y = (y + 1) * 0.5f * G - 0.5f; z = (z + 1) * 0.5f * G - 0.5f; if (x < 0 || y < 0 || z < 0 || x >= G - 1 || y >= G - 1 || z >= G - 1) return 0; int i = x, j = y, k = z; float a = x - i, b = y - j, c = z - k;
#define V(p, q, r) D[k + r][j + q][i + p]
  return ((V(0,0,0) * (1 - a) + V(1,0,0) * a) * (1 - b) + (V(0,1,0) * (1 - a) + V(1,1,0) * a) * b) * (1 - c) + ((V(0,0,1) * (1 - a) + V(1,0,1) * a) * (1 - b) + (V(0,1,1) * (1 - a) + V(1,1,1) * a) * b) * c; }
int main(int ac, char **av) {
  sd = atoi(av[1]); unsigned char *out = calloc(P * 8 * P * 8, 4); const float L[3] = { -0.50f, 0.74f, 0.45f };
  for (int f = 0; f < 64; f++) {
    float t = f / 63.f, R = 0.60f + 0.34f * sqrtf(t);
    for (int k = 0; k < G; k++) for (int j = 0; j < G; j++) for (int i = 0; i < G; i++) {
      float x = (i + 0.5f) / G * 2 - 1, y = (j + 0.5f) / G * 2 - 1, z = (k + 0.5f) / G * 2 - 1, r = sqrtf(x * x + y * y * 1.12f + z * z); if (r > 1) { D[k][j][i] = 0; continue; }
      float wx = fbm(x * 1.9f + 7, y * 1.9f - t * 0.5f, z * 1.9f, 3) - 0.5f, wy = fbm(x * 1.9f, y * 1.9f + 13 - t * 0.5f, z * 1.9f, 3) - 0.5f, wz = fbm(x * 1.9f, y * 1.9f, z * 1.9f + 19 - t * 0.5f, 3) - 0.5f, k1 = 0.9f + 0.7f * t;
      float n = fbm(x * 2.5f / (0.75f + 0.35f * t) + wx * k1, y * 2.5f / (0.75f + 0.35f * t) + wy * k1 - t * 0.8f, z * 2.5f / (0.75f + 0.35f * t) + wz * k1, 5);
      float d = (1 - r / R) * 1.25f + (n - 0.5f) * 2.7f - 0.02f - 0.42f * t * t; D[k][j][i] = powf(cl(d, 0, 1), 1.15f) * (1 - 0.45f * t) * ss(1.0f, 0.82f, r); }
    float sig = 4.6f;
    for (int py = 0; py < P; py++) for (int px = 0; px < P; px++) {
      float x = ((px + 0.5f) / P * 2 - 1) * 1.02f, y = (1 - (py + 0.5f) / P * 2) * 1.02f, T = 1, sun = 0, sky = 0; const int N = 52; const float h = 2.f / N;
      for (int s = 0; s < N && T > 0.01f; s++) { float z = 1 - (s + 0.5f) * h, d = at(x, y, z); if (d < 0.002f) continue; float a = 1 - expf(-d * sig * h * 1.0f), o = 0, u = 0; for (int q = 1; q <= 9; q++) { float e = q * 0.075f; o += at(x + L[0] * e, y + L[1] * e, z + L[2] * e); } for (int q = 1; q <= 5; q++) u += at(x, y + q * 0.12f, z); float l = 0.30f + 0.70f * expf(-o * 0.075f * sig * 0.75f), g = 0.45f + 0.55f * expf(-u * 0.12f * sig * 0.6f); sun += T * a * l; sky += T * a * g; T *= 1 - a; }
      float A = 1 - T; unsigned char *q = out + (((f / 8) * P + py) * P * 8 + (f % 8) * P + px) * 4; q[0] = A > 0.002f ? cl(sun / A, 0, 1) * 255 : 200; q[1] = 0; q[2] = A > 0.002f ? cl(sky / A, 0, 1) * 255 : 200; q[3] = cl(A, 0, 1) * 255; }
  }
  FILE *F = fopen(av[2], "wb"); fwrite(out, 4, P * 8 * P * 8, F); fclose(F); return 0;
}
