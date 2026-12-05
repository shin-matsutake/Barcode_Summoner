// CPUの思考。コアは変更せず、画面側で「どの技を選ぶか」だけを差し替える。
//
// level（CPUの考え方）の書き方
//   ・数字 1〜4（古い書き方。tower.json など）：1 ランダム／2 威力重視／3 ダメージ予測／4 3に加えて、HPが減ると回復も考える
//   ・性格の名前（12個。PERSONALITIES）：'脳筋'、'冷静' など。うっかり度（わざとミスをする割合）は、'冷静:30' のように、% で足す
// tower.json の各ステージに "ai": 1〜4 または '脳筋' などを書くと、そのステージのCPUの考え方が変わる（なければ1）。
<<<<<<< HEAD
import { allowedSlots, calcDamage, resolveTurn } from '../core/battle.js?v=20261203-2';
import { beats } from '../core/rules.js?v=20261203-2';
import { Rng } from '../core/rng.js?v=20261203-2';
=======
import { allowedSlots, calcDamage, resolveTurn } from '../core/battle.js?v=20261126-6';
import { beats } from '../core/rules.js?v=20261126-6';
import { Rng } from '../core/rng.js?v=20261126-6';
>>>>>>> 3bb4b792f635112694a339b6e0d287fa35bf6fe6

export const AI_LABELS = ['ランダム', '威力重視', 'ダメージ予測', '慎重'];   // 古い数字（1〜4）の呼び名
// 性格（12個）。text は、画面に出すひとこと説明
export const PERSONALITIES = [
  { id: '気まぐれ', text: '技を、適当に選ぶ' },
  { id: '脳筋', text: 'いちばんダメージの大きい技を出す' },
  { id: '堅実', text: '相手の属性とダメージを見て、無難に選ぶ' },
  { id: '慎重', text: '反動のある技を、できるだけ避ける' },
  { id: '冷静', text: '相手の技を読んで、打ち消しを狙う' },
  { id: '臆病', text: 'いちばん損が少ない技を出す' },
  { id: '繊細', text: '相手の癖を覚えて、備える' },
  { id: 'したたか', text: '有利な属性の技を、優先して出す' },
  { id: 'マイペース', text: 'ダメージ半減の技を、よく使う' },
  { id: '勝負師', text: 'HPが減ると、一発逆転の技を選ぶ' },
  { id: '狡猾', text: '前半はおとなしく、後半に本気を出す' },
  { id: '策士', text: '2ターン先を読んで、技を組み合わせる' },
];
export const SLIP_STEPS = [0, 30, 60];   // うっかり度（%）
export const DEFAULT_AI = '堅実';
const NAMES = new Set(PERSONALITIES.map(p => p.id));
export const isPersonality = v => typeof v === 'string' && NAMES.has(v.split(':')[0]);

// '冷静:30' → { name:'冷静', slip:30 }。性格でなければ null
export function parseAi(v) {
  if (typeof v !== 'string') return null;
  const [name, s = '0'] = v.split(':');
  return NAMES.has(name) ? { name, slip: Math.max(0, Math.min(100, Math.round(+s) || 0)) } : null;
}
export const makeAi = (name, slip = 0) => (slip > 0 ? `${name}:${slip}` : name);
export function aiLabel(v) {
  const p = parseAi(v);
  if (p) return p.slip ? `${p.name}（うっかり${p.slip}%）` : p.name;
  return AI_LABELS[(+v || 1) - 1] || AI_LABELS[0];
}

const hasOp = (s, name) => !!(s.effects && s.effects.some(o => o.op === name));

// ---- 古い書き方（数字）。動きは、変えていない ----
function legacySlot(f, foe, turn, rng, level) {
  const ok = allowedSlots(f, turn);
  if (!ok.length) return null;
  const slots = f.profile.slots;
  if (level <= 1) return rng.pick(ok);
  if (level === 2) {
    const w = ok.map(i => slots[i].power), tot = w.reduce((a, b) => a + b, 0);
    let r = rng.next() * tot;
    for (let k = 0; k < ok.length; k++) { r -= w[k]; if (r <= 0) return ok[k]; }
    return ok[ok.length - 1];
  }
  if (level >= 4 && f.hp < f.maxHp * 0.4) {
    const heals = ok.filter(i => hasOp(slots[i], 'heal'));
    if (heals.length && rng.chance(0.7)) return rng.pick(heals);
  }
  if (rng.chance(0.2)) return rng.pick(ok); // たまに読みを外す
  return ok.map(i => [i, dmgOf(f, foe, turn, i)]).sort((a, b) => b[1] - a[1])[0][0];
}

