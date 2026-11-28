// 固有モンスターの技と、コアに足した部品のテスト（data/uniques.json）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Rng } from '../js/core/rng.js';
import { analyze } from '../js/core/jan.js';
import { analyzeAny, isUniqueCode, uniqueByCode, codeHash, isUniqueAllyCode, uniqueEntryByCode } from '../js/unique.js';
import { needsEarlyWarning } from '../js/ui/uniqueWarn.js';
import { fxLevel } from '../js/ui/summonFx.js';
import { recordUnique, emptyDex } from '../js/dex.js';
import { sha256Hex } from '../js/sha256.js';
import { sizeScale, SIZE_SCALE } from '../js/ui/portrait.js';
import { isValidCheckDigit } from '../js/core/jan.js';
import { isUniqueFoe, pickFoeParty } from '../js/towerRules.js';
import { beats } from '../js/core/rules.js';
import { createFighter, newBattle, resolveTurn, simulate, allowedSlots, calcDamage, CONFIG } from '../js/core/battle.js';
const U = JSON.parse(fs.readFileSync('data/uniques.json')).monsters;
const data = { monsters: JSON.parse(fs.readFileSync('data/monsters.json')).monsters, skills: JSON.parse(fs.readFileSync('data/skills.json')).skills, uniques: U };
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok  ' + name); };

const sk = (el, type, power, effects = [], name = el + type + power) => ({ name, el, type, power, effects, text: '' });
const slots3 = (a, b, c) => [{ slot: 0, kind: 'A', ...a }, { slot: 1, kind: 'B', ...b }, { slot: 2, kind: 'U', ...c }];
const prof = (el, st, slots, res = {}) => ({ monster: { name: el, el }, stats: { hp: 5000, atk: 300, mat: 300, spd: 100, ...st }, res: { phys: 0, mag: 0, ...res }, slots: slots3(...slots) });
const uOf = name => U.find(m => m.unique.name === name);
const skillOf = e => (typeof e === 'number' ? data.skills[e] : e);   // 技A・技B：技一覧の番号、または、他の固有モンスターの固有技（定義が入っている）
const uProf = (m, over = {}) => ({ monster: { name: m.name, el: m.el }, stats: { ...m.stats, ...over }, res: { ...m.res },
  slots: slots3(skillOf(m.skills[0]), skillOf(m.skills[1]), m.unique) });
const fight = (pa, pb) => newBattle(createFighter(pa), createFighter(pb));
const turn = (st, a, b) => resolveTurn(st, a, b, new Rng(1));
const hits = (ev, who) => ev.filter(e => e.t === 'hit' && e.who === who);
const filler = sk('earth', 'phys', 10, [], 'ざこ');
// 属性の有利・不利が起きない、相手の属性（管理表で、固有技の属性を変えても、テストが崩れないように）
const neutralEl = el => ['fire', 'wind', 'earth', 'water', 'light', 'dark'].find(e => e !== el && !beats(e, el) && !beats(el, e) && !(['light', 'dark'].includes(e) && ['light', 'dark'].includes(el)));

t('固有モンスター：25体、番号の重複なし。リングカーバンクル（121）は、召喚用だけ', () => {
  assert.equal(U.length, 25);
  assert.equal(new Set(U.map(m => m.id)).size, 25);
  const ring = U.find(m => m.id === 121); assert(ring && ring.noTower && ring.ally && ring.codeHash);
  for (const m of U) { assert(m.skills.length === 2 && m.skills.every(e => (typeof e === 'number' ? data.skills[e] : e.effects && e.name))); assert(m.unique.effects.length > 0); }
});
t('固有技の効果の部品は、すべて、コアが知っているもの', () => {
  const src = fs.readFileSync('js/core/battle.js', 'utf8'), bad = [];
  for (const m of U) for (const o of m.unique.effects) if (!src.includes(`'${o.op}'`)) bad.push(`${m.name}:${o.op}`);
  assert.deepEqual(bad, []);
});
t('固有技の文章：全角スペース区切りや「先行」の誤字が残っていない', () => {
  for (const m of U) { const x = m.unique.text; assert(!/\u3000/.test(x) && !/先行/.test(x) && !/\s$/.test(x), m.name); }
  for (const nm of ['神秘結界', '真・神秘結界']) assert(!/属性に関係なく/.test(uOf(nm).unique.text));
});

