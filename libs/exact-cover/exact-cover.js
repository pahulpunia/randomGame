/* ExactCover: a fast puzzle solver (Knuth's Algorithm X with dancing links) for checking that generated
   puzzles have exactly one solution, solving them, and generating them. Works in the browser
   (<script src=".../exact-cover.js"> sets window.ExactCover) and in Node (require / import).

   Most grid puzzles are exact-cover problems: list every possible "placement" (a digit in a cell, a domino
   on two cells, a queen on a square) and the constraints it fills ("cell r3c4 is filled", "row 3 has a 7").
   A solution picks placements that fill every PRIMARY constraint exactly once and every SECONDARY
   constraint at most once.

     const p = ExactCover.problem();
     p.add({ r, c, d }, [`cell${r},${c}`, `row${r}#${d}`, `col${c}#${d}`, `box${b}#${d}`]);   // repeat for every option
     p.require('extra');          // (optional) declare a primary constraint with no options yet
     p.solve({ limit: 2 })        -> [[data, data, ...], ...]    solutions as lists of the `data` you passed
     p.count(2)                   -> 0, 1 or 2 (stops at the limit; 2 means "more than one")
     p.unique()                   -> true if there is exactly one solution
     p.solve({ limit: 1, random: rand })   a random solution (rand() in [0,1)), for generating puzzles

   Secondary ("at most once") constraints: p.add(data, primaryNames, secondaryNames), e.g. diagonals in
   N-queens or "no two crowns touch" style rules.
   Rules that aren't exact cover (sums, comparisons): filter options before adding them, or pass
   accept(partialDataList, data) -> false to prune a branch while searching (slower; check it's needed).   */
