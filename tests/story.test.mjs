// 物語のオートの待ち時間（js/ui/storyView.js）と、背景の使い分け（js/ui/bg.js）のテスト
import assert from 'node:assert/strict';
import { autoWaitMs, AUTO } from '../js/ui/storyView.js';
import { bgFor } from '../js/ui/bg.js';
import fs from 'node:fs';
import { analyzeAny } from '../js/unique.js';
import { parseAi } from '../js/ui/ai.js';
import { normName, normPortrait, normProfile, playerName, withName, NAME_MAX, DEFAULT_NAME } from '../js/profile.js';

let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok  ' + name); };

t('オートの待ち時間：文字が多いほど長い。速さで変わる', () => {
  for (const sp of ['fast', 'normal', 'slow']) assert(autoWaitMs(40, sp) > autoWaitMs(10, sp), sp);
  assert(autoWaitMs(30, 'fast') < autoWaitMs(30, 'normal'));
  assert(autoWaitMs(30, 'normal') < autoWaitMs(30, 'slow'));
});

t('オートの待ち時間：0文字でも基本の時間はある。未知の速さは「ふつう」', () => {
  assert.equal(autoWaitMs(0, 'normal'), AUTO.normal.base);
  assert.equal(autoWaitMs(20, 'xxx'), autoWaitMs(20, 'normal'));
  assert.equal(autoWaitMs(-5, 'normal'), AUTO.normal.base);
});

t('背景の使い分け：画面と、バトルの種類で決まる', () => {
  assert.equal(bgFor('top'), 'default');
  assert.equal(bgFor('stock'), 'default');
  assert.equal(bgFor('story'), 'tutorial');
  for (const s of ['tower', 'towerRoster', 'towerAdd']) assert.equal(bgFor(s), 'towerMenu', s);
  assert.equal(bgFor('select', { stage: 2 }), 'towerMenu');
  assert.equal(bgFor('select', { mode: 'code' }), 'default');   // 番号で仲間に加えて戦う選出は、タワーではない
  assert.equal(bgFor('match', { kind: 'tower' }), 'towerBattle');
  for (const k of ['auto', 'hotseat', 'code', 'pvp', 'tutorial']) assert.equal(bgFor('match', { kind: k }), 'default', k);
});

// ---- 名前とプロフィール（js/profile.js）----
t('名前：10文字まで・前後の空白と改行は消す・空欄は「ボク」', () => {
  assert.equal(normName('  あいうえおかきくけこさし  '), 'あいうえおかきくけこ');
  assert.equal(normName('リク\n'), 'リク');
  assert.equal(normName('😀😀😀😀😀😀😀😀😀😀😀😀').length, 20, '絵文字も、1文字として数える（10文字＝20個の文字コード）');
  assert.equal(NAME_MAX, 10);
  assert.equal(playerName(null), DEFAULT_NAME); assert.equal(playerName({ profile: { name: '   ' } }), 'ボク'); assert.equal(playerName({ profile: { name: 'リク' } }), 'リク');
});
t('名前：文の中の「{名前}」を、プレイヤーの名前にする（何回でも）。名前がなければ「ボク」', () => {
  assert.equal(withName('{名前}です。{名前}様', { profile: { name: 'リク' } }), 'リクです。リク様');
  assert.equal(withName('{名前}です', {}), 'ボクです');
  assert.equal(withName('ふつうの文', {}), 'ふつうの文');
  assert.equal(withName(null, {}), '');
});
t('プロフィール：立ち絵は1〜4。おかしな値は1。古い保存データ（profileなし）でも、落ちない', () => {
  assert.deepEqual([1, 2, 3, 4].map(normPortrait), [1, 2, 3, 4]);
  for (const x of [0, 5, -1, 'x', null, undefined, NaN]) assert.equal(normPortrait(x), 1);
  assert.equal(normPortrait('3'), 3);
  assert.deepEqual(normProfile(undefined), { name: '', portrait: 1 });
  assert.deepEqual(normProfile({ name: 'あ', portrait: 2 }), { name: 'あ', portrait: 2 });
});

