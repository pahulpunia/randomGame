/* GLSL ES 3.00 -> WGSL, so that one shader source draws on both WebGL2 and WebGPU (used by webgpu.js, which draws three.js scenes with it).
   It covers the GLSL that ShaderMaterials here use: functions (also with out / inout parameters), loops, early returns, discard, swizzles,
   ternaries, arrays of uniforms, sampler2D / 3D / 2DArray (and depth textures), several outputs, flat varyings, #define and #ifdef.
   Not covered (it says so with the line): structs, switch, arrays of samplers, inverse().

     const s = GLSL2WGSL({ vertex, fragment, defines, depth: { tDepth: 'ms' | 'one' }, ints: { aM: 'u' } })
     s.vs, s.fs            the two WGSL modules (entry points vs and fs)
     s.uniforms            [{ name, type, size, offset }] of the one uniform block (group 0), s.bytes long
     s.textures            [{ name, type, depth }], group 1: texture at binding 2i, sampler at 2i + 1 (depth textures have no sampler)
     s.attributes          [{ name, type, loc }]           s.outs: how many colours it writes

   What differs between the two worlds is handled here, so shaders never need to know: WebGPU's depth runs 0..1 and its pictures start at the
   top. Pictures drawn into textures are drawn upside down on purpose (FLIP), which makes texture coordinates and gl_FragCoord mean the same. */
