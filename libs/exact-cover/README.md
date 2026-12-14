# ExactCover: puzzle solver and uniqueness checker

Knuth's Algorithm X with dancing links, in one dependency-free file that runs in the browser
(`<script src="../libs/exact-cover/exact-cover.js">` → `window.ExactCover`) and in Node (`require`).

Use it to make sure every generated puzzle **has a solution and exactly one** before it ships (Domino
Logic once went out unsolvable), to solve puzzles for hints, and to generate filled grids.

```js
const p = ExactCover.problem();
// one add() per possible placement: the data you want back, the constraints it fills exactly once,
// and (optional) constraints it fills at most once
p.add({ r, c, d }, [`cell${r},${c}`, `row${r}#${d}`, `col${c}#${d}`, `box${b}#${d}`], []);
p.unique();                          // exactly one solution?
p.count(2);                          // 0 = impossible, 1 = unique, 2 = more than one
p.solve({ limit: 1 });               // [[data, data, ...]]
p.solve({ limit: 1, random: rand }); // a random solution (generate a full grid, then remove clues while unique())
p.solve({ accept: (pickedData, data) => ... });   // prune with rules that aren't exact cover (slower)
```

Ready-made: `ExactCover.sudoku(grid81, 3)` (+ `sudokuGrid(solution, 9)`), `queens(N)`,
`crowns(regions)` (one per row, column and region, none touching), `dominoTiling(cells, dominoSet?, check?)`
(Pips / Domino Logic style; filter the solutions for sum or comparison clues).

Rules like sums are easiest as a filter on `solve()` results (fine while there are few tilings) or with
`accept`. `maxSteps` caps the search time; `count` returns early at its limit, so uniqueness checks are fast.

`node libs/exact-cover/test.mjs` checks it against known answers (8 queens = 92, a famous hard sudoku, 6×6 domino tilings = 6728 ...).
