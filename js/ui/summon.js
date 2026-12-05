// 召喚（番号の入力）・召喚の演出・モンスターの詳細（確認／ニックネーム）
<<<<<<< HEAD
import { h } from './dom.js?v=20261203-2';
import { dialog, confirmDialog, toast } from './dialog.js?v=20261203-2';
import { STOCK_MAX, stockFull } from './stockCap.js?v=20261203-2';
import { portrait, elemIcon, EL } from './portrait.js?v=20261203-2';
import { isValidCheckDigit } from '../core/jan.js?v=20261203-2';
import { analyzeAny, isUniqueAllyCode } from '../unique.js?v=20261203-2';
import { confirmEarlySummon } from './uniqueWarn.js?v=20261203-2';
import { createFighter } from '../core/battle.js?v=20261203-2';
import { inRoster } from './roster.js?v=20261203-2';
import { findJan } from './summonFx.js?v=20261203-2';
import { chipsOfJan } from './quality.js?v=20261203-2';
import { cameraPanel } from './scanner.js?v=20261203-2';
import { skillList } from './monsterInfo.js?v=20261203-2';
=======
import { h } from './dom.js?v=20261126-6';
import { dialog, confirmDialog, toast } from './dialog.js?v=20261126-6';
import { portrait, elemIcon, EL } from './portrait.js?v=20261126-6';
import { isValidCheckDigit } from '../core/jan.js?v=20261126-6';
import { analyzeAny, isUniqueAllyCode } from '../unique.js?v=20261126-6';
import { confirmEarlySummon } from './uniqueWarn.js?v=20261126-6';
import { createFighter } from '../core/battle.js?v=20261126-6';
import { inRoster } from './roster.js?v=20261126-6';
import { findJan } from './summonFx.js?v=20261126-6';
import { chipsOfJan } from './quality.js?v=20261126-6';
import { cameraPanel } from './scanner.js?v=20261126-6';
import { skillList } from './monsterInfo.js?v=20261126-6';
>>>>>>> 3bb4b792f635112694a339b6e0d287fa35bf6fe6

const KIND = ['技A', '技B', '固有'];
const TYPE = { phys: '物理', mag: '魔法' };
const pct = v => Math.round(v * 100) + '%';
const today = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
const inStock = (ctx, jan) => ctx.store.get().stock.find(s => s.jan === jan);

export function randomJan() { // テスト用：チェックデジットが正しい13桁をランダムに作る
  let s = ''; for (let i = 0; i < 12; i++) s += Math.floor(Math.random() * 10);
  const sum = [...s].reduce((a, v, i) => a + v * (i % 2 ? 3 : 1), 0);
  return s + ((10 - (sum % 10)) % 10);
}