(function (root) {
  'use strict';
  const VEC = /^([iub]?)vec([234])$/, W = { void: '', bool: 'bool', int: 'i32', uint: 'u32', float: 'f32', mat2: 'mat2x2f', mat3: 'mat3x3f', mat4: 'mat4x4f' };
  for (const n of [2, 3, 4]) { W['vec' + n] = `vec${n}f`; W['ivec' + n] = `vec${n}i`; W['uvec' + n] = `vec${n}u`; W['bvec' + n] = `vec${n}<bool>`; }
  const SAMPLERS = { sampler2D: 'texture_2d<f32>', sampler3D: 'texture_3d<f32>', sampler2DArray: 'texture_2d_array<f32>', samplerCube: 'texture_cube<f32>' };
  const isType = v => v in W || v in SAMPLERS, dim = t => { const m = VEC.exec(t); return m ? +m[2] : 1; }, base = t => { const m = VEC.exec(t); return m ? { '': 'float', i: 'int', u: 'uint', b: 'bool' }[m[1]] : t[0] === 'm' ? 'float' : t; };
  const vecOf = (b, n) => n === 1 ? b : { float: '', int: 'i', uint: 'u', bool: 'b' }[b] + 'vec' + n, isMat = t => t[0] === 'm' && t[1] === 'a';

  // ---- reading ----
  const TOK = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|((?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?[fF]?|\d+[eE][+-]?\d+[fF]?|0[xX][\da-fA-F]+[uU]?|\d+[uU]?)|([A-Za-z_]\w*)|(<<=|>>=|\+\+|--|<=|>=|==|!=|&&|\|\||\^\^|[-+*/%&|^]=|<<|>>|[-+*/%<>=!&|^~?:;,.(){}[\]])/y;
  function tokens(src, line0 = 1) {
    const out = []; let line = line0; TOK.lastIndex = 0;
    while (TOK.lastIndex < src.length) { const at = TOK.lastIndex, m = TOK.exec(src); if (!m) throw new Error(`GLSL line ${line}: can't read "${src.slice(at, at + 20)}"`); if (m[1]) out.push({ k: 'n', v: m[1], line }); else if (m[2]) out.push({ k: 'i', v: m[2], line }); else if (m[3]) out.push({ k: 'o', v: m[3], line }); for (const c of m[0]) if (c === '\n') line++; }
    return out;
  }
  function read(src, defines) {
    const macros = new Map(Object.entries(defines || {}).map(([k, v]) => [k, tokens(String(v))])), keep = [], on = [];
    src.split('\n').forEach((l, i) => {
      const m = /^\s*#\s*(\w+)\s*(.*?)\s*$/.exec(l); if (!m) { keep.push(on.every(Boolean) ? l : ''); return; } keep.push(''); const [, what, rest] = m;
      if (what === 'ifdef') on.push(macros.has(rest)); else if (what === 'ifndef') on.push(!macros.has(rest)); else if (what === 'if') on.push(!!value(rest.replace(/defined\s*\(\s*(\w+)\s*\)/g, (_, n) => macros.has(n) ? '1' : '0').replace(/[A-Za-z_]\w*/g, n => macros.has(n) ? macros.get(n).map(t => t.v).join(' ') : '0'))); else if (what === 'else') on.push(!on.pop()); else if (what === 'endif') on.pop();
      else if (what === 'define' && on.every(Boolean)) { const d = /^(\w+)(\(?)\s*(.*)$/.exec(rest); if (d[2]) throw new Error(`GLSL line ${i + 1}: #define with parameters isn't supported`); macros.set(d[1], tokens(d[3], i + 1)); }
    });
    const open = (list, seen) => list.flatMap(t => t.k === 'i' && macros.has(t.v) && !seen.includes(t.v) ? open(macros.get(t.v), [...seen, t.v]).map(q => ({ ...q, line: t.line })) : [t]); return open(tokens(keep.join('\n')), []);
  }
  const value = s => { const g = new Gen({ fns: [] }, 'f', {}); return g.ex(new Parser(tokens(s)).expr()).n; };

  const PREC = { '||': 1, '^^': 2, '&&': 3, '|': 4, '^': 5, '&': 6, '==': 7, '!=': 7, '<': 8, '>': 8, '<=': 8, '>=': 8, '<<': 9, '>>': 9, '+': 10, '-': 10, '*': 11, '/': 11, '%': 11 }, PRECISION = ['highp', 'mediump', 'lowp'];
  class Parser {
    constructor(t) { this.t = t; this.i = 0; }
    get now() { return this.t[this.i] || { k: 'end', v: 'the end', line: '?' }; }
    is(v) { return this.now.v === v && this.now.k !== 'n'; }
    eat(v) { if (this.is(v)) { this.i++; return true; } return false; }
    fail(what) { throw new Error(`GLSL line ${this.now.line}: ${what}, got "${this.now.v}" (${this.t.slice(Math.max(0, this.i - 6), this.i + 4).map(t => t.v).join(' ')})`); }
    need(v) { if (!this.eat(v)) this.fail(`expected "${v}"`); }
    name() { if (this.now.k !== 'i') this.fail('expected a name'); return this.t[this.i++].v; }
    type() { while (PRECISION.includes(this.now.v)) this.i++; if (!isType(this.now.v)) this.fail('expected a type (structs are not supported)'); return this.t[this.i++].v; }
    unit() {
      const u = { uniforms: [], ins: [], outs: [], consts: [], vars: [], fns: [] };
      while (this.i < this.t.length) {
        if (this.eat(';')) continue; if (this.eat('precision')) { while (!this.eat(';')) this.i++; continue; } let loc = -1, flat = false, q = '';
        for (;;) { if (this.eat('layout')) { this.need('('); while (!this.eat(')')) { if (this.eat('location')) { this.need('='); loc = +this.now.v; } this.i++; } } else if (this.eat('flat')) flat = true; else if (['smooth', 'centroid', 'invariant', ...PRECISION].includes(this.now.v)) this.i++; else if (['in', 'out', 'uniform', 'const'].includes(this.now.v)) q = this.t[this.i++].v; else break; }
        const type = this.type(); let name = this.name(); if (!q && this.is('(')) { const f = this.fn(type, name); if (f) u.fns.push(f); continue; } if (!q && !this.is(';') && !this.is(',') && !this.is('=') && !this.is('[')) this.fail('expected a function, uniform, in, out, const or variable');
        const list = { uniform: u.uniforms, in: u.ins, out: u.outs, const: u.consts, '': u.vars }[q]; for (;;) { list.push(this.after({ type, name, loc, flat })); if (!this.eat(',')) break; name = this.name(); } this.need(';');
      } return u;
    }
    after(d) { d.size = 0; if (this.eat('[')) { d.size = +this.now.v; this.i++; this.need(']'); } d.init = this.eat('=') ? this.assign() : null; return d; }
    fn(type, name) {
      this.need('('); const params = []; if (!this.eat(')')) { if (this.is('void') && this.t[this.i + 1].v === ')') this.i++; else do { let q = 'in'; for (;;) { if (this.eat('const')) continue; if (['in', 'out', 'inout'].includes(this.now.v)) q = this.t[this.i++].v; else break; } params.push({ q, type: this.type(), name: this.name() }); } while (this.eat(',')); this.need(')'); }
      if (this.eat(';')) return null; return { type, name, params, body: this.block() };
    }
    block() { this.need('{'); const s = []; while (!this.eat('}')) s.push(this.stmt()); return { k: 'block', s }; }
    decl() { const c = this.eat('const'), type = this.type(), vars = []; do vars.push(this.after({ name: this.name() })); while (this.eat(',')); return { k: 'decl', type, c, vars }; }
    isDecl() { return this.is('const') || PRECISION.includes(this.now.v) || this.now.k === 'i' && isType(this.now.v) && this.t[this.i + 1] && this.t[this.i + 1].k === 'i'; }
    stmt() {
      const line = this.now.line, s = this.stmt0(); s.line = line; return s;
    }
    stmt0() {
      if (this.is('{')) return this.block(); if (this.eat(';')) return { k: 'block', s: [] };
      if (this.eat('if')) { this.need('('); const c = this.expr(); this.need(')'); const a = this.stmt(); return { k: 'if', c, a, b: this.eat('else') ? this.stmt() : null }; }
      if (this.eat('for')) { this.need('('); let a = null, c = null, u = null; if (!this.eat(';')) { a = this.isDecl() ? this.decl() : { k: 'expr', e: this.expr() }; this.need(';'); } if (!this.is(';')) c = this.expr(); this.need(';'); if (!this.is(')')) u = this.expr(); this.need(')'); return { k: 'for', a, c, u, body: this.stmt() }; }
      if (this.eat('while')) { this.need('('); const c = this.expr(); this.need(')'); return { k: 'for', a: null, c, u: null, body: this.stmt() }; }
      if (this.eat('do')) { const body = this.stmt(); this.need('while'); this.need('('); const c = this.expr(); this.need(')'); this.need(';'); return { k: 'do', c, body }; }
      if (this.eat('return')) { const e = this.is(';') ? null : this.expr(); this.need(';'); return { k: 'return', e }; }
      for (const w of ['break', 'continue', 'discard']) if (this.eat(w)) { this.need(';'); return { k: w }; } if (this.is('switch')) this.fail("switch isn't supported");
      const s = this.isDecl() ? this.decl() : { k: 'expr', e: this.expr() }; this.need(';'); return s;
    }
    expr() { const a = this.assign(); if (!this.is(',')) return a; const l = [a]; while (this.eat(',')) l.push(this.assign()); return { k: 'comma', l }; }
    assign() { const a = this.tern(), o = this.now; if (o.k === 'o' && /^(=|[-+*/%&|^]=|<<=|>>=)$/.test(o.v)) { this.i++; return { k: 'set', op: o.v, a, b: this.assign() }; } return a; }
    tern() { const c = this.bin(0); if (!this.eat('?')) return c; const a = this.assign(); this.need(':'); return { k: 'tern', c, a, b: this.assign() }; }
    bin(p) { let a = this.unary(); for (;;) { const o = this.now, q = o.k === 'o' ? PREC[o.v] : 0; if (!q || q <= p) return a; this.i++; a = { k: 'bin', op: o.v, a, b: this.bin(q) }; } }
    unary() { const o = this.now; if (o.k === 'o' && ['-', '+', '!', '~', '++', '--'].includes(o.v)) { this.i++; const a = this.unary(); return o.v === '++' || o.v === '--' ? { k: 'inc', op: o.v, a } : { k: 'un', op: o.v, a }; } return this.postfix(); }
    postfix() {
      const t = this.now; let e; this.i++;
      if (t.k === 'n') e = { k: 'num', v: t.v }; else if (t.v === '(') { e = this.expr(); this.need(')'); e = { k: 'par', e }; } else if (t.v === 'true' || t.v === 'false') e = { k: 'bool', v: t.v }; else if (t.k === 'i') { if (this.eat('(')) { const l = []; if (!this.eat(')')) { do l.push(this.assign()); while (this.eat(',')); this.need(')'); } e = { k: 'call', f: t.v, l, line: t.line }; } else e = { k: 'id', v: t.v, line: t.line }; } else { this.i--; this.fail('expected a value'); }
      for (;;) { if (this.eat('[')) { const i = this.expr(); this.need(']'); e = { k: 'idx', a: e, i }; } else if (this.eat('.')) e = { k: 'dot', a: e, f: this.name() }; else if (this.is('++') || this.is('--')) e = { k: 'inc', op: this.t[this.i++].v, a: e }; else return e; }
    }
  }

  // ---- writing ----
  const BUILTIN = { position: 'vec3', normal: 'vec3', uv: 'vec2', instanceMatrix: 'mat4' }, MATRICES = { modelMatrix: 'mat4', viewMatrix: 'mat4', projectionMatrix: 'mat4', modelViewMatrix: 'mat4', normalMatrix: 'mat3', cameraPosition: 'vec3' };
  const SAME = { sin: 0, cos: 0, tan: 0, asin: 0, acos: 0, sinh: 0, cosh: 0, tanh: 0, exp: 0, log: 0, exp2: 0, log2: 0, sqrt: 0, inversesqrt: 'inverseSqrt', abs: 0, sign: 0, floor: 0, trunc: 0, round: 0, ceil: 0, fract: 0, radians: 0, degrees: 0, normalize: 0, dFdx: 'dpdx', dFdy: 'dpdy', fwidth: 0, transpose: 0 };
  const swz = f => f.replace(/[stpq]/g, c => ({ s: 'x', t: 'y', p: 'z', q: 'w' }[c]));
  class Gen {
    constructor(unit, stage, o) {
      this.u = unit; this.stage = stage; this.o = o; this.used = { uni: new Map(), tex: new Map(), attr: new Map(), vary: new Set() }; this.help = new Map(); this.n = 0; this.scopes = [new Map()]; this.pre = null; this.post = null; this.names = {}; for (const f of unit.fns) this.names[f.name] = (this.names[f.name] || 0) + 1;
    }
    err(e, s) { throw new Error(`GLSL line ${e && e.line || this.line || '?'} (${this.stage === 'v' ? 'vertex' : 'fragment'}): ${s}`); }
    tmp() { return 't' + this.n++; }
    find(name) { for (let i = this.scopes.length - 1; i >= 0; i--) { const s = this.scopes[i].get(name); if (s) return s; } return null; }
    fname(f) { return 'f_' + f.name + (this.names[f.name] > 1 ? '_' + f.params.map(p => p.type).join('_') : ''); }
    helper(k, code) { if (!this.help.has(k)) this.help.set(k, code); return k; }
    // names that aren't local: uniforms, attributes, varyings, and what three.js and GL provide
    global(e) {
      const v = e.v, find = l => l && l.find(x => x.name === v); let g;
      if ((g = find(this.u.uniforms))) { if (g.type in SAMPLERS) { this.used.tex.set(v, g.type); return { t: g.type, c: v }; } this.used.uni.set(v, g); return { t: g.type, c: `u.${v}_`, arr: g.size, wide: g.size && dim(g.type) < 3 && !isMat(g.type) ? (dim(g.type) === 1 ? '.x' : '.xy') : '' }; }
      if ((g = find(this.u.ins))) { if (this.stage === 'v') this.used.attr.set(v, g.type); else this.used.vary.add(v); return { t: g.type, c: v + '_' }; } if ((g = find(this.u.outs))) return { t: g.type, c: v + '_' }; if ((g = find(this.u.consts)) || (g = find(this.u.vars))) return { t: g.type, c: v + '_', arr: g.size };
      if (this.stage === 'v' && BUILTIN[v]) { this.used.attr.set(v, BUILTIN[v]); return { t: BUILTIN[v], c: v + '_' }; } if (MATRICES[v]) { this.used.uni.set(v, { name: v, type: MATRICES[v], size: 0 }); return { t: MATRICES[v], c: `u.${v}_` }; }
      if (v === 'gl_Position') return { t: 'vec4', c: 'gl_Position_' }; if (v === 'gl_FragCoord') return { t: 'vec4', c: 'gl_FragCoord_' }; if (v === 'gl_FrontFacing') return { t: 'bool', c: 'gl_FrontFacing_' }; if (v === 'gl_InstanceID') return { t: 'int', c: 'gl_InstanceID_' }; if (v === 'gl_VertexID') return { t: 'int', c: 'gl_VertexID_' }; this.err(e, `"${v}" isn't declared`);
    }
    num(v) { if (/^0x/i.test(v) || /^\d+u?$/i.test(v)) { const un = /u$/i.test(v), n = Number(v.replace(/u$/i, '')); return { t: un ? 'uint' : 'int', c: n + (un ? 'u' : 'i'), n }; } const s = v.replace(/f$/i, ''); return { t: 'float', c: s + 'f', n: Number(s) }; }
    lit(n, t) { return t === 'float' ? { t, c: (Number.isInteger(n) && Math.abs(n) < 1e15 ? n + '.' : String(n)) + 'f', n } : t === 'bool' ? { t, c: String(!!n), n: n ? 1 : 0 } : { t, c: n + (t === 'uint' ? 'u' : 'i'), n }; }
    to(e, b) { if (base(e.t) === b) return e.c; const n = dim(e.t); if (n === 1 && e.n !== undefined && b !== 'bool') return this.lit(b === 'float' ? e.n : Math.trunc(e.n), b).c; return `${W[vecOf(b, n)]}(${e.c})`; }
    splat(e, n) { return dim(e.t) === n ? e.c : `${W[vecOf(base(e.t), n)]}(${e.c})`; }
    ex(e) {
      switch (e.k) {
        case 'num': return this.num(e.v); case 'bool': return { t: 'bool', c: e.v, n: e.v === 'true' ? 1 : 0 }; case 'par': return this.ex(e.e); case 'id': return this.find(e.v) || this.global(e);
        case 'un': { const a = this.ex(e.a); if (e.op === '+') return a; if (a.n !== undefined && e.op === '-') return { t: a.t, c: `(-${a.c})`, n: -a.n }; if (a.n !== undefined && e.op === '!') return this.lit(!a.n, 'bool'); return { t: a.t, c: `(${e.op}${a.c})` }; }
        case 'bin': return this.binary(e); case 'tern': return this.ternary(e); case 'call': return this.call(e);
        case 'idx': { const a = this.ex(e.a), i = this.ex(e.i); if (a.arr) return { t: a.t, c: `${a.c}[${i.c}]${a.wide || ''}` }; return { t: isMat(a.t) ? 'vec' + a.t[3] : base(a.t), c: `${a.c}[${i.c}]` }; }
        case 'dot': { const a = this.ex(e.a), f = swz(e.f); if (e.f === 'length') this.err(e, '.length() isn\'t supported'); return { t: vecOf(base(a.t), f.length), c: `${a.c}.${f}`, root: a, f }; }
        case 'set': case 'inc': this.err(e, 'an assignment inside an expression isn\'t supported'); break; case 'comma': this.err(e, 'the comma operator isn\'t supported here');
      }
    }
    binary(e) {
      const a = this.ex(e.a), b = this.ex(e.b), o = e.op;
      if (a.n !== undefined && b.n !== undefined) { const x = a.n, y = b.n, f = { '<': x < y, '>': x > y, '<=': x <= y, '>=': x >= y, '==': x === y, '!=': x !== y, '&&': !!(x && y), '||': !!(x || y) }; if (o in f) return this.lit(f[o], 'bool'); if (a.t === 'int' && b.t === 'int') { const g = { '+': x + y, '-': x - y, '*': x * y, '/': y ? Math.trunc(x / y) : 0, '%': y ? x % y : 0, '<<': x << y, '>>': x >> y, '&': x & y, '|': x | y, '^': x ^ y }; if (o in g) { const r = this.lit(g[o], 'int'); if (g[o] < 0) r.c = `(${r.c})`; return r; } } }
      if (o === '&&' || o === '||') return { t: 'bool', c: `(${a.c} ${o} ${b.c})` }; if (o === '^^') return { t: 'bool', c: `(${a.c} != ${b.c})` };
      if (o === '==' || o === '!=') { const n = dim(a.t); return { t: 'bool', c: n > 1 ? `${o === '==' ? 'all' : 'any'}(${a.c} ${o} ${b.c})` : `(${a.c} ${o} ${b.c})` }; }
      if (['<', '>', '<=', '>='].includes(o)) return { t: 'bool', c: `(${a.c} ${o} ${b.c})` }; if (o === '<<' || o === '>>') return { t: a.t, c: `(${a.c} ${o} ${this.splat({ t: vecOf('uint', dim(b.t)), c: this.to(b, 'uint') }, dim(a.t))})` };
      if (!isMat(a.t) && !isMat(b.t) && base(a.t) !== base(b.t)) this.err(e, `${a.t} ${o} ${b.t} doesn't match`);
      if (o === '/' && isMat(a.t)) return { t: a.t, c: `(${a.c} * (1.f / ${b.c}))` }; let t = a.t; if (isMat(a.t) && VEC.test(b.t) || !isMat(a.t) && isMat(b.t) && VEC.test(a.t)) t = isMat(a.t) ? b.t : a.t; else if (isMat(b.t)) t = b.t; else if (dim(b.t) > dim(a.t) && !isMat(a.t)) t = b.t; return { t, c: `(${a.c} ${o} ${b.c})` };
    }
    // both sides of a ternary are worked out in WGSL, so one that reads textures or calls functions becomes an if
    heavy(e) { if (!e || typeof e !== 'object') return false; if (Array.isArray(e)) return e.some(x => this.heavy(x)); if (e.k === 'call' && (this.names[e.f] || /^tex/.test(e.f))) return true; return Object.values(e).some(v => typeof v === 'object' && this.heavy(v)); }
    branch(e) { const was = this.pre, wp = this.post; this.pre = []; this.post = null; const r = this.ex(e), pre = this.pre; this.pre = was; this.post = wp; return { r, pre }; }
    ternary(e) {
      const c = this.ex(e.c); if (c.n !== undefined) return this.ex(c.n ? e.a : e.b); if (this.pre && (this.heavy(e.a) || this.heavy(e.b))) { const a = this.branch(e.a), b = this.branch(e.b), t = this.tmp(); this.pre.push(`var ${t}: ${W[a.r.t]}; if (${c.c}) { ${a.pre.join(' ')} ${t} = ${a.r.c}; } else { ${b.pre.join(' ')} ${t} = ${b.r.c}; }`); return { t: a.r.t, c: t }; }
      const a = this.ex(e.a), b = this.ex(e.b); return { t: a.t, c: `select(${b.c}, ${a.c}, ${c.c})` };
    }
    construct(type, l, e) {
      if (isMat(type)) { const n = +type[3]; if (l.length === 1 && isMat(l[0].t)) { const m = +l[0].t[3]; if (m === n) return l[0].c; if (m < n) this.err(e, `${type}(${l[0].t}) isn't supported`); const k = `m${m}to${n}`; this.helper(k, `fn ${k}(m: mat${m}x${m}f) -> ${W[type]} { return ${W[type]}(${Array.from({ length: n }, (_, i) => `m[${i}].${'xyzw'.slice(0, n)}`).join(', ')}); }`); return `${k}(${l[0].c})`; } if (l.length === 1) { const k = `diag${n}`; this.helper(k, `fn ${k}(d: f32) -> ${W[type]} { return ${W[type]}(${Array.from({ length: n * n }, (_, i) => i % (n + 1) ? '0f' : 'd').join(', ')}); }`); return `${k}(${this.to(l[0], 'float')})`; } return `${W[type]}(${l.map(x => this.to(x, 'float')).join(', ')})`; }
      const n = dim(type), b = base(type); if (n === 1) { const a = l[0]; return dim(a.t) > 1 ? this.to({ t: base(a.t), c: a.c + '.x' }, b) : this.to(a, b); } if (l.length === 1) { const a = l[0], m = dim(a.t); if (m === 1) return `${W[type]}(${this.to(a, b)})`; if (m < n) this.err(e, `${type}(${a.t}) has too few parts`); return this.to(m > n ? { t: vecOf(base(a.t), n), c: `${a.c}.${'xyzw'.slice(0, n)}` } : a, b); }
      let k = 0; const out = []; for (const a of l) { const m = dim(a.t), r = Math.min(m, n - k); if (r <= 0) this.err(e, `${type}(...) has too many parts`); out.push(this.to(r < m ? { t: vecOf(base(a.t), r), c: `${a.c}.${'xyzw'.slice(0, r)}` } : a, b)); k += r; } if (k < n) this.err(e, `${type}(...) has too few parts`); return `${W[type]}(${out.join(', ')})`;
    }
    texture(e) {
      const f = e.f, s = e.l[0]; if (s.k !== 'id') this.err(e, 'a texture has to be a uniform'); const T = this.global(s), n = s.v, l = e.l.slice(1).map(x => this.ex(x)); if (!(T.t in SAMPLERS)) this.err(e, `${n} isn't a texture`); const d = this.o.depth && this.o.depth[n], uv = l[0];
      if (f === 'textureSize') return { t: T.t === 'sampler3D' ? 'ivec3' : 'ivec2', c: `${T.t === 'sampler3D' ? 'vec3i' : 'vec2i'}(textureDimensions(t_${n}))` };
      if (f === 'texelFetch') return { t: 'vec4', c: d ? `vec4f(textureLoad(t_${n}, ${uv.c}, 0), 0f, 0f, 1f)` : `textureLoad(t_${n}, ${uv.c}, ${l[1] ? l[1].c : '0'})` };
      if (d) { const k = 'td_' + n; this.helper(k, `fn ${k}(p: vec2f) -> vec4f { let s = vec2i(textureDimensions(t_${n})); return vec4f(textureLoad(t_${n}, clamp(vec2i(floor(p * vec2f(s))), vec2i(0), s - vec2i(1)), 0), 0f, 0f, 1f); }`); return { t: 'vec4', c: `${k}(${uv.c})` }; }
      const arr = T.t === 'sampler2DArray', at = (fn, more) => { if (!arr) return `${fn}(t_${n}, s_${n}, ${uv.c}${more})`; const k = `ta_${fn}_${n}`; this.helper(k, `fn ${k}(p: vec3f${more ? ', l: f32' : ''}) -> vec4f { return ${fn}(t_${n}, s_${n}, p.xy, i32(p.z + .5f)${more ? ', l' : ''}); }`); return `${k}(${uv.c}${more})`; };
      if (f === 'textureLod') return { t: 'vec4', c: at('textureSampleLevel', ', ' + l[1].c) }; if (f === 'textureGrad') { if (arr) { const k = `ta_grad_${n}`; this.helper(k, `fn ${k}(p: vec3f, x: vec2f, y: vec2f) -> vec4f { return textureSampleGrad(t_${n}, s_${n}, p.xy, i32(p.z + .5f), x, y); }`); return { t: 'vec4', c: `${k}(${uv.c}, ${l[1].c}, ${l[2].c})` }; } return { t: 'vec4', c: `textureSampleGrad(t_${n}, s_${n}, ${uv.c}, ${l[1].c}, ${l[2].c})` }; } if (f !== 'texture') this.err(e, `${f} isn't supported`);
      if (this.stage === 'v') return { t: 'vec4', c: at('textureSampleLevel', ', 0f') }; return { t: 'vec4', c: l[1] ? at('textureSampleBias', ', ' + l[1].c) : at('textureSample', '') };
    }
    call(e) {
      const f = e.f; if (isType(f)) { const l = e.l.map(x => this.ex(x)), c = this.construct(f, l, e), one = l.length === 1 && l[0].n !== undefined && dim(f) === 1 && f !== 'bool' ? (f === 'float' ? l[0].n : Math.trunc(l[0].n)) : undefined; return { t: f, c, n: one }; } if (/^tex/.test(f) && !this.names[f]) return this.texture(e);
      if (this.names[f]) {
        const l = e.l.map(x => this.ex(x)), list = this.u.fns.filter(x => x.name === f), F = list.length === 1 ? list[0] : list.find(x => x.params.length === l.length && x.params.every((p, i) => p.type === l[i].t)); if (!F || F.params.length !== l.length) this.err(e, `no ${f}(${l.map(x => x.t).join(', ')})`);
        const a = F.params.map((p, i) => { if (l[i].t !== p.type) this.err(e, `${f}: ${p.name} is a ${p.type}, not a ${l[i].t}`); if (p.q === 'in') return l[i].c; if (!this.pre || !this.post) this.err(e, `${f}: out parameters don't work here`); const t = this.tmp(); this.pre.push(`var ${t}: ${W[p.type]} = ${l[i].c};`); this.post.push(...this.store(l[i], '=', { t: p.type, c: t })); return '&' + t; }); this.call_(F); return { t: F.type, c: `${this.fname(F)}(${a.join(', ')})` };
      }
      const l = e.l.map(x => this.ex(x)), a = l[0], n = Math.max(...l.map(x => dim(x.t))), T = l.find(x => dim(x.t) === n).t, all = () => l.map(x => this.splat(x, n)).join(', '), S = n === 1 ? 'f32' : `vec${n}f`;
      if (f in SAME) return { t: a.t, c: `${SAME[f] || f}(${a.c})` };
      switch (f) {
        case 'pow': return { t: T, c: `pow(${all()})` }; case 'min': case 'max': case 'clamp': return { t: T, c: `${f}(${all()})` }; case 'step': return { t: T, c: `step(${all()})` }; case 'atan': return { t: T, c: l.length > 1 ? `atan2(${all()})` : `atan(${a.c})` };
        case 'mix': if (base(l[2].t) === 'bool') return { t: a.t, c: `select(${a.c}, ${l[1].c}, ${l[2].c})` }; return { t: a.t, c: `mix(${a.c}, ${l[1].c}, ${l[2].c})` };
        // edges may be given in either order, which WGSL's own doesn't promise
        case 'smoothstep': { const k = 'sstep' + n; this.helper(k, `fn ${k}(a: ${S}, b: ${S}, x: ${S}) -> ${S} { let t = clamp((x - a) / (b - a), ${S}(0f), ${S}(1f)); return t * t * (3f - 2f * t); }`); return { t: T, c: `${k}(${all()})` }; }
        case 'mod': { const k = 'mod' + n; this.helper(k, `fn ${k}(x: ${S}, y: ${S}) -> ${S} { return x - y * floor(x / y); }`); return { t: T, c: `${k}(${all()})` }; }
        case 'length': case 'distance': case 'dot': return { t: 'float', c: `${f}(${l.map(x => x.c).join(', ')})` }; case 'determinant': return { t: 'float', c: `determinant(${a.c})` }; case 'cross': return { t: 'vec3', c: `cross(${a.c}, ${l[1].c})` }; case 'reflect': case 'refract': return { t: a.t, c: `${f}(${l.map(x => x.c).join(', ')})` }; case 'faceforward': return { t: a.t, c: `faceForward(${l.map(x => x.c).join(', ')})` };
        case 'any': case 'all': return { t: 'bool', c: `${f}(${a.c})` }; case 'not': return { t: a.t, c: `(!${a.c})` };
        case 'lessThan': case 'lessThanEqual': case 'greaterThan': case 'greaterThanEqual': case 'equal': case 'notEqual': return { t: vecOf('bool', n), c: `(${a.c} ${{ lessThan: '<', lessThanEqual: '<=', greaterThan: '>', greaterThanEqual: '>=', equal: '==', notEqual: '!=' }[f]} ${l[1].c})` };
        case 'floatBitsToInt': return { t: vecOf('int', n), c: `bitcast<${W[vecOf('int', n)]}>(${a.c})` }; case 'floatBitsToUint': return { t: vecOf('uint', n), c: `bitcast<${W[vecOf('uint', n)]}>(${a.c})` }; case 'intBitsToFloat': case 'uintBitsToFloat': return { t: vecOf('float', n), c: `bitcast<${S}>(${a.c})` };
      } this.err(e, `${f}() isn't supported`);
    }
    // write to a variable, a part of one, or several parts at once (which WGSL can't do in one go)
    store(a, op, b) {
      if (a.f && a.f.length > 1) { const t = this.tmp(), v = op === '=' ? b.c : `(${a.c} ${op.slice(0, -1)} ${b.c})`; return [`{ let ${t} = ${v}; ${[...a.f].map((c, i) => `${a.root.c}.${c} = ${t}.${'xyzw'[i]};`).join(' ')} }`]; }
      if (op === '<<=' || op === '>>=') return [`${a.c} ${op} ${this.to(b, 'uint')};`]; if (op === '=' && a.t !== b.t) this.err(null, `can't put a ${b.t} into a ${a.t} (${a.c})`); return [`${a.c} ${op} ${b.c};`];
    }
    effect(e) {
      if (e.k === 'comma') return e.l.flatMap(x => this.effect(x)); if (e.k === 'par') return this.effect(e.e); if (e.k === 'inc') { const a = this.ex(e.a); return a.t === 'float' ? [`${a.c} ${e.op[0]}= 1f;`] : [`${a.c}${e.op};`]; }
      if (e.k === 'set') { if (e.b.k === 'set') { const r = this.effect(e.b); return [...r, ...this.effect({ k: 'set', op: e.op, a: e.a, b: e.b.a })]; } const b = this.ex(e.b), a = this.ex(e.a); return this.store(a, e.op, b); } if (e.k === 'call') return [this.ex(e).c + ';']; this.err(e, 'this statement does nothing');
    }
    // one statement with what has to happen before and after it
    lifted(f) { const pre = this.pre, post = this.post; this.pre = []; this.post = []; const r = f(), out = [...this.pre, ...r, ...this.post]; this.pre = pre; this.post = post; return out; }
    declare(name, t, more = {}) { const c = name + '_'; if (this.scopes[this.scopes.length - 1].has(name)) this.err(null, `"${name}" is declared twice`); this.scopes[this.scopes.length - 1].set(name, { t, c, ...more }); return c; }
    body(s) { this.scopes.push(new Map()); const r = s.k === 'block' ? s.s.flatMap(x => this.st(x)) : this.st(s); this.scopes.pop(); return r; }
    st(s) {
      if (s.line) this.line = s.line;
      switch (s.k) {
        case 'block': return ['{', ...this.body(s), '}'];
        case 'decl': return s.vars.flatMap(v => this.lifted(() => { const T = W[s.type]; if (v.size) { const c = this.declare(v.name, s.type, { arr: v.size }); return [`var ${c}: array<${T}, ${v.size}>;`]; } if (!v.init) return [`var ${this.declare(v.name, s.type)}: ${T};`]; const r = this.ex(v.init); if (r.t !== s.type) this.err(s, `${s.type} ${v.name} gets a ${r.t}`); return [`${s.c ? 'let' : 'var'} ${this.declare(v.name, s.type)}: ${T} = ${r.c};`]; }));
        case 'expr': return this.lifted(() => this.effect(s.e));
        case 'if': { const o = this.lifted(() => { const c = this.ex(s.c); if (c.n !== undefined) return c.n ? ['{', ...this.body(s.a), '}'] : s.b ? ['{', ...this.body(s.b), '}'] : []; return [`if (${c.c}) {`, ...this.keep(() => this.body(s.a)), '}', ...(s.b ? ['else {', ...this.keep(() => this.body(s.b)), '}'] : [])]; }); return o; }
        case 'for': {
          this.scopes.push(new Map()); const a = s.a ? this.st(s.a) : [], c = s.c ? this.branch(s.c) : null, u = s.u ? this.effect(s.u) : [], body = this.body(s.body); this.scopes.pop();
          if (a.length < 2 && u.length < 2 && !(c && c.pre.length)) return [`for (${a.length ? a[0] : ';'} ${c ? c.r.c : ''}; ${u.length ? u[0].slice(0, -1) : ''}) {`, ...body, '}'];
          return ['{', ...a, 'loop {', ...(c ? [...c.pre, `if (!${c.r.c}) { break; }`] : []), '{', ...body, '}', ...(u.length ? ['continuing {', ...u, '}'] : []), '}', '}'];
        }
        case 'do': { const body = this.body(s.body), c = this.branch(s.c); return ['loop {', '{', ...body, '}', ...c.pre, `if (!${c.r.c}) { break; }`, '}']; }
        case 'return': return s.e ? this.lifted(() => { const r = this.ex(s.e); if (r.t !== this.ret) this.err(s, `returns a ${r.t} instead of a ${this.ret}`); return [`return ${r.c};`]; }) : ['return;'];
        case 'break': case 'continue': return [s.k + ';']; case 'discard': return [this.ret === 'void' ? 'discard; return;' : `discard; return ${W[this.ret]}();`];
      }
    }
    keep(f) { const a = this.pre, b = this.post; this.pre = null; this.post = null; const r = f(); this.pre = a; this.post = b; return r; }
    call_(F) { if (!this.need.has(F)) { this.need.add(F); this.todo.push(F); } }
    fn(F) {
      const set = new Set(), walk = e => { if (!e || typeof e !== 'object') return; if (Array.isArray(e)) { e.forEach(walk); return; } if (e.k === 'set' || e.k === 'inc') { let r = e.a; while (r && r.k !== 'id') r = r.a || r.e; if (r) set.add(r.v); } if (e.k === 'call') for (const G of this.u.fns) if (G.name === e.f) G.params.forEach((p, i) => { if (p.q !== 'in' && e.l[i]) { let r = e.l[i]; while (r && r.k !== 'id') r = r.a || r.e; if (r) set.add(r.v); } }); Object.values(e).forEach(walk); }; walk(F.body);
      this.scopes.push(new Map()); this.ret = F.type; const copy = [], ps = F.params.map(p => { if (p.type in SAMPLERS) this.err(null, `${F.name}: a texture can't be a parameter`); if (p.q !== 'in') { this.scopes[this.scopes.length - 1].set(p.name, { t: p.type, c: `(*${p.name}_)` }); return `${p.name}_: ptr<function, ${W[p.type]}>`; } const c = this.declare(p.name, p.type); if (!set.has(p.name)) return `${c}: ${W[p.type]}`; copy.push(`var ${c}: ${W[p.type]} = ${c}0;`); return `${c}0: ${W[p.type]}`; });
      const code = `fn ${this.fname(F)}(${ps.join(', ')})${F.type === 'void' ? '' : ` -> ${W[F.type]}`} {\n${[...copy, ...this.body(F.body)].join('\n')}\n}`; this.scopes.pop(); return code;
    }
    run() { const main = this.u.fns.find(f => f.name === 'main'); if (!main) this.err(null, 'there is no main()'); this.need = new Set([main]); this.todo = [main]; const out = []; while (this.todo.length) out.push(this.fn(this.todo.shift())); const cs = this.u.consts.map(c => { const r = this.ex(c.init); return `const ${c.name}_: ${W[c.type]} = ${r.c};`; }); this.code = out.reverse().join('\n'); this.constCode = [...cs, ...this.u.vars.map(g => `var<private> ${g.name}_: ${g.size ? `array<${W[g.type]}, ${g.size}>` : W[g.type]}${g.init ? ' = ' + this.to(this.ex(g.init), base(g.type)) : ''};`)].join('\n'); return this; }
  }

  // ---- where uniforms sit in their block (WGSL's rules, which are std140's) ----
  function place(list) {
    let at = 0; const out = []; for (const g of list) { const n = dim(g.type), one = isMat(g.type) ? { a: g.type === 'mat2' ? 8 : 16, s: { mat2: 16, mat3: 48, mat4: 64 }[g.type] } : { a: [4, 4, 8, 16, 16][n], s: n * 4 }; if (g.size) { one.a = 16; one.s = Math.ceil(one.s / 16) * 16 * g.size; } at = Math.ceil(at / one.a) * one.a; out.push({ name: g.name, type: g.type, size: g.size, offset: at }); at += one.s; } return { list: out, bytes: Math.max(16, Math.ceil(at / 16) * 16) };
  }

  function GLSL2WGSL(o) {
    const V = new Gen(new Parser(read(o.vertex, o.defines)).unit(), 'v', o).run(), F = o.fragment ? new Gen(new Parser(read(o.fragment, o.defines)).unit(), 'f', o).run() : null, uni = new Map([...V.used.uni, ...(F ? F.used.uni : [])]);
    // the big things first, so that nothing is lost to gaps
    const P = place([...uni.values()].sort((a, b) => (b.size ? 9 : isMat(b.type) ? 8 : dim(b.type)) - (a.size ? 9 : isMat(a.type) ? 8 : dim(a.type)))), wide = g => g.size ? (dim(g.type) < 3 && !isMat(g.type) ? 'vec4f' : W[g.type]) : W[g.type], block = P.list.length ? `struct U_ {\n${P.list.map(g => `  ${g.name}_: ${g.size ? `array<${wide(g)}, ${g.size}>` : wide(g)},`).join('\n')}\n}\n@group(0) @binding(0) var<uniform> u: U_;\n` : '';
    for (const g of P.list) if (g.size && dim(g.type) < 3 && !isMat(g.type) && base(g.type) !== 'float') throw new Error(`uniform ${g.name}: arrays of ${g.type} aren't supported`);
    const tex = [...new Map([...V.used.tex, ...(F ? F.used.tex : [])])].map(([name, type]) => ({ name, type, depth: o.depth && o.depth[name] || '' })), texCode = tex.map((t, i) => t.depth ? `@group(1) @binding(${i * 2}) var t_${t.name}: ${t.depth === 'ms' ? 'texture_depth_multisampled_2d' : 'texture_depth_2d'};` : `@group(1) @binding(${i * 2}) var t_${t.name}: ${SAMPLERS[t.type]};\n@group(1) @binding(${i * 2 + 1}) var s_${t.name}: sampler;`).join('\n');
    const priv = l => l.map(g => `var<private> ${g.name}_: ${W[g.type]};`).join('\n'), vary = F ? F.u.ins.filter(g => F.used.vary.has(g.name)) : [], flat = g => base(g.type) !== 'float' || g.flat ? ' @interpolate(flat)' : '';
    for (const g of vary) { const v = V.u.outs.find(x => x.name === g.name); if (!v || v.type !== g.type) throw new Error(`varying ${g.name} (${g.type}) isn't written by the vertex shader`); }
    let loc = 0; const attr = [...V.used.attr].map(([name, type]) => { const a = { name, type, loc }; loc += isMat(type) ? +type[3] : 1; return a; }), ints = o.ints || {}, inType = a => ints[a.name] ? { u: `vec${Math.max(2, dim(a.type))}u`, i: `vec${Math.max(2, dim(a.type))}i` }[ints[a.name]] : W[a.type];
    const vin = attr.flatMap(a => isMat(a.type) ? Array.from({ length: +a.type[3] }, (_, i) => `  @location(${a.loc + i}) ${a.name}_${i}: vec${a.type[3]}f,`) : [`  @location(${a.loc}) ${a.name}_: ${inType(a)},`]), load = attr.map(a => isMat(a.type) ? `${a.name}_ = ${W[a.type]}(${Array.from({ length: +a.type[3] }, (_, i) => `i.${a.name}_${i}`).join(', ')});` : `${a.name}_ = ${ints[a.name] ? (dim(a.type) === 1 ? `f32(i.${a.name}_.x)` : `${W[a.type]}(i.${a.name}_)`) : `i.${a.name}_`};`);
    const ids = /gl_(Instance|Vertex)ID_/.test(V.code);
    const vs = `${block}${texCode}\noverride FLIP: f32 = -1f;\n${priv(V.u.outs)}\n${attr.map(a => `var<private> ${a.name}_: ${W[a.type]};`).join('\n')}\nvar<private> gl_Position_: vec4f;${ids ? ' var<private> gl_InstanceID_: i32; var<private> gl_VertexID_: i32;' : ''}\n${V.constCode}\n${[...V.help.values()].join('\n')}\n${V.code}\n${vin.length ? `struct VIn {\n${vin.join('\n')}\n}\n` : ''}struct VOut {\n  @builtin(position) at_: vec4f,\n${vary.map((g, i) => `  @location(${i})${flat(g)} ${g.name}_: ${W[g.type]},`).join('\n')}\n}\n@vertex fn vs(${vin.length ? 'i: VIn' : ''}${ids ? ', @builtin(instance_index) ii_: u32, @builtin(vertex_index) vi_: u32' : ''}) -> VOut {\n${load.join('\n')}\n${ids ? 'gl_InstanceID_ = i32(ii_); gl_VertexID_ = i32(vi_);\n' : ''}f_main();\nvar o: VOut; let p = gl_Position_; o.at_ = vec4f(p.x, p.y * FLIP, (p.z + p.w) * .5f, p.w);\n${vary.map(g => `o.${g.name}_ = ${g.name}_;`).join('\n')}\nreturn o;\n}\n`;
    let fs = '', outs = 0; if (F) {
      const O = F.u.outs.map((g, i) => ({ ...g, loc: g.loc < 0 ? i : g.loc })), coord = /gl_FragCoord_/.test(F.code), front = /gl_FrontFacing_/.test(F.code), args = [...(vary.length ? ['i: FIn'] : []), ...(coord ? ['@builtin(position) at_: vec4f'] : []), ...(front ? ['@builtin(front_facing) ff_: bool'] : [])]; outs = O.length;
      fs = `diagnostic(off, derivative_uniformity);\n${block}${texCode}\n${priv(F.u.outs)}\n${priv(vary)}\n${coord ? 'var<private> gl_FragCoord_: vec4f;\n' : ''}${front ? 'var<private> gl_FrontFacing_: bool;\n' : ''}${F.constCode}\n${[...F.help.values()].join('\n')}\n${F.code}\n${vary.length ? `struct FIn {\n${vary.map((g, i) => `  @location(${i})${flat(g)} ${g.name}_: ${W[g.type]},`).join('\n')}\n}\n` : ''}struct FOut {\n${O.map(g => `  @location(${g.loc}) ${g.name}_: ${W[g.type]},`).join('\n')}\n}\n@fragment fn fs(${args.join(', ')}) -> FOut {\n${vary.map(g => `${g.name}_ = i.${g.name}_;`).join('\n')}\n${coord ? 'gl_FragCoord_ = at_;\n' : ''}${front ? 'gl_FrontFacing_ = ff_;\n' : ''}f_main();\nvar o: FOut;\n${O.map(g => `o.${g.name}_ = ${g.name}_;`).join('\n')}\nreturn o;\n}\n`;
    }
    return { vs, fs, uniforms: P.list, bytes: P.bytes, textures: tex, attributes: attr, varyings: vary.length, outs };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = GLSL2WGSL; else root.GLSL2WGSL = GLSL2WGSL;
})(typeof window !== 'undefined' ? window : globalThis);
