// CPUの性格（js/ui/ai.js）のテスト
import fs from 'node:fs';
import { analyze } from '../js/core/jan.js';
import { Rng } from '../js/core/rng.js';
import { createFighter, newBattle, resolveTurn, allowedSlots } from '../js/core/battle.js';
import { chooseSlot, PERSONALITIES, parseAi, makeAi, aiLabel, isPersonality, SLIP_STEPS } from '../js/ui/ai.js';

let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.error('NG:', m); } };
const D = new URL('../data/', import.meta.url).pathname;
const data = { monsters: JSON.parse(fs.readFileSync(D + 'monsters.json')).monsters, skills: JSON.parse(fs.readFileSync(D + 'skills.json')).skills };
const rr = new Rng(2026);
const rj = () => { let s = ''; for (let i = 0; i < 12; i++) s += rr.int(10); const sum = [...s].reduce((a, v, i) => a + v * (i % 2 ? 3 : 1), 0); return s + ((10 - (sum % 10)) % 10); };
const fighter = () => createFighter(analyze(rj(), data));

// 書き方
assert(PERSONALITIES.length === 12, '性格は12個');
assert(new Set(PERSONALITIES.map(p => p.id)).size === 12, '性格の名前は重ならない');
assert(parseAi('冷静:30').name === '冷静' && parseAi('冷静:30').slip === 30, 'うっかり度の読み取り');
assert(parseAi('冷静').slip === 0, 'うっかり度なし');
assert(parseAi('冷静:999').slip === 100, 'うっかり度は100まで');
assert(parseAi('ふつう') === null && parseAi(3) === null, '性格でなければ null');
assert(makeAi('脳筋', 0) === '脳筋' && makeAi('脳筋', 30) === '脳筋:30', 'makeAi');
assert(aiLabel('脳筋:30') === '脳筋（うっかり30%）' && aiLabel(3) === 'ダメージ予測' && aiLabel('堅実') === '堅実', '呼び名');
assert(isPersonality('策士') && isPersonality('策士:60') && !isPersonality(2), 'isPersonality');
assert(SLIP_STEPS.join() === '0,30,60', 'うっかり度の段階');

// 古い書き方（数字）は、そのまま動く
{ const a = fighter(), b = fighter(); for (const lv of [1, 2, 3, 4]) { const s = chooseSlot(a, b, 1, new Rng(5), lv); assert(allowedSlots(a, 1).includes(s), `数字${lv}`); } }

// どの性格も、「選べる技」だけを選ぶ。技が選べないときは null。最後まで戦える（同じ技の連続は、コアのルールで禁止）
for (const p of PERSONALITIES) for (const slip of [0, 60]) {
  const ai = makeAi(p.id, slip); let bad = 0, nulls = 0, battles = 0;
  for (let n = 0; n < 25; n++) {
    const st = newBattle(fighter(), fighter()), r = new Rng(100 + n); let guard = 0;
    while (!st.over && guard++ < 60) {
      const ok = [allowedSlots(st.a, st.turn), allowedSlots(st.b, st.turn)];
      const sa = chooseSlot(st.a, st.b, st.turn, r, ai), sb = chooseSlot(st.b, st.a, st.turn, r, n % 2 ? '堅実' : 2);
      if (sa === null ? ok[0].length > 0 : !ok[0].includes(sa)) bad++;
      if (sa === null) nulls++;
      resolveTurn(st, sa, sb, r);
    }
    battles += st.over ? 1 : 0;
  }
  assert(bad === 0, `${ai}：選べない技を選んだ（${bad}回）`);
  assert(battles === 25, `${ai}：最後まで戦えた（${battles}/25）`);
}

// 慎重：反動のある技（recoil）を、ほかに選べるときは避ける
{
  let tried = 0, hit = 0;
  for (let n = 0; n < 400 && tried < 40; n++) {
    const a = fighter(), b = fighter(), slots = a.profile.slots, ok = allowedSlots(a, 1);
    const rec = ok.filter(i => (slots[i].effects || []).some(o => o.op === 'recoil'));
    if (!rec.length || rec.length === ok.length) continue;
    tried++; const s = chooseSlot(a, b, 1, new Rng(n), '慎重'); if (rec.includes(s)) hit++;
  }
  assert(tried >= 5, `慎重のテスト用に、反動のある技を持つ個体が見つかった（${tried}）`);
  assert(hit === 0, `慎重は、反動のある技を避ける（${hit}/${tried}）`);
}

// 脳筋：いつも、いちばんダメージの大きい技（同じ状況なら、同じ技）
{ const a = fighter(), b = fighter(); const s1 = chooseSlot(a, b, 1, new Rng(1), '脳筋'), s2 = chooseSlot(a, b, 1, new Rng(2), '脳筋'); assert(s1 === s2, '脳筋は、乱数で変わらない'); }

// 先を読む性格（冷静・臆病・繊細・策士）は、気まぐれより強い（読み取りの失敗で、元の動きに戻っていないことの確認）
function winRate(ai, other, N) {
  let w = 0;
  for (let n = 0; n < N; n++) {
    const pa = analyze(rj(), data), pb = analyze(rj(), data);
    for (const swap of [false, true]) {
      const st = newBattle(createFighter(swap ? pb : pa), createFighter(swap ? pa : pb)), r = new Rng(900 + n);
      while (!st.over) { const sa = chooseSlot(st.a, st.b, st.turn, r, swap ? other : ai), sb = chooseSlot(st.b, st.a, st.turn, r, swap ? ai : other); resolveTurn(st, sa, sb, r); }
      const aiWon = swap ? st.result === 'b' : st.result === 'a'; w += aiWon ? 1 : st.result === 'draw' ? 0.5 : 0;
    }
  }
  return w / (2 * N);
}
for (const p of ['冷静', '臆病', '繊細', '策士']) { const r = winRate(p, "気まぐれ", 100); assert(r > 0.52, `${p} は、気まぐれに勝ち越す（${(r * 100).toFixed(0)}%）`); }

console.log(`ai: ${pass} passed${fail ? `, ${fail} failed` : ''}`);
if (fail) process.exit(1);