t('与えるダメージは、相手のHPで止まる。吸収はその値で計算する', () => {
  const drain = sk('fire', 'phys', 500, [{ op: 'drain', ratio: 1 / 3 }], 'どれいん');
  const st = fight(prof('fire', { atk: 900, spd: 999 }, [drain, filler, filler]), prof('earth', { hp: 100 }, [filler, filler, filler]));
  st.a.hp = 1000;
  const ev = turn(st, 0, 0);
  assert.equal(hits(ev, 'a')[0].dmg, 100);                       // 実際のダメージは、残りHPの100まで
  assert.equal(ev.find(e => e.t === 'heal').n, 33);              // 100の1/3 → 33
  assert.equal(st.over, true);
});
t('追加攻撃に、本体と別の属性をつけられる（属性の有利・不利が、その属性で決まる）', () => {
  const base = { op: 'extra', type: 'phys', power: 100 };
  const run = el => { const e = el ? { ...base, el } : base;
    const st = fight(prof('fire', { spd: 999 }, [sk('fire', 'phys', 10, [e]), filler, filler]), prof('fire', { hp: 9000 }, [filler, filler, filler]));
    return hits(turn(st, 0, 0), 'a'); };
  const plain = run(null), water = run('water');
  assert.equal(water[1].el, 'water'); assert(water[1].dmg > plain[1].dmg);   // 水は火に有利
});
t('固定ダメージは、半減・倍・威力強化の影響を受けない', () => {
  const fx = sk('dark', 'mag', 10, [{ op: 'foeDamage', n: 300 }], 'こてい');
  const st = fight(prof('dark', { spd: 999 }, [fx, filler, filler]), prof('earth', { hp: 9000 }, [filler, filler, filler]));
  st.b.pending = { halfN: 3, takeMult: 0.1 }; st.a.pending = { powBonus: 500 };
  const f = hits(turn(st, 0, 0), 'a').find(e => e.fixed);
  assert.equal(f.dmg, 300);
});
t('次のターン受けるダメージを1/3にする（nextTake）', () => {
  const run = eff => { const st = fight(prof('earth', { atk: 100 }, [sk('earth', 'phys', 10, eff), filler, filler]), prof('earth', { spd: 999, hp: 9999, atk: 500 }, [filler, sk('earth', 'phys', 100), filler]));
    turn(st, 0, 0); return hits(turn(st, 1, 1), 'b')[0].dmg; };   // 2ターン目に、相手がこちらを攻撃
  const none = run([]), third = run([{ op: 'nextTake', mult: 1 / 3 }]);
  assert(Math.abs(third - none / 3) <= 12, `${third} vs ${none / 3}`);
});
t('打ち消されない技：属性で負けていても、打ち消されない', () => {
  const unb = sk('water', 'mag', 50, [{ op: 'unblockable' }], 'ふめつ');
  const mk = ef => { const st = fight(prof('water', { spd: 999 }, [sk('water', 'mag', 50, ef), filler, filler]), prof('earth', {}, [sk('earth', 'phys', 50), filler, filler])); return turn(st, 0, 0); };
  assert(mk([]).some(e => e.t === 'nullified' && e.who === 'a'));        // ふつうは打ち消される（土は水に有利）
  const ev = mk([{ op: 'unblockable' }]);
  assert(!ev.some(e => e.t === 'nullified' && e.who === 'a')); assert(hits(ev, 'a').length >= 1);
});
t('使ったあと2ターン使えない技（神秘結界）', () => {
  const m = uOf('神秘結界');
  const st = fight(uProf(m), prof('earth', { hp: 9999 }, [filler, filler, filler]));
  turn(st, 2, 0);
  assert(!allowedSlots(st.a, 2).includes(2));          // 次のターン：使えない
  turn(st, 0, 1);
  assert(!allowedSlots(st.a, 3).includes(2));          // その次のターン：まだ使えない
  turn(st, 1, 0);
  assert(allowedSlots(st.a, 4).includes(2));           // 2ターンあけたら、使える
});
t('ミミック：相手の技の効果を消し、本来の回復分を取り戻す。効果のない技には、自分のHPの半分', () => {
  const m = uOf('シュレーディンガー・パンドラ');
  const heavy = sk('earth', 'phys', 60, [{ op: 'extra', type: 'phys', power: 60 }, { op: 'drain', ratio: 1 }, { op: 'nextPower', n: 100 }], 'おお');
  const st = fight(uProf(m), prof('earth', { spd: 999, hp: 9999, atk: 400 }, [heavy, filler, filler]));
  st.b.hp = 5000; const ev = turn(st, 2, 0);
  assert(ev.some(e => e.t === 'negated'));
  assert.equal(hits(ev, 'b').length, 1);                                    // 追加攻撃は出ない
  assert(!ev.some(e => e.t === 'heal' && e.who === 'b'));                  // 相手は回復しない
  assert.equal(st.a.hp, st.a.maxHp);                                       // 受けたダメージの分、相手が回復するはずだった量を取り戻す
  assert.equal(st.b.pending.powBonus, undefined);                          // 次のターンの強化もつかない
  const st2 = fight(uProf(m), prof('earth', { hp: 9999 }, [filler, filler, filler]));   // 効果のない技
  const f = hits(turn(st2, 2, 0), 'a').find(e => e.fixed);
  assert.equal(f.dmg, Math.round(st2.a.maxHp / 2));
});
t('リッチキング：先攻の相手に倒されたら、倒されずに復活して攻撃する', () => {
  const m = uOf('黄泉帰還'), big = sk('earth', 'phys', 3000, [], 'おおぶり');
  const st = fight(uProf(m), prof('earth', { spd: 999, hp: 5000, atk: 999 }, [big, filler, filler]));
  const ev = turn(st, 2, 0);
  assert(ev.some(e => e.t === 'revive')); assert(hits(ev, 'a').length >= 1);     // 復活して、そのまま攻撃
  assert(!st.over); assert.equal(st.a.hp, Math.round(st.a.maxHp / 2));
  assert(st.b.hp <= 2500);                                                       // 相手のHPは、半分以下
  const st2 = fight(uProf(m), prof('earth', { spd: 999, hp: 100, atk: 999 }, [big, filler, filler]));   // 倒せるHPの相手
  const ev2 = turn(st2, 2, 0);
  assert(ev2.some(e => e.t === 'revive')); assert(st2.over && st2.result === 'a');
  assert.equal(st2.a.hp, Math.min(st2.a.maxHp, Math.round(st2.a.maxHp / 2) + 1000));   // 倒したので、さらに1000回復
});
t('大五郎：相手のHP分のダメージを受け、9/10を固定ダメージで与え、その1/3を回復する', () => {
  const m = uOf('おやすみハグ');
  const st = fight(uProf(m), prof('earth', { hp: 3000, spd: 999 }, [filler, filler, filler]));
  const ev = turn(st, 2, 0);
  const self = ev.find(e => e.t === 'selfDamage'), fx = hits(ev, 'a').find(e => e.fixed), hl = ev.find(e => e.t === 'heal');
  assert(self.n > 2500 && self.n <= 3000);                       // 相手のいまのHP分
  assert.equal(fx.dmg, Math.round(self.n * 0.9)); assert.equal(hl.n, Math.round(fx.dmg / 3));
  assert(st.a.pending.last);                                     // 次のターンは後攻
  const st2 = fight(uProf(m, { hp: 1000, spd: 999 }), prof('earth', { hp: 9000, spd: 1 }, [filler, filler, filler]));   // 相手のHPが多い
  const ev2 = turn(st2, 2, 0);
  assert.equal(ev2.find(e => e.t === 'selfDamage').n, 1000);                 // 自分のHPが上限
  assert.equal(st2.a.hp, Math.round(Math.round(1000 * 0.9) / 3) - hits(ev2, 'b').reduce((x, e) => x + e.dmg, 0));   // 与えた分の1/3で持ち直す（そのあとの、相手の攻撃は引く）
});
t('真・神秘結界は反動をコピーしない／神秘結界はコピーする', () => {
  const rec = sk('fire', 'phys', 100, [{ op: 'recoil', ratio: 0.5 }], 'はんどう');
  const run = nm => { const st = fight(uProf(uOf(nm)), prof('fire', { hp: 9999 }, [rec, filler, filler])); return turn(st, 2, 0); };
  const copyHits = ev => ev.filter(e => e.t === 'hit' && e.copy).length;
  const a = run('神秘結界'), b = run('真・神秘結界');
  assert(copyHits(a) >= 1 && copyHits(b) >= 1);
  assert(a.some(e => e.t === 'selfDamage' && e.who === 'a' && e.cause === 'recoil'));
  assert(!b.some(e => e.t === 'selfDamage' && e.who === 'a'));
});
t('クイーンスライム：後攻なら、受けた攻撃の威力分、威力が増える', () => {
  const m = uOf('ぷるぷるボディ'), foeSk = sk(neutralEl(uOf('ぷるぷるボディ').unique.el), 'phys', 80, [], 'ぶつ');
  const st = fight(uProf(m, { spd: 1 }), prof('earth', { spd: 999, hp: 9999 }, [foeSk, filler, filler]));
  const a = st.a, b = st.b, ev = turn(st, 2, 0);
  const h = hits(ev, 'a')[0], exp = calcDamage(a, { el: m.unique.el, type: m.unique.type, power: m.unique.power + 80 }, b, 1);
  assert.equal(h.dmg, Math.min(exp, 9999));
});
t('もふもふ：後攻で、受けた攻撃をコピーし、与えた合計の1/3を回復する', () => {
  const m = uOf('もふもふ大結界'), foeSk = sk('earth', 'phys', 80, [], 'ぶつ');
  const st = fight(uProf(m), prof('earth', { spd: 999, hp: 9999 }, [foeSk, filler, filler]));
  const ev = turn(st, 2, 0), mine = hits(ev, 'a');
  assert(mine.some(e => e.copy)); const sum = mine.reduce((s, e) => s + e.dmg, 0);
  assert.equal(ev.find(e => e.t === 'heal' && e.who === 'a').n, Math.round(sum / 3));
  assert(st.a.pending.halfN === 1);
});
t('マーメイド：先攻で相手のHPが多いときだけ、3回目の追加攻撃が出る（複数条件）', () => {
  const m = uOf('グラン・オペラ・ファンタジア');
  const run = hp => { const st = fight(uProf(m, { spd: 999 }), prof('earth', { hp, spd: 1 }, [filler, filler, filler])); st.a.hp = 2000; return hits(turn(st, 2, 0), 'a').filter(e => !e.fixed).length; };
  assert.equal(run(9000), 3); assert.equal(run(500), 2);
});
t('大洋の白き災厄：反動は本体だけ。追加攻撃で与えた分の半分を、条件つきで回復', () => {
  const m = uOf('大洋の白き災厄');
  const st = fight(uProf(m, { spd: 999 }), prof('fire', { hp: 9000, spd: 1 }, [filler, filler, filler]));
  st.a.hp = 1500;   // 回復の余地をつくる（満タンだと、回復は、失った分までしか増えない）
  const ev = turn(st, 2, 0), hs = hits(ev, 'a');
  assert.equal(ev.find(e => e.t === 'selfDamage' && e.who === 'a').n, Math.round(hs[0].dmg / 2));
  assert.equal(ev.find(e => e.t === 'heal' && e.who === 'a').n, Math.round(hs[1].dmg / 2));
});
t('九連狐火：条件が成り立つとき、回復900と固定900ダメージが、そろって出る', () => {
  const m = uOf('九連狐火');
  const st = fight(uProf(m, { spd: 999, hp: 1000 }), prof('earth', { hp: 9000, spd: 1 }, [filler, filler, filler]));
  st.a.hp = 400; const ev = turn(st, 2, 0);
  assert.equal(hits(ev, 'a').find(e => e.fixed).dmg, 900); assert(ev.some(e => e.t === 'heal' && e.n > 0));
});
t('獣覇権666：相手に666、自分にも666', () => {
  const m = uOf('獣覇権666');
  const st = fight(uProf(m, { spd: 999 }), prof('earth', { hp: 9000, spd: 1 }, [filler, filler, filler]));
  const ev = turn(st, 2, 0);
  assert.equal(hits(ev, 'a').find(e => e.fixed).dmg, 666); assert.equal(ev.find(e => e.t === 'selfDamage').n, 666);
});