// ---- 二幕・三幕の台本（data/story.json）----
const ST = JSON.parse(fs.readFileSync(new URL('../data/story.json', import.meta.url)));
const data = { monsters: JSON.parse(fs.readFileSync(new URL('../data/monsters.json', import.meta.url))).monsters, skills: JSON.parse(fs.readFileSync(new URL('../data/skills.json', import.meta.url))).skills, uniques: JSON.parse(fs.readFileSync(new URL('../data/uniques.json', import.meta.url))).monsters };
const act = id => ST.acts.find(a => a.id === id);
t('台本：一幕・二幕・三幕があり、幕の番号は、順に並んでいる', () => {
  assert.deepEqual(ST.acts.map(a => a.id), ['act1', 'act2', 'act3']);
  assert.deepEqual(ST.acts.map(a => a.title), ['一幕', '二幕', '三幕']);
});
t('台本：話者「ボク」の名前欄は「{名前}」。「#NAME」は、1つも残っていない。仮の画像（sample）も残っていない', () => {
  assert.equal(ST.cast['ボク'].display, '{名前}');
  for (const a of ST.acts) for (const l of a.lines) {
    assert(!/[#♯＃]NAME/i.test(l.text + l.note), `${l.id}：#NAME が残っている`);
    assert(!/^sample/i.test(l.img || ''), `${l.id}：仮の画像が残っている`);
  }
  assert(act('act3').lines.some(l => l.text.includes('{名前}')), '三幕に、{名前} を使ったセリフがある');
});
t('台本：新しい登場人物（ローレル・メイ・カール）が、一覧にいる。「カーバンクル」は「カール」にそろっている', () => {
  for (const who of ['ローレル', 'メイ', 'カール']) assert(ST.cast[who], who);
  assert(!ST.cast['カーバンクル']);
  for (const a of ST.acts) for (const l of a.lines) assert(l.who !== 'カーバンクル');
});
t('台本：二幕の召喚の流れは、召喚→失敗→成功の順。失敗の台詞は、その間にだけある', () => {
  const L = act('act2').lines, ix = ev => L.findIndex(l => l.event === ev);
  const s = ix('summon'), f = ix('summon_fail'), o = ix('summon_ok');
  assert(s >= 0 && s < f && f < o, `${s} ${f} ${o}`);
  assert.equal(L.filter(l => l.event && l.event.startsWith('summon')).length, 3);
  const failLines = L.slice(f + 1, o); assert(failLines.length >= 1 && failLines.every(l => l.who && l.text), '失敗の台詞');
  assert(o + 1 < L.length && L[o + 1].text, '成功のあとにも、続きがある');
  assert(L.some(l => l.event === 'scene' && l.scene === '召喚の間'), '場面転換（召喚の間）');
});
t('台本：三幕に「名前を入力」のイベントがある。名前を入れる前の「ボク」の行が、その前にある', () => {
  const L = act('act3').lines, k = L.findIndex(l => l.event === 'name');
  assert(k > 0); assert(L.slice(0, k).some(l => l.who === 'ボク'));
  assert(L.slice(k).some(l => l.text.includes('{名前}')));
});
t('台本：イベントの行は、話者もセリフもない。イベントの名前は、決まったものだけ', () => {
  const ok = new Set(['name', 'summon', 'summon_fail', 'summon_ok', 'scene', 'demo_auto', 'demo_3v3', 'demo_ending']);   // 体験版：画面を移動する3つの印
  for (const a of ST.acts) for (const l of a.lines) if (l.event) { assert(ok.has(l.event), `${l.id}：${l.event}`); assert(!l.who && !l.text, `${l.id}`); }
});
t('三幕のバトル：自分＝もふもふカーバンクル（召喚用の設定）、相手＝幼龍カーバンクル（ストーリー用の設定）、性格は堅実。負けたらやり直し／ギブアップ', () => {
  const b = act('act3').battle;
  assert.deepEqual([b.mine, b.foe, b.ai, b.mustWin], [['M101@ally'], ['M100@story'], '堅実', true]);
  assert(parseAi(b.ai), '性格の名前として読める');
  const mine = analyzeAny(b.mine[0], data), foe = analyzeAny(b.foe[0], data);
  assert.equal(mine.monster.name, 'もふもふカーバンクル'); assert.equal(mine.isAlly, true); assert.equal(mine.stats.hp, 4700);
  assert.equal(foe.monster.name, '幼龍カーバンクル'); assert.equal(foe.scene, 'story'); assert.equal(foe.stats.hp, 4200);
  assert.deepEqual(b.labels, { a: '{名前}', b: 'メイ' });
  assert(b.endTitle && b.endText);
});
t('体験版の一幕：幕の最後のバトルはなく、画面を移動する印が、オートバトル→3V3→エンディングの順に並ぶ', () => {
  const a = act('act1'); assert(!a.battle);
  assert.deepEqual(a.lines.filter(l => l.event).map(l => l.event), ['demo_auto', 'demo_3v3', 'demo_ending']);
  assert.equal(a.lines[a.lines.length - 1].event, 'demo_ending');   // 最後の行が、エンディングへの印
});

console.log(`\n${n} tests passed`);
