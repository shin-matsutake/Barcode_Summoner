// CPUの性格（12個）の総当たり。行の性格が、列の性格に勝つ割合。使い方：node --import ./tests/strip_v_register.mjs tests/analysis/ai_personality.mjs [組数=80]
// ゲームの戦闘計算（同じ技の連続は使えないルール込み）を、そのまま使う。同じ組み合わせを、左右を入れ替えて戦わせる
import fs from 'node:fs';
import { analyze } from '../../js/core/jan.js';
import { Rng } from '../../js/core/rng.js';
import { createFighter, newBattle, resolveTurn } from '../../js/core/battle.js';
import { chooseSlot, PERSONALITIES } from '../../js/ui/ai.js';
const D = new URL('../../data/', import.meta.url).pathname;
const data = { monsters: JSON.parse(fs.readFileSync(D + 'monsters.json')).monsters, skills: JSON.parse(fs.readFileSync(D + 'skills.json')).skills };
const N = Number(process.argv[2] || 80), rr = new Rng(4321);
const rj = () => { let s = ''; for (let i = 0; i < 12; i++) s += rr.int(10); const sum = [...s].reduce((a, v, i) => a + v * (i % 2 ? 3 : 1), 0); return s + ((10 - (sum % 10)) % 10); };
const pairs = Array.from({ length: N }, () => [analyze(rj(), data), analyze(rj(), data)]);
const names = PERSONALITIES.map(p => p.id);
let turns = 0, fights = 0;
function play(na, nb, pa, pb, r) {
  const st = newBattle(createFighter(pa), createFighter(pb));
  while (!st.over) resolveTurn(st, chooseSlot(st.a, st.b, st.turn, r, na), chooseSlot(st.b, st.a, st.turn, r, nb), r);
  turns += st.turn; fights++;
  return st.result === 'a' ? 1 : st.result === 'draw' ? 0.5 : 0;
}
function vs(x, y, seed) {
  let w = 0; const r = new Rng(seed);
  for (const [p, q] of pairs) { w += play(x, y, p, q, r); w += 1 - play(y, x, q, p, r); }
  return w / (2 * N);
}
const t0 = Date.now(), W = {};
for (let x = 0; x < names.length; x++) for (let y = x + 1; y < names.length; y++) W[x + '|' + y] = vs(names[x], names[y], 1000 + x * 31 + y);
const wr = (x, y) => (x === y ? null : x < y ? W[x + '|' + y] : 1 - W[y + '|' + x]);
console.log(`総当たり（行の勝率。${N}組×左右入れ替え、${((Date.now() - t0) / 1000).toFixed(0)}秒。1戦の平均ターン数 ${(turns / fights).toFixed(1)}）`);
console.log(''.padEnd(8) + names.map(n => n.slice(0, 4).padStart(6)).join('') + '   平均');
const avg = [];
names.forEach((n, x) => { const row = names.map((_, y) => wr(x, y)); const a = row.filter(v => v != null).reduce((s, v) => s + v, 0) / (names.length - 1); avg.push([n, a]);
  console.log(n.padEnd(6) + row.map(v => (v == null ? '    －' : (Math.round(v * 100) + '%').padStart(6))).join('') + '   ' + Math.round(a * 100) + '%'); });
// うっかり度：同じ性格の「なし」と「30%」「60%」を、ふつうの基準（堅実）と戦わせる
console.log('\nうっかり度（相手は堅実）');
for (const n of ['冷静', '策士']) console.log(n.padEnd(4), [0, 30, 60].map(s => `${s}%：${Math.round(vs(s ? `${n}:${s}` : n, '堅実', 77) * 100)}%`).join('　'));