t('すべての固有モンスターが、ランダムな相手と戦って、おかしな数字を出さない', () => {
  const r = new Rng(7), jan = () => Array.from({ length: 13 }, () => r.int(10)).join('');
  for (const m of U) for (let i = 0; i < 40; i++) {
    const foe = analyze(jan(), data), mine = uProf(m);
    const [pa, pb] = i % 2 ? [mine, foe] : [foe, mine];
    const st = simulate(pa, pb, r);
    assert(st.over && ['a', 'b', 'draw'].includes(st.result), m.name);
    for (const f of [st.a, st.b]) assert(Number.isFinite(f.hp) && f.hp >= 0 && f.hp <= f.maxHp, `${m.name} hp=${f.hp}`);
    for (const e of st.log) if (e.t === 'hit') assert(Number.isInteger(e.dmg) && e.dmg >= 0, `${m.name} dmg=${e.dmg}`);
    assert(st.turn <= CONFIG.MAX_TURNS + 1, m.name);
  }
});

t('タワー：M101 などの固有指定を、戦える形にして読める。13桁のバーコードも、そのまま読める', () => {
  assert(isUniqueCode('M101') && isUniqueCode('101') && isUniqueCode('101:4901234567894') && !isUniqueCode('4901234567894'));
  const p = analyzeAny('M103', data), m = U.find(x => x.id === 103);   // シルバーフェンリル
  assert.equal(p.monster.name, m.name); assert.deepEqual(p.stats, m.stats); assert.equal(p.slots.length, 3); assert.equal(p.slots[2].name, m.unique.name);
  assert.deepEqual(analyzeAny('4901234567894', data).stats, analyze('4901234567894', data).stats);
  assert.throws(() => analyzeAny('M999', data));
});
t('タワー：固有は、必ず出て、最後の枠に並ぶ（M101の書き方でも）', () => {
  assert(isUniqueFoe('M101') && isUniqueFoe('101:4901234567894') && !isUniqueFoe('4901234567894'));
  const team = ['4901234567894', '4901234567894', 'M103', '4901234567894', 'M113'];
  for (let k = 0; k < 50; k++) { const p = pickFoeParty(team, 3); assert.deepEqual(p.slice(-2).sort(), ['M103', 'M113']); }
});
t('タワー：tower.json の敵は、固有もふくめて、すべて読めて、戦っても、おかしな数字が出ない', () => {
  const T = JSON.parse(fs.readFileSync('data/tower.json')).stages, r = new Rng(3);
  assert(T.length >= 26); let uniq = 0;
  for (const stg of T) for (const team of stg.teams) {
    assert(team.length >= stg.rule.fight, `階層${stg.stage}の人数`);
    const prof = team.map(j => { if (isUniqueCode(j)) uniq++; return analyzeAny(j, data); });
    const foe = analyze(Array.from({ length: 13 }, () => r.int(10)).join(''), data);
    const st = simulate(foe, prof[0], r);
    assert(st.over && Number.isFinite(st.a.hp) && Number.isFinite(st.b.hp));
  }
  assert(uniq > 0);
});