// ---- 性格の部品 ----
function dmgOf(f, foe, turn, i) {
  const sk = f.profile.slots[i];
  try { return calcDamage(f, { el: sk.el, type: sk.type, power: sk.power }, foe, turn, { ignoreRes: hasOp(sk, 'ignoreRes') }); }
  catch (e) { return sk.power; }
}
const argmax = (list, score) => { let bi = list[0], bv = -Infinity; for (const i of list) { const v = score(i); if (v > bv) { bv = v; bi = i; } } return bi; };
const maxDamage = (f, foe, turn, list) => argmax(list, i => dmgOf(f, foe, turn, i));
const steady = (f, foe, turn, rng, list) => (rng.chance(0.2) ? rng.pick(list) : maxDamage(f, foe, turn, list));   // 堅実：ダメージ予測（たまに外す）

// 1ターンぶん進めてみた結果（自分から見た損得。-1〜+2くらい）。自分＝a側として、コピーの上で試す
function trial(f, foe, turn, mine, theirs) {
  try {
    const st = structuredClone({ turn, a: f, b: foe, over: false, result: null, log: [] });
    const hp0 = { me: st.a.hp, op: st.b.hp };
    resolveTurn(st, mine, theirs, new Rng(777));
    const dOp = (hp0.op - st.b.hp) / st.b.maxHp, dMe = (hp0.me - st.a.hp) / st.a.maxHp;
    let v = dOp - dMe;
    if (st.b.hp <= 0 && st.a.hp > 0) v += 1;
    if (st.a.hp <= 0 && st.b.hp > 0) v -= 1;
    return { v, st };
  } catch (e) { return null; }
}
const matrix = (f, foe, turn, mine, theirs) => {
  const M = mine.map(i => theirs.map(j => { const t = trial(f, foe, turn, i, j); return t ? t.v : null; }));
  return M.some(r => r.some(x => x === null)) ? null : M;
};
// 相手の出す技の見込み：いちばんダメージの大きい技を6割、残りで4割
function guessWeights(foe, f, turn, theirs) {
  const dm = theirs.map(j => dmgOf(foe, f, turn, j)), bi = dm.indexOf(Math.max(...dm));
  return theirs.map((_, k) => (k === bi ? 0.6 : 0.4 / Math.max(1, theirs.length - 1)));
}
const expect = (row, w) => row.reduce((a, v, k) => a + v * w[k], 0);

const memo = new WeakMap();   // 繊細：相手が、これまで使った技の属性（バトルごと）
const memOf = f => { let m = memo.get(f); if (!m) { m = { cnt: {} }; memo.set(f, m); } return m; };

// 2ターン先まで見て、いちばん得な技（策士）
function planAhead(f, foe, turn, ok, theirs) {
  const w = guessWeights(foe, f, turn, theirs);
  return argmax(ok, i => theirs.reduce((sum, j, k) => {
    const t = trial(f, foe, turn, i, j); if (!t) return sum;
    let v = t.v;
    if (!t.st.over) {
      const m2 = allowedSlots(t.st.a, t.st.turn), t2 = allowedSlots(t.st.b, t.st.turn);
      if (m2.length && t2.length) {
        const w2 = guessWeights(t.st.b, t.st.a, t.st.turn, t2);
        let best = -Infinity;
        for (const i2 of m2) { let e = 0; t2.forEach((j2, k2) => { const u = trial(t.st.a, t.st.b, t.st.turn, i2, j2); e += (u ? u.v : 0) * w2[k2]; }); best = Math.max(best, e); }
        v += 0.8 * best;
      }
    }
    return sum + v * w[k];
  }, 0));
}

