// Every Word Weave board: how many ways can its theme words (any path that spells them) tile the 48 cells?
// node check.mjs boards.json   -> prints boards with 0 or 2+ tilings
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ExactCover = require(new URL('../../../libs/exact-cover/exact-cover.js', import.meta.url).pathname);
const boards = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const R = 8, C = 6;
function paths(grid, word, cap = 400) {
  const out = [];
  const dfs = (r, c, k, seen) => {
    if (out.length >= cap || grid[r][c] !== word[k]) return;
    seen.push(r * C + c);
    if (k === word.length - 1) out.push(seen.slice());
    else for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc;
      if ((dr || dc) && rr >= 0 && rr < R && cc >= 0 && cc < C && !seen.includes(rr * C + cc)) dfs(rr, cc, k + 1, seen);
    }
    seen.pop();
  };
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) dfs(r, c, 0, []);
  return out;
}
let bad = 0, alt = 0;
boards.forEach((b, i) => {
  const p = ExactCover.problem();
  let rows = 0;
  for (const w of Object.keys(b.place)) for (const path of paths(b.grid, w)) { p.add({ w, path }, ['w:' + w, ...path.map(x => 'c' + x)]); rows++; }
  const n = p.count(2);
  if (n !== 1) { bad++; console.log(`board ${i} (${b.span}): ${n === 0 ? 'NO tiling' : '2+ tilings'} from ${rows} paths`); }
  if (rows > Object.keys(b.place).length) alt++;
});
console.log(`${boards.length} boards: ${boards.length - bad} tile the board exactly one way; ${alt} have a word that can also be traced another way`);
process.exit(bad ? 1 : 0);
