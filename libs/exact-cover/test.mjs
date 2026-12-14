// node libs/exact-cover/test.mjs   checks the solver against known answers
import { createRequire } from 'node:module';
const EC = createRequire(import.meta.url)('./exact-cover.js');
let fails = 0;
const eq = (got, want, what) => { const ok = JSON.stringify(got) === JSON.stringify(want); console.log((ok ? 'ok   ' : 'FAIL ') + what + (ok ? '' : `  got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`)); if (!ok) fails++; };
const t = (f) => { const s = performance.now(); const v = f(); return [v, (performance.now() - s).toFixed(0) + ' ms']; };

let [v, ms] = t(() => EC.queens(8).count(Infinity)); eq(v, 92, `8 queens: 92 solutions (${ms})`);
[v, ms] = t(() => EC.queens(10).count(Infinity)); eq(v, 724, `10 queens: 724 solutions (${ms})`);
eq(EC.dominoTiling([[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]]).count(Infinity), 3, '2x3 domino tilings: 3');
const cells = []; for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) cells.push([r, c]);
[v, ms] = t(() => EC.dominoTiling(cells).count(Infinity)); eq(v, 6728, `6x6 domino tilings: 6728 (${ms})`);

// a hard published sudoku ("AI Escargot"), which has exactly one solution
const g = '100007090030020008009600500005300900010080002600004000300000010040000007007000300'.split('').map(Number);
[v, ms] = t(() => EC.sudoku(g).unique()); eq(v, true, `AI Escargot is unique (${ms})`);
const sol = EC.sudokuGrid(EC.sudoku(g).solve({ limit: 1 })[0], 9).join('');
eq(sol, '162857493534129678789643521475312986913586742628794135356478219241935867897261354', 'AI Escargot solution');
g[0] = 0; eq(EC.sudoku(g).count(2), 2, 'removing a clue makes it ambiguous');
eq(EC.sudoku(Array(81).fill(0)).solve({ limit: 1, random: Math.random })[0].length, 81, 'random full grid for generating');

// 5x5 crowns: regions are rows shifted -> check count is a number and each solution is valid
const reg = [0,0,1,1,1, 0,2,2,1,1, 3,2,2,2,1, 3,3,4,4,1, 3,4,4,4,4];
const cs = EC.crowns(reg).solve({ limit: 10 });
const valid = cs.every(s => s.every((a, i) => s.every((b, j) => i === j || Math.abs(a.r - b.r) > 1 || Math.abs(a.c - b.c) > 1)));
eq(valid && cs.length > 0, true, `crowns solutions never touch (${cs.length} found)`);

// dominoes with given pips, Pips/"Domino Logic" style: 2x2 board, dominoes [1,2] and [3,3], top row must sum to 4
const brd = [[0, 0], [0, 1], [1, 0], [1, 1]];
const sols = EC.dominoTiling(brd, [[1, 2], [3, 3]]).solve().filter(s => {
  const at = {}; for (const d of s) { at[d.a] = d.pa; at[d.b] = d.pb; }
  return at['0,0'] + at['0,1'] === 4;
});
eq(sols.length, 2, 'domino set + sum rule: both vertical placements work (so that clue alone is not unique)');

console.log(fails ? `\n${fails} failed` : '\nall passed');
process.exit(fails ? 1 : 0);