const BODY = {
  気まぐれ: (f, foe, turn, rng, ok) => rng.pick(ok),
  脳筋: (f, foe, turn, rng, ok) => maxDamage(f, foe, turn, ok),
  堅実: (f, foe, turn, rng, ok) => steady(f, foe, turn, rng, ok),
  慎重: (f, foe, turn, rng, ok) => {
    const safe = ok.filter(i => !hasOp(f.profile.slots[i], 'recoil'));
    return steady(f, foe, turn, rng, safe.length ? safe : ok);
  },
  冷静: (f, foe, turn, rng, ok) => {
    const theirs = allowedSlots(foe, turn); if (!theirs.length) return maxDamage(f, foe, turn, ok);
    const M = matrix(f, foe, turn, ok, theirs); if (!M) return steady(f, foe, turn, rng, ok);
    const w = guessWeights(foe, f, turn, theirs);
    return ok[argmax(M.map((_, k) => k), k => expect(M[k], w))];
  },
  臆病: (f, foe, turn, rng, ok) => {
    const theirs = allowedSlots(foe, turn); if (!theirs.length) return maxDamage(f, foe, turn, ok);
    const M = matrix(f, foe, turn, ok, theirs); if (!M) return steady(f, foe, turn, rng, ok);
    return ok[argmax(M.map((_, k) => k), k => Math.min(...M[k]))];
  },
  繊細: (f, foe, turn, rng, ok) => {
    const m = memOf(f);
    if (foe.prevSlot != null && foe.profile.slots[foe.prevSlot]) { const el = foe.profile.slots[foe.prevSlot].el; m.cnt[el] = (m.cnt[el] || 0) + 1; }
    const theirs = allowedSlots(foe, turn); if (!theirs.length) return maxDamage(f, foe, turn, ok);
    const M = matrix(f, foe, turn, ok, theirs); if (!M) return steady(f, foe, turn, rng, ok);
    const raw = theirs.map(j => 1 + (m.cnt[foe.profile.slots[j].el] || 0)), tot = raw.reduce((a, b) => a + b, 0), w = raw.map(x => x / tot);
    return ok[argmax(M.map((_, k) => k), k => expect(M[k], w))];
  },
  したたか: (f, foe, turn, rng, ok) => {
    const slots = f.profile.slots;
    const rank = i => (beats(slots[i].el, foe.el) && !beats(foe.el, slots[i].el) ? 2 : beats(foe.el, slots[i].el) && !beats(slots[i].el, foe.el) ? 0 : 1);
    const top = Math.max(...ok.map(rank));
    return maxDamage(f, foe, turn, ok.filter(i => rank(i) === top));
  },
  マイペース: (f, foe, turn, rng, ok) => {
    const half = ok.filter(i => hasOp(f.profile.slots[i], 'halfNow') || hasOp(f.profile.slots[i], 'nextHalf'));
    return half.length && rng.chance(0.7) ? maxDamage(f, foe, turn, half) : steady(f, foe, turn, rng, ok);
  },
  勝負師: (f, foe, turn, rng, ok) => {
    if (f.hp > f.maxHp * 0.4) return steady(f, foe, turn, rng, ok);
    const kill = ok.filter(i => dmgOf(f, foe, turn, i) >= foe.hp);   // とどめを刺せる技があれば、それ
    return maxDamage(f, foe, turn, kill.length ? kill : ok);
  },
  狡猾: (f, foe, turn, rng, ok) => (turn <= 3 ? steady(f, foe, turn, rng, ok) : maxDamage(f, foe, turn, ok)),
  策士: (f, foe, turn, rng, ok) => {
    const theirs = allowedSlots(foe, turn); if (!theirs.length) return maxDamage(f, foe, turn, ok);
    try { return planAhead(f, foe, turn, ok, theirs); } catch (e) { return steady(f, foe, turn, rng, ok); }
  },
};

export function chooseSlot(f, foe, turn, rng, level = 1) {
  const p = parseAi(level);
  if (!p) return legacySlot(f, foe, turn, rng, +level || 1);
  const ok = allowedSlots(f, turn);
  if (!ok.length) return null;
  if (p.slip > 0 && rng.chance(p.slip / 100)) return rng.pick(ok);   // うっかり：選べる技から、適当に選ぶ
  return BODY[p.name](f, foe, turn, rng, ok);
}
