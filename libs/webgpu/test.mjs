#!/usr/bin/env node
// Tests for libs/webgpu:  node libs/webgpu/test.mjs
// 1. the translator says clearly what it can't do   2. one scene drawn by WebGL and by WebGPU gives the same numbers (test.html)
import { createRequire } from 'node:module';
import { launch, newPage, pageUrl, closeServer } from '../tools/pw.mjs';
const GLSL2WGSL = createRequire(import.meta.url)('./glsl2wgsl.js'); let fails = 0; const ok = (c, what, extra) => { console.log((c ? '  ok   ' : '  FAIL ') + what + (!c && extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); if (!c) fails++; };
const V = 'void main() { gl_Position = vec4(position, 1.); }', says = f => { try { GLSL2WGSL({ vertex: V, fragment: 'precision highp float; out vec4 o;\n' + f }); return ''; } catch (e) { return e.message; } };
ok(says('void main() { o = vec4(1.); }') === '', 'a small shader translates'); ok(/line 2.*"nope" isn't declared/.test(says('void main() { o = vec4(nope); }')), 'an unknown name is named, with its line', says('void main() { o = vec4(nope); }')); ok(/float a gets a vec2/.test(says('void main() { float a = vec2(1.); }')), 'and so is a wrong type'); ok(/line 3/.test(says('void main() {\nfloat a = 1 + 1.; }')), 'and numbers of different kinds'); ok(/line 2.*declared twice/.test(says('void main() { float a = 1.; float a = 2.; }')), 'and a name used twice'); ok(/switch/.test(says('void main() { switch (1) { } }')), 'and what it can\'t do');
{ const s = GLSL2WGSL({ vertex: V, fragment: 'precision highp float; out vec4 o; uniform float uA, uB; uniform sampler2D tX, tY; float used() { return uA + texture(tX, vec2(0.)).r; } float idle() { return uB + texture(tY, vec2(0.)).r; } void main() { o = vec4(used()); }' }); ok(s.uniforms.map(u => u.name).join() === 'uA' && s.textures.map(t => t.name).join() === 'tX', 'only what is used is sent', [s.uniforms, s.textures]); }
{ const s = GLSL2WGSL({ vertex: 'vec3 at; float turn, size = 2.; bool plant() { at = vec3(1.); at.y += 1.; return at.y < size; } void main() { if (plant()) return; gl_Position = vec4(position * size + at, 1.); }' }); ok(/var<private> at_: vec3f;/.test(s.vs) && /var<private> size_: f32 = 2/.test(s.vs) && /at_\.y \+= 1/.test(s.vs), 'variables outside of functions work', s.vs); }
const b = await launch({ args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan,WebGPU'] });
try {
  const { page, errors } = await newPage(b, '640x400'); await page.goto(await pageUrl('libs/webgpu/test.html') + '?test'); const r = await page.evaluate(() => go(true));
  if (r.none) console.log('  skipped: this browser has no WebGPU'); else { ok(r.lit > 0.2 && r.mean < 0.006 && r.off < 0.02, `WebGL and WebGPU draw the same scene (${(r.mean * 1000).toFixed(1)} thousandths apart on average, ${(r.off * 100).toFixed(2)}% of the numbers differ visibly)`, r); ok(r.ready >= 4, 'warm() gets shaders ready ahead', r); ok(r.again < 0.01, 'and after a new device everything comes back', r); } ok(!errors.length, 'no page errors', errors.slice(0, 5));
} finally { await b.close(); await closeServer(); }
console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