// ---- 召喚する（最初はカメラ。「番号を入力する」で手入力） ----
// params.story：物語（二幕）の途中で開いたとき { act, i（召喚の行）, failAt（失敗の台詞の印の行）, okAt（成功の印の行） }
//   失敗：カメラで読み取りを始めて20秒たっても読み取れない／正しくない番号（13桁目の確認用の数字が合わない）を入れた → 物語に戻って、失敗の台詞のあと、もう一度ここへ
//   成功：召喚の演出→詳細で、「仲間に加える」か「魔界に戻す」を選んだあと、物語に戻る（成功の印の次から）
export const STORY_SCAN_MS = 20000;
export function summon(root, ctx, params = {}) {
  const story = params.story || null;
  let mode = params.prefill ? 'number' : 'camera', cam = null, scanTimer = 0;   // prefill：図鑑の「もう一度召喚する」から。番号を入れた状態で開く
  const wrap = h('div', 'page');
  root.append(wrap);
  const stopCam = () => { clearTimeout(scanTimer); if (cam) { cam.stop(); cam = null; } };
  // 物語の途中で、失敗の条件になったとき：物語に戻る（失敗の台詞がなければ、false＝いつもの案内を出す）
  const storyFail = () => { if (!story || story.failAt == null) return false; stopCam(); ctx.go('story', { act: story.act, resume: story.failAt + 1, retryRow: story.i }); return true; };

  // 13桁が決まったあと：召喚済みなら詳細へ、はじめてなら演出へ
  const open = async jan => {
    if (inStock(ctx, jan)) { toast('この番号はすでに召喚済みです'); ctx.go('detail', { jan, story }); return; }
    if (!(await confirmEarlySummon(ctx, jan))) return;   // 固有モンスターで、まだ早いとき：確認
    ctx.go('summonFx', { jan, story });
  };

  function numberBox() {
    const box = h('div', 'panel summon-box');
    box.append(h('p', 'big', 'バーコードの13桁の数字を入力'), h('p', 'sub', '商品のバーコードの下に印刷されている数字です。'));
    const input = h('input', 'jan-input');
    input.type = 'text'; input.inputMode = 'numeric'; input.maxLength = 13; input.placeholder = '4901234567894';
    input.autocomplete = 'off'; input.setAttribute('aria-label', 'バーコードの13桁');
    const count = h('div', 'jan-count', '0/13');
    const go = h('button', 'btn primary big-btn', '召喚する'); go.disabled = true;
    input.oninput = () => {
      input.value = input.value.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/\D/g, '').slice(0, 13);
      count.textContent = `${input.value.length}/13`; go.disabled = input.value.length !== 13;
    };
    const submit = async () => {
      const jan = input.value;
      if (jan.length !== 13) return;
      if (!isValidCheckDigit(jan) && !isUniqueAllyCode(jan, ctx.data)) { if (storyFail()) return; await dialog({ title: '番号を確認してください', text: '13桁目の確認用の数字が合いません。打ち間違いがないか、もう一度見直してください。' }); return; }
      open(jan);
    };
    go.onclick = submit;
    input.onkeydown = e => { if (e.key === 'Enter') submit(); };
    const camBtn = h('button', 'btn', 'カメラで読み取る'); camBtn.onclick = () => { mode = 'camera'; draw(); };
    const test = h('button', 'btn small', 'テスト用：ランダムな番号を入れる');
    test.onclick = () => { input.value = randomJan(); input.oninput(); };
    box.append(input, count, go, camBtn, test);
    if (params.prefill) { input.value = params.prefill; input.oninput(); }
    setTimeout(() => input.focus(), 50);
    return box;
  }

  // テスト用：演出を段階ごとに試す（保存しない）
  function demoBox() {
    const demo = h('div', 'panel opt demo-box');
    demo.append(h('p', 'sub', 'テスト用：召喚の演出を試す（保存されません）'));
    let rank = 'normal', tier = 1;
    const seg = (label, items, get, set) => {
      const row = h('div', 'seg'); row.append(h('span', 'seg-l', label));
      items.forEach(([v, l]) => { const b = h('button', 'seg-b' + (get() === v ? ' on' : ''), l); b.onclick = () => { set(v); row.querySelectorAll('.seg-b').forEach(x => x.classList.toggle('on', x === b)); }; row.append(b); });
      return row;
    };
    const play = h('button', 'btn small', 'この演出を見る');
    play.onclick = () => {
      const jan = findJan(ctx.data, { rank, tier });
      if (jan) ctx.go('summonFx', { jan, demo: true }); else toast('見つかりませんでした。もう一度押してください');
    };
    demo.append(
      seg('格', [['normal', '1重'], ['2', '2重'], ['3', '3重'], ['shatter', '砕ける']], () => rank, v => { rank = v; }),
      seg('運', [[0, '低'], [1, 'ふつう'], [2, '高'], [3, '最高']], () => tier, v => { tier = v; }),
      play);
    return demo;
  }

  function draw() {
    stopCam();
    const bar = h('header', 'bar');
    const back = h('button', 'btn small', '戻る'); back.onclick = () => ctx.go(story ? 'tutorial' : 'top');
    bar.append(back, h('h1', '', '召喚する'));
    wrap.replaceChildren(bar);
    const body = h('div', 'list detail-body');
    if (mode === 'camera') {
      const box = h('div', 'panel summon-box');
      box.append(h('p', 'big', 'バーコードを読み取る'), h('p', 'sub', '商品のバーコード（13桁）を、カメラに映してください。'));
      cam = cameraPanel({ onJan: open, onManual: () => { mode = 'number'; draw(); }, onStart: () => { if (story) { clearTimeout(scanTimer); scanTimer = setTimeout(storyFail, STORY_SCAN_MS); } } });   // 物語の途中：カメラが動き出してから、20秒たっても読み取れなければ、失敗
      box.append(cam.el);
      body.append(box);
    } else {
      body.append(numberBox(), demoBox());
    }
    wrap.append(body);
  }
  draw();
  return stopCam;
}