t('同じ個体（シルバーフェンリル・鬼）は、画像の番号が共通。名前と能力は、それぞれ別', () => {
  const img = id => analyzeAny('M' + id, data).monster.imageId;
  assert.deepEqual([103, 915, 917].map(img), [103, 103, 103]); assert.deepEqual([102, 916].map(img), [102, 102]);   // シルバーフェンリル・鬼は、図鑑・画像が共通
  assert.equal(img(104), 104);
  assert.notEqual(analyzeAny('M103', data).stats.hp, analyzeAny('M915', data).stats.hp);
});

t('大きさ：全モンスターに、特大〜極小のどれか（空欄は特大）。倍率は、特大1.0〜極小0.5', () => {
  const ok = new Set(['特大', '大', '中', '小', '極小', undefined]);
  for (const m of [...data.monsters, ...U]) assert(ok.has(m.size), `${m.name} の大きさ ${m.size}`);
  assert.equal(data.monsters.filter(m => m.size).length, 100);                 // 通常モンスターは、全員に入っている
  assert.deepEqual(['特大', '大', '中', '小', '極小'].map(k => SIZE_SCALE[k]), [1, 0.9, 0.75, 0.6, 0.5]);
  assert.equal(sizeScale(undefined), 1); assert.equal(sizeScale({}), 1); assert.equal(sizeScale({ size: '小' }), 0.6);
  assert.equal(analyzeAny('M103', data).monster.size, U.find(x => x.id === 103).size);   // 固有も、大きさが渡る
  for (const id of [915, 917]) assert.equal(U.find(x => x.id === id).size, U.find(x => x.id === 103).size);   // 同じ個体は、大きさも共通
});
t('固有ID：図鑑のID（100〜121）。同じ個体の別の姿は、画像IDが共通で、IDとステータスが別', () => {
  const idmap = JSON.parse(fs.readFileSync('data/unique_id_map.json'));
  assert.equal(Object.keys(idmap).length, 24); assert.equal(new Set(Object.values(idmap)).size, 24);   // 旧ID→新ID（旧にあった24体）。121 は、新しく足した個体
  for (const m of U) assert(m.id >= 100 && m.id <= 121 || [915, 916, 917].includes(m.id), `${m.name} のID ${m.id}`);
  assert.equal(idmap[901], 103); assert.equal(idmap[903], 102); assert.equal(idmap[107], 100); assert.equal(idmap[914], 120);   // 名前を基準にした対応
});
t('召喚用の枠：ally と13桁コードの両方が入った個体だけ、13桁のコードで仲間になる', () => {
  const base = U.find(x => x.id === 104);
  const body = '490123456789'; const sum = [...body].reduce((a, c, i) => a + +c * (i % 2 ? 3 : 1), 0), code = body + ((10 - sum % 10) % 10);
  assert(isValidCheckDigit(code));
  const d2 = { ...data, uniques: U.map(x => x.id === 104 ? { ...base, codeHash: codeHash(code), ally: { skills: base.skills, power: base.unique.power, stats: { hp: 1111, atk: 22, mat: 33, spd: 44 }, res: { phys: 0.1, mag: 0.2 } } } : x) };
  const p = analyzeAny(code, d2);
  assert(p.isUnique && p.isAlly && p.uniqueId === 104); assert.equal(p.stats.hp, 1111); assert.equal(p.res.mag, 0.2); assert.equal(p.slots[2].name, base.unique.name);
  assert.equal(analyzeAny('M104', d2).stats.hp, base.stats.hp);                          // タワーの敵は、タワー参加時のステータスのまま
  assert.equal(uniqueByCode(code, data), null);                                           // コードが空欄の間は、召喚できない
  assert.deepEqual(analyzeAny('4006381333931', d2).stats, analyze('4006381333931', d2).stats);   // ふつうのバーコードは、いままでどおり
  assert.equal(U.filter(x => x.ally).length, 22);                                          // 召喚用のステータスがある＝召喚できる個体
  assert(U.filter(x => x.ally).every(x => x.codeHash));                                    // 召喚できる個体には、コードがある
});
t('13桁コード：データには、ハッシュ値だけ。コードそのものは、入っていない', () => {
  assert.equal(sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');   // SHA-256の、よく知られた値
  assert.equal(codeHash('4901234567894'), 'e783cad323e1d895abc8fa054c068f439ce14befa659a72cc2cfa32a1b743f8b');   // Python側（import_uniques.py）と、同じ値
  const raw = fs.readFileSync('data/uniques.json', 'utf8');
  assert(!/"\d{13}"/.test(raw), 'uniques.json に、13桁のコード（文字列）が入っている');   // 0.333… のような小数は、数えない
  assert(!raw.includes('"code"'));
  assert.equal(U.filter(x => x.codeHash).length, 22);                                     // 図鑑の本体21体に、コードがある（リングカーバンクルは、固有技のデータができてから）
  assert.equal(new Set(U.map(x => x.codeHash).filter(Boolean)).size, 22);                 // 重複なし
  assert(U.filter(x => x.imageId !== x.id).every(x => !x.codeHash));                       // 別の姿（915〜917）には、コードがない
});

t('場面ごとの設定：ストーリー用は、空欄の項目がタワー用と同じ。召喚用は、技・威力・ステータスを、別に指定できる', () => {
  const base = U.find(x => x.id === 104);
  assert.deepEqual(analyzeAny('M104@story', data).stats, analyzeAny('M104', data).stats);            // ストーリー用が空欄なら、タワー用と同じ
  assert(isUniqueCode('M104@story') && !isUniqueCode('M104@x'));
  const d2 = { ...data, uniques: U.map(x => x.id === 104 ? { ...base,
    story: { skills: [0, 1], power: 999, stats: { hp: 10, atk: 20, mat: 30, spd: 40 }, res: { phys: 0.5, mag: 0.5 } },
    ally: { skills: [2, 3], power: 77, stats: { hp: 5, atk: 6, mat: 7, spd: 8 }, res: { phys: 0, mag: 0 } } } : x) };
  const tw = analyzeAny('M104', d2), st = analyzeAny('M104@story', d2);
  assert.equal(tw.stats.hp, base.stats.hp); assert.equal(tw.slots[2].power, base.unique.power);              // タワー用は、そのまま
  assert.equal(st.stats.hp, 10); assert.equal(st.slots[2].power, 999); assert.equal(st.slots[0].name, data.skills[0].name); assert.equal(st.scene, 'story');
  assert.equal(st.monster.unique.power, 999); assert.equal(st.slots[1].name, data.skills[1].name);
  assert.throws(() => analyzeAny('M104@story', { ...data, uniques: U.map(x => x.id === 104 ? { ...base, story: null } : x) }));   // ストーリー用がないとき
});

t('タワー：敵の人数は、いつも、階層のルールの「戦う数」と同じ（固有がいても、増えない）。階層5以降は、相手は3体（仕様）', () => {
  const T = JSON.parse(fs.readFileSync('data/tower.json')).stages, r = new Rng(11);
  for (const stg of T) for (const team of stg.teams) {
    assert(stg.rule.fight <= stg.rule.bring, `階層${stg.stage}：戦う数が持ち込み数より多い`);
    for (let k = 0; k < 200; k++) {
      const party = pickFoeParty(team.slice(0, stg.rule.bring), stg.rule.fight, () => r.next());
      assert.equal(party.length, Math.min(stg.rule.fight, team.length), `階層${stg.stage}の敵が ${party.length} 体`);
      assert.equal(new Set(party).size, party.length);                                          // 同じ個体が、2回出ない
      const u = team.filter(isUniqueFoe); assert(party.filter(isUniqueFoe).length === Math.min(u.length, stg.rule.fight));   // 固有は、必ず出る（戦う数まで）
    }
  }
  assert.deepEqual(T.filter(s => s.stage >= 5 && s.rule.fight !== 3).map(s => s.stage), []);                // 階層5以降は、相手は3体（仕様）
  // 4体・5体にできる仕組みは、ミッションなどのために、残す（データで戦う数を変えれば、そのとおりになる）
  const five = ['a', 'b', 'c', 'd', 'e'];
  for (const n of [1, 2, 3, 4, 5]) assert.equal(pickFoeParty(five, n).length, n);
  assert.equal(pickFoeParty(['a', 'M101', 'M102', 'M103', 'M104'], 3).length, 3);
});

t('他の固有モンスターの固有技を、技A・技Bに使える（リングカーバンクルの技Aは、クラーケンの固有技）', () => {
  const ring = U.find(m => m.id === 121), kraken = U.find(x => x.unique.name === 'テンタクル・テンペスト');
  assert(ring.ally.skills.some(e => e && e.name === 'テンタクル・テンペスト'));
  const d2 = { ...data, uniques: U }; const key = 8033579938685 + '';
  const p = analyzeAny(key, d2);
  assert.equal(p.uniqueId, 121); assert.equal(p.scene, 'ally'); assert.equal(p.stats.hp, 5650);
  assert.equal(p.slots[0].name, 'テンタクル・テンペスト'); assert.deepEqual(p.slots[0].effects, kraken.unique.effects); assert.equal(p.slots[0].power, kraken.unique.power);   // 効果は、持ち主と同じ
  assert.equal(p.slots[2].name, '神域・大秘宝結界'); assert.equal(p.slots[2].power, 20);
  assert.throws(() => analyzeAny('M121', d2));                                              // タワーには、出られない
  // 実際に戦える（固有技を技Aに持つ個体）
  const r = new Rng(5), foe = analyze(Array.from({ length: 13 }, () => r.int(10)).join(''), data);
  const st = simulate(foe, p, r); assert(st.over && Number.isFinite(st.a.hp) && Number.isFinite(st.b.hp));
});

// ---- 召喚の画面を、固有コードにつなぐ ----
{
  const base = U.find(x => x.id === 104), body = '490123456789';
  const sum = [...body].reduce((a, c, i) => a + +c * (i % 2 ? 3 : 1), 0), good = (10 - sum % 10) % 10;
  const code = body + ((good + 1) % 10);   // 固有コードは、13桁目の確認用の数字が合わない番号（本物の商品には、ありえない）
  const mk = extra => ({ ...data, uniques: U.map(x => x.id === 104 ? { ...base, codeHash: codeHash(code), ally: { skills: base.skills, power: base.unique.power, stats: { hp: 1111, atk: 22, mat: 33, spd: 44 }, res: { phys: 0.1, mag: 0.2 } }, ...extra } : x) });
  t('固有コード：確認用の数字が合わなくても、22種のコードだけは通る。ほかの番号は、いままでどおり弾く', () => {
    const d2 = mk({});
    assert(!isValidCheckDigit(code), '試験用のコードは、確認用の数字が合わない');
    assert.equal(isUniqueAllyCode(code, d2), true);
    assert.equal(isUniqueAllyCode(body + good, d2), false, '確認用の数字だけ合う別の番号は、固有コードではない');
    assert.equal(isUniqueAllyCode('4006381333931', d2), false);
    assert.equal(isUniqueAllyCode(code, data), false, 'コードが空欄の間は、通さない');
    assert.equal(uniqueEntryByCode(code, d2).id, 104);
    assert.equal(isUniqueAllyCode('abc', d2), false);
  });
  t('固有コード：ストック・選出・対戦などで読む番号の読み方（analyzeAny）が、固有モンスターを返す', () => {
    const p = analyzeAny(code, mk({}));
    assert(p.isUnique && p.isAlly && p.stats.hp === 1111);
    assert.equal(p.speciesId, base.imageId ?? base.id);
  });
  t('固有コード：演出は、運「最高」・格3重。図鑑には、画像のIDで1つにまとめて登録する', () => {
    const lv = fxLevel(code, mk({}));
    assert.deepEqual([lv.unique, lv.tier, lv.rings, lv.shatter, lv.luck], [true, 3, 3, false, 1]);
    assert(lv.id >= 100);
    const ord = fxLevel('4006381333931', data); assert(!ord.unique && ord.id < 100, 'ふつうの番号は、いままでどおり');
    const d = emptyDex();
    assert.equal(recordUnique(d, lv.id, { jan: code, date: '2026-11-25' }), true);
    assert.equal(recordUnique(d, lv.id, { jan: code, date: '2026-11-26' }), false);
    assert.deepEqual(Object.keys(d.unique), [String(lv.id)]);
  });
  t('召喚前の確認：警告する階に届いていないときだけ。空欄・0・ふつうの番号は、確認なし', () => {
    const d2 = mk({ warnFloor: 25 });
    assert.equal(needsEarlyWarning(code, d2, 0), true);
    assert.equal(needsEarlyWarning(code, d2, 24), true);
    assert.equal(needsEarlyWarning(code, d2, 25), false);
    assert.equal(needsEarlyWarning(code, d2, 30), false);
    assert.equal(needsEarlyWarning(code, mk({}), 0), false, '空欄は確認なし');
    assert.equal(needsEarlyWarning(code, mk({ warnFloor: 0 }), 0), false, '0は確認なし');
    assert.equal(needsEarlyWarning('4006381333931', d2, 0), false, 'ふつうの番号は確認なし');
    assert.equal(needsEarlyWarning(code, d2, undefined), true, 'タワーの記録がなくても、落ちない');
  });
}

console.log(`${n} tests passed`);