(function (root) {
  'use strict';

  function problem() {
    const names = new Map();      // constraint name -> column index
    const primary = [];           // column index -> true if primary
    const rows = [];              // { data, cols: [indices] }
    const col = (name, prim) => {
      let i = names.get(name);
      if (i === undefined) { i = primary.length; names.set(name, i); primary.push(prim); }
      else if (prim) primary[i] = true;
      return i;
    };
    const api = {
      add(data, prim = [], sec = []) {
        const cols = [...new Set([...prim.map(n => col(n, true)), ...sec.map(n => col(n, false))])];
        rows.push({ data, cols });
        return api;
      },
      require(...ns) { ns.forEach(n => col(n, true)); return api; },
      optional(...ns) { ns.forEach(n => col(n, false)); return api; },
      get size() { return { options: rows.length, constraints: primary.length }; },
      solve(opts = {}) { return search(primary, rows, opts).map(sol => sol.map(r => rows[r].data)); },
      count(limit = 2, opts = {}) { return search(primary, rows, { ...opts, limit, countOnly: true }); },
      unique(opts = {}) { return api.count(2, opts) === 1; }
    };
    return api;
  }

  // Dancing links over flat typed arrays. Node 0 is the root; nodes 1..C are column headers.
  function search(primary, rows, { limit = Infinity, random = null, countOnly = false, accept = null, maxSteps = Infinity } = {}) {
    const C = primary.length;
    let total = C + 1;
    for (const r of rows) total += r.cols.length;
    const L = new Int32Array(total), R = new Int32Array(total), U = new Int32Array(total), D = new Int32Array(total);
    const COL = new Int32Array(total), ROW = new Int32Array(total), S = new Int32Array(C + 1);
    // headers: primary columns linked into the root's list; secondary ones only link to themselves
    let last = 0;
    for (let c = 1; c <= C; c++) {
      U[c] = D[c] = c; COL[c] = c;
      if (primary[c - 1]) { L[c] = last; R[last] = c; last = c; } else { L[c] = R[c] = c; }
    }
    R[last] = 0; L[0] = last;
    let n = C + 1;
    rows.forEach((r, ri) => {
      let first = -1;
      for (const ci of r.cols) {
        const c = ci + 1;
        COL[n] = c; ROW[n] = ri; S[c]++;
        U[n] = U[c]; D[n] = c; D[U[c]] = n; U[c] = n;
        if (first < 0) { first = n; L[n] = R[n] = n; } else { L[n] = L[first]; R[n] = first; R[L[first]] = n; L[first] = n; }
        n++;
      }
    });

    const cover = (c) => {
      R[L[c]] = R[c]; L[R[c]] = L[c];
      for (let i = D[c]; i !== c; i = D[i]) for (let j = R[i]; j !== i; j = R[j]) { D[U[j]] = D[j]; U[D[j]] = U[j]; S[COL[j]]--; }
    };
    const uncover = (c) => {
      for (let i = U[c]; i !== c; i = U[i]) for (let j = L[i]; j !== i; j = L[j]) { S[COL[j]]++; D[U[j]] = j; U[D[j]] = j; }
      R[L[c]] = c; L[R[c]] = c;
    };

    const out = []; let found = 0, steps = 0;
    const picked = [];
    let stop = false;
    (function rec() {
      if (R[0] === 0) {
        found++;
        if (!countOnly) out.push(picked.map(i => ROW[i]));
        if (found >= limit) stop = true;
        return;
      }
      if (++steps > maxSteps) { stop = true; return; }
      // choose the primary column with the fewest options left
      let c = R[0], best = S[c];
      for (let j = R[c]; j !== 0 && best > 1; j = R[j]) if (S[j] < best) { c = j; best = S[j]; }
      if (best === 0) return;
      cover(c);
      let opts = [];
      for (let r = D[c]; r !== c; r = D[r]) opts.push(r);
      if (random) for (let i = opts.length - 1; i > 0; i--) { const k = Math.floor(random() * (i + 1)); [opts[i], opts[k]] = [opts[k], opts[i]]; }
      for (const r of opts) {
        if (accept && !accept(picked.map(i => rows[ROW[i]].data), rows[ROW[r]].data)) continue;
        picked.push(r);
        for (let j = R[r]; j !== r; j = R[j]) cover(COL[j]);
        rec();
        for (let j = L[r]; j !== r; j = L[j]) uncover(COL[j]);
        picked.pop();
        if (stop) break;
      }
      uncover(c);
    })();
    if (steps > maxSteps) search.lastTimedOut = true;
    return countOnly ? found : out;
  }

  /* ---- ready-made problems for common puzzle types ---- */

  // Sudoku of size N = bw*bh (default 9 with 3x3 boxes). grid: array of N*N numbers, 0 = empty.
  function sudoku(grid, bw = 3, bh = bw) {
    const N = bw * bh, p = problem();
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const g = grid[r * N + c];
      const b = Math.floor(r / bh) * (N / bw) + Math.floor(c / bw);
      for (let d = 1; d <= N; d++) {
        if (g && g !== d) continue;
        p.add({ r, c, d }, [`p${r},${c}`, `r${r}#${d}`, `c${c}#${d}`, `b${b}#${d}`]);
      }
    }
    return p;
  }
  const sudokuGrid = (sol, N) => { const g = Array(N * N).fill(0); for (const { r, c, d } of sol) g[r * N + c] = d; return g; };

  // Tilings with dominoes: cells = list of [r, c] (any shape), each domino covers two neighbouring cells.
  // dominoes (optional): list of [a, b] pips; then every domino must be used exactly once and
  // check(cellA, pipA, cellB, pipB) can reject placements (e.g. region sums are checked afterwards).
  function dominoTiling(cells, dominoes = null, check = null) {
    const key = (r, c) => r + ',' + c, has = new Set(cells.map(([r, c]) => key(r, c))), p = problem();
    for (const [r, c] of cells) for (const [dr, dc] of [[0, 1], [1, 0]]) {
      const r2 = r + dr, c2 = c + dc;
      if (!has.has(key(r2, c2))) continue;
      if (!dominoes) { p.add({ a: [r, c], b: [r2, c2] }, [key(r, c), key(r2, c2)]); continue; }
      dominoes.forEach(([x, y], i) => {
        for (const [pa, pb] of x === y ? [[x, y]] : [[x, y], [y, x]]) {
          if (check && !check([r, c], pa, [r2, c2], pb)) continue;
          p.add({ a: [r, c], b: [r2, c2], pa, pb, i }, [key(r, c), key(r2, c2), 'dom' + i]);
        }
      });
    }
    return p;
  }

  // N-queens style: one per row and column, at most one per diagonal.
  function queens(N) {
    const p = problem();
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) p.add({ r, c }, [`r${r}`, `c${c}`], [`d${r + c}`, `a${r - c}`]);
    return p;
  }

  // "Crowns" / LinkedIn-Queens style: one per row, column and coloured region, and no two touching (even
  // diagonally). regions: array of N*N region ids. Touching is "at most one per 2x2 window" (secondary).
  function crowns(regions, N = Math.round(Math.sqrt(regions.length))) {
    const p = problem();
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const win = [];
      for (let wr = r - 1; wr <= r; wr++) for (let wc = c - 1; wc <= c; wc++) if (wr >= 0 && wc >= 0 && wr < N - 1 && wc < N - 1) win.push(`w${wr},${wc}`);
      p.add({ r, c }, [`r${r}`, `c${c}`, `g${regions[r * N + c]}`], win);
    }
    return p;
  }

  const api = { problem, sudoku, sudokuGrid, dominoTiling, queens, crowns, _search: search };
  root.ExactCover = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