// ---- モンスターの詳細（召喚直後の確認と、ストックからの表示を兼ねる） ----
export function detail(root, ctx, { jan, isNew = false, story = null }) {
  const leave = fallback => (story ? ctx.go('story', { act: story.act, resume: (story.okAt ?? story.i) + 1 }) : ctx.go(fallback));   // 物語の途中なら、物語へ戻る
  const p = analyzeAny(jan, ctx.data), f = createFighter(p);
  const saved = inStock(ctx, jan);
  const wrap = h('div', 'page detail');
  const bar = h('header', 'bar');
  if (!isNew) {
    const back = h('button', 'btn small', '戻る');
    back.onclick = () => leave('stock');
    bar.append(back);
  }
  bar.append(h('h1', '', isNew ? '召喚した仲間' : 'ストックの仲間'));

  const body = h('div', 'list detail-body');
  const head = h('div', 'panel d-head');
  head.append(portrait(p.monster, { view: 'front', cls: 'd-pic' }));
  const nm = h('div', 'd-name'); nm.append(elemIcon(p.monster.el), h('b', '', p.monster.name));
  head.append(nm, chipsOfJan(jan, ctx.data));   // 運と格（強さの目安）
  if (p.monster.desc) head.append(h('p', 'sub desc', p.monster.desc));
  if (!isNew && inRoster(ctx, jan)) head.append(h('p', 'sub tower-tag', 'タワーの仲間（魔界に戻すのは、タワーの仲間の一覧から）'));
  const nickRow = h('label', 'nick');
  nickRow.append(h('span', '', 'ニックネーム'));
  const nick = h('input'); nick.type = 'text'; nick.maxLength = 10; nick.placeholder = '10文字まで（なくてもOK）';
  nick.value = saved ? saved.nick : '';
  nickRow.append(nick);
  head.append(nickRow);

  const st = h('div', 'panel stats');
  [['HP', f.maxHp], ['攻撃', f.base.atk], ['魔法攻撃', f.base.mat], ['SPD', f.base.spd], ['物理耐性', pct(p.res.phys)], ['魔法耐性', pct(p.res.mag)]]
    .forEach(([l, v]) => { const c = h('div', 'stat'); c.append(h('span', '', l), h('b', '', String(v))); st.append(c); });

  const sk = skillList(p);   // 技の表記は、バトルの技ボタンと同じ（左端の色・属性のアイコン・物理／魔法の札・威力）
  body.append(head, st, sk);

  const foot = h('div', 'detail-foot');
  const save = h('button', 'btn primary big-btn', isNew ? '仲間に加える' : 'ニックネームを保存');
  save.onclick = async () => {
    const n = nick.value.trim().slice(0, 10);
    if (isNew && stockFull(ctx.store.get())) {   // ストックが満員のときは、加えられない（魔界に戻すか、ストックの子を戻して、あきを作る）
      await dialog({ title: 'ストックがいっぱいです', text: `ストックには、${STOCK_MAX}体まで入ります。\n仲間に加えるには、ストックの子を1体、魔界に戻して、あきを作ってください。\nこの子を加えないときは、「魔界に戻す」を選べます。` });
      return;
    }
    ctx.store.update(s => {
      const it = s.stock.find(x => x.jan === jan);
      if (it) it.nick = n; else s.stock.push({ jan, nick: n, date: today() });
    });
    toast(isNew ? '仲間に加えました' : '保存しました');
    leave('stock');
  };
  foot.append(save);
  const del = h('button', 'btn small danger', '魔界に戻す');
  del.onclick = async () => {
    const msg = isNew ? '魔界に戻します。この仲間は保存されません。\n同じ番号で、また召喚できます。' : 'この仲間を魔界に戻します。ストックから消えます。\n同じ番号で、また召喚できます。';
    if (!isNew && inRoster(ctx, jan)) { await dialog({ title: '戻せません', text: 'この仲間は、タワーの仲間です。\n先に、タワーの仲間の一覧で魔界に戻してから、ストックから消してください。' }); return; }
    if (!(await confirmDialog(msg, '魔界に戻す', 'やめる'))) return;
    if (!isNew) ctx.store.update(s => { s.stock = s.stock.filter(x => x.jan !== jan); s.fav = s.fav.filter(x => x !== jan); });
    toast('魔界に戻しました'); story ? leave('stock') : ctx.go(isNew ? 'summon' : 'stock');
  };
  foot.append(del);
  wrap.append(bar, body, foot);
  root.append(wrap);
}
