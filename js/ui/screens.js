<<<<<<< Updated upstream
import { h } from './dom.js?v=20261126-2';
import { dialog, confirmDialog, toast } from './dialog.js?v=20261126-2';
import { portrait } from './portrait.js?v=20261126-2';
import { analyzeAny } from '../unique.js?v=20261126-2';
import { TOWER_NAME } from '../towerRules.js?v=20261126-2';
import { match } from './matchView.js?v=20261126-2';
import { select } from './select.js?v=20261126-2';
import { tower, auto } from './modes.js?v=20261126-2';
import { hotSetup, hotPlay } from './hotView.js?v=20261126-2';
import { story } from './storyView.js?v=20261126-2';
import { NAME_MAX, DEFAULT_NAME, PORTRAITS, portraitUrl, normName } from '../profile.js?v=20261126-2';
import { summon, detail } from './summon.js?v=20261126-2';
import { summonFx } from './summonFx.js?v=20261126-2';
import { dexScreen } from './dexView.js?v=20261126-2';
import { chipsOfJan } from './quality.js?v=20261126-2';
import { towerRoster, towerAdd, inRoster } from './roster.js?v=20261126-2';
import { teamCodeMake } from './teamcodeView.js?v=20261126-2';
import { battleMenu, simSetup } from './simView.js?v=20261126-2';
import { pvpLobby, pvpSelect } from './pvpView.js?v=20261126-2';
import { soundGate } from './soundGate.js?v=20261126-2';
import { soundOn, setSound, setLiveVolume, playSe } from '../audio.js?v=20261126-2';
import { BUILD } from '../version.js?v=20261126-2';
=======
import { h } from './dom.js?v=20261126-6';
import { dialog, confirmDialog, toast } from './dialog.js?v=20261126-6';
import { portrait } from './portrait.js?v=20261126-6';
import { analyzeAny } from '../unique.js?v=20261126-6';
import { TOWER_NAME } from '../towerRules.js?v=20261126-6';
import { match } from './matchView.js?v=20261126-6';
import { select } from './select.js?v=20261126-6';
import { tower, auto } from './modes.js?v=20261126-6';
import { hotSetup, hotPlay } from './hotView.js?v=20261126-6';
import { story } from './storyView.js?v=20261126-6';
import { NAME_MAX, DEFAULT_NAME, PORTRAITS, portraitUrl, normName } from '../profile.js?v=20261126-6';
import { summon, detail } from './summon.js?v=20261126-6';
import { summonFx } from './summonFx.js?v=20261126-6';
import { dexScreen } from './dexView.js?v=20261126-6';
import { chipsOfJan } from './quality.js?v=20261126-6';
import { towerRoster, towerAdd, inRoster } from './roster.js?v=20261126-6';
import { teamCodeMake } from './teamcodeView.js?v=20261126-6';
import { battleMenu, simSetup } from './simView.js?v=20261126-6';
import { pvpLobby, pvpSelect } from './pvpView.js?v=20261126-6';
import { soundGate } from './soundGate.js?v=20261126-6';
import { soundOn, setSound, setLiveVolume, playSe } from '../audio.js?v=20261126-6';
import { BUILD } from '../version.js?v=20261126-6';
>>>>>>> Stashed changes

const TITLE = 'バーコード・サモナー';

// ロゴの下のバーコード風の帯。幅の並びは固定（毎回同じ）
function barcodeStrip() {
  const w = [2,1,3,1,1,2,3,1,2,2,1,3,1,2,1,1,3,2,1,2,2,1,1,3,1,2,3,1,1,2,1,3,2,1,2,1,1,3,2,1];
  const strip = h('div', 'bars');
  w.forEach((n, i) => {
    const b = h('i');
    b.style.width = n * 2 + 'px';
    b.style.marginRight = (i % 3 === 0 ? 4 : 2) + 'px';
    strip.append(b);
  });
  strip.append(h('u', 'scan'));
  return strip;
}

function backBar(ctx, title) {
  const bar = h('header', 'bar');
  const b = h('button', 'btn small', '戻る');
  b.onclick = () => ctx.go('top');
  bar.append(b, h('h1', '', title));
  return bar;
}

function top(root, ctx) {
  const wrap = h('div', 'top');
  const logo = h('div', 'logo');
  // ロゴ画像（images/LOGO.png）。ファイルがなければ、文字のタイトルとバーコードの帯を出す
  const img = h('img', 'logo-img');
  img.alt = TITLE; img.width = 793; img.height = 253; img.src = 'images/LOGO.png';
  img.onerror = () => img.replaceWith(h('h1', '', TITLE), barcodeStrip());
  logo.append(img);
  wrap.append(logo);
  const menu = h('nav', 'menu');
  const items = [
    ['召喚する', 'summon', 'バーコードで仲間を呼ぶ'],
    ['対戦する', 'battleMenu', '友だち・CPU・2人対戦'],
    [TOWER_NAME, 'tower', 'CPUの待つ塔を登る'],
    ['オートバトル', 'auto', 'CPUどうしの対戦を観戦'],
    ['ストック', 'stock', '召喚した仲間を見る'],
    ['チュートリアル', 'tutorial', '遊び方を学ぶ'],
    ['オプション', 'options', '音量・演出・データ'],
  ];
  for (const [label, target, sub] of items) {
    const b = h('button', 'btn menu-btn' + (target ? '' : ' soon'));
    b.append(h('span', 'ml', label), h('span', 'ms', target ? sub : '準備中'));
    b.onclick = () => target ? ctx.go(target) : toast(`「${label}」はこれから追加します`);
    menu.append(b);
  }
  wrap.append(menu);
  wrap.append(h('p', 'ver', `ver ${BUILD} ／ データ v${ctx.data.version}`));
  root.append(wrap);
}

function stock(root, ctx) {
  const wrap = h('div', 'page');
  wrap.append(backBar(ctx, 'ストック'));
  const list = h('div', 'list');
  const items = ctx.store.get().stock;
  const tools = h('div', 'stock-tools');   // 図鑑は、ストックが空でも見られる
  const dx = h('button', 'btn small', '図鑑を見る'); dx.onclick = () => ctx.go('dex'); tools.append(dx);
  if (items.length) {
    const mk = h('button', 'btn small', 'チームコードを作る');
    mk.onclick = () => ctx.go('teamCodeMake'); tools.append(mk);
  }
  list.append(tools);
  if (!items.length) {
    const e = h('div', 'panel empty');
    e.append(h('p', 'big', 'まだ誰も召喚していません'), h('p', 'sub', 'トップの「召喚する」から番号を入れると、ここに仲間が並びます。'));
    list.append(e);
  }
  for (const it of items) {
    let p; try { p = analyzeAny(it.jan, ctx.data); } catch (e) { continue; }
    const row = h('button', 'panel row row-btn');
    row.onclick = () => ctx.go('detail', { jan: it.jan });
    row.append(portrait(p.monster, { view: 'icon', cls: 'sm' }));
    const info = h('div', 'info');
    info.append(h('div', 'name', it.nick ? `${it.nick}（${p.monster.name}）` : p.monster.name), h('div', 'sub', `HP ${p.stats.hp}　召喚日 ${it.date || '-'}`));
    info.append(chipsOfJan(it.jan, ctx.data));   // 運と格
    if (inRoster(ctx, it.jan)) info.append(h('span', 'tower-tag', 'タワーの仲間'));
    row.append(info);
    list.append(row);
  }
  wrap.append(list);
  root.append(wrap);
}

// プロフィール（名前・立ち絵）。決定ボタンは使わず、変えたらすぐ保存する。立ち絵の絵（images/story/C700_1〜4.png）がなければ、仮の影の絵
function profilePanel(ctx) {
  const box = h('div', 'panel opt'), prof = ctx.store.get().profile;
  box.append(h('div', 'opt-head', ''));
  box.firstChild.append(h('span', '', 'プロフィール'));
  const input = h('input', 'name-input'); input.type = 'text'; input.value = prof.name; input.placeholder = DEFAULT_NAME; input.maxLength = 40;
  input.autocomplete = 'off'; input.setAttribute('aria-label', '名前');
  input.oninput = () => { const v = [...input.value].slice(0, NAME_MAX).join(''); if (v !== input.value) input.value = v; };
  input.onchange = () => { const n = normName(input.value); input.value = n; if (n !== ctx.store.get().profile.name) { ctx.store.update(s => { s.profile.name = n; }); toast('名前を変えました'); } };
  input.onkeydown = e => { if (e.key === 'Enter') input.blur(); };
  const pics = h('div', 'prof-pics');
  const paint = () => pics.querySelectorAll('.prof-pic').forEach((b, k) => { const on = ctx.store.get().profile.portrait === k + 1; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  for (let n = 1; n <= PORTRAITS; n++) {
    const b = h('button', 'prof-pic'); b.type = 'button'; b.setAttribute('aria-label', `立ち絵 ${n}`);
    const ph = h('div', 'ph'); ph.append(h('i'), h('b')); b.append(ph, h('span', 'no', String(n)));
    const im = new Image(); im.alt = ''; im.onload = () => b.append(im); im.src = portraitUrl(n);   // 絵があるときだけ、影の絵の上に重ねる
    b.onclick = () => { ctx.store.update(s => { s.profile.portrait = n; }); paint(); };
    pics.append(b);
  }
  box.append(h('p', 'sub', '名前'), input, h('p', 'sub', '立ち絵'), pics, h('p', 'sub', `名前は${NAME_MAX}文字まで。空欄のときは「${DEFAULT_NAME}」です。物語の中でも、名前を入力する場面があります。`));
  paint();
  return box;
}

function options(root, ctx) {
  // 設定は、いったん下書き（d）に入れて、「決定」を押したときに、まとめて反映する
  const saved = ctx.store.get().options, d = { ...saved };
  const isDirty = () => Object.keys(d).some(k => d[k] !== saved[k]);
  const wrap = h('div', 'page');
  const bar = backBar(ctx, 'オプション');
  bar.querySelector('.btn').onclick = async () => {
    if (isDirty() && !(await confirmDialog('変更をまだ反映していません。\n破棄して戻りますか？', '破棄して戻る', '設定に戻る'))) return;
    ctx.go('top');
  };
  wrap.append(bar);
  const body = h('div', 'list detail-body');
  const foot = h('div', 'detail-foot');
  const apply = h('button', 'btn primary big-btn', '決定');
  const refresh = () => { const dirty = isDirty(); apply.disabled = !dirty; apply.textContent = dirty ? '決定（変更を反映）' : '変更はありません'; };
  apply.onclick = () => { ctx.store.update(s => { Object.assign(s.options, d); }); Object.assign(saved, d); toast('設定を反映しました'); refresh(); };

  const slider = (label, key, note) => {
    const row = h('div', 'panel opt');
    const head = h('div', 'opt-head');
    const val = h('b', '', String(d[key]));
    head.append(h('span', '', label), val);
    const r = h('input'); r.type = 'range'; r.min = 0; r.max = 100; r.value = d[key];
    r.oninput = () => { d[key] = +r.value; val.textContent = r.value; setLiveVolume(key, +r.value); refresh(); };   // 動かしているあいだは、すぐ音量に反映（保存はしない）
    r.onchange = () => { if (key === 'se') playSe('se/select'); };   // 効果音の音量は、スライダーを離したときに、選択音で確かめる
    row.append(head, r);
    if (note) row.append(h('p', 'sub', note));
    return row;
  };
  const toggle = (label, key, note) => {
    const row = h('label', 'panel opt opt-toggle');
    const t = h('div'); t.append(h('span', '', label)); if (note) t.append(h('p', 'sub', note));
    const c = h('input'); c.type = 'checkbox'; c.checked = !!d[key];
    c.onchange = () => { d[key] = c.checked; refresh(); };
    row.append(t, c, h('i', 'sw'));
    return row;
  };
  const snd = h('div', 'panel opt');   // いまの音（起動のあいだだけ。押すと、すぐに切り替わる）
  snd.append(h('div', 'opt-head', ''));
  snd.firstChild.append(h('span', '', '音（この起動のあいだ）'));
  const sseg = h('div', 'seg');
  [[true, '音を出す'], [false, '消音']].forEach(([v, l]) => {
    const b = h('button', 'seg-b' + (soundOn() === v ? ' on' : ''), l);
    b.onclick = () => { setSound(v); sseg.querySelectorAll('.seg-b').forEach(x => x.classList.toggle('on', x === b)); };
    sseg.append(b);
  });
  snd.append(sseg, h('p', 'sub', 'アプリを開くたびに、最初の画面で選びます'));
  body.append(profilePanel(ctx), snd, slider('BGM音量', 'bgm', '動かしているあいだ、音量がすぐ変わります'), slider('効果音の音量', 'se', 'スライダーを離すと、選択音が鳴ります'));

  const tempo = h('div', 'panel opt');
  tempo.append(h('div', 'opt-head', ''));
  tempo.firstChild.append(h('span', '', 'バトルのテンポ'));
  const seg = h('div', 'seg tempo5');
  [['slowest', 'ゆっくり'], ['slow', 'じっくり'], ['normal', 'ふつう'], ['quick', 'はやい'], ['fast', '高速']].forEach(([v, l]) => {
    const b = h('button', 'seg-b' + (d.tempo === v ? ' on' : ''), l);
    b.onclick = () => { d.tempo = v; seg.querySelectorAll('.seg-b').forEach(x => x.classList.toggle('on', x === b)); refresh(); };
    seg.append(b);
  });
  tempo.append(seg);
  const auto = h('div', 'panel opt');   // 物語のオートの速さ
  auto.append(h('div', 'opt-head', ''));
  auto.firstChild.append(h('span', '', '物語のオートの速さ'));
  const aseg = h('div', 'seg tempo5');
  [['fast', 'はやい'], ['normal', 'ふつう'], ['slow', 'ゆっくり']].forEach(([v, l]) => {
    const b = h('button', 'seg-b' + ((d.autoSpeed || 'normal') === v ? ' on' : ''), l);
    b.onclick = () => { d.autoSpeed = v; aseg.querySelectorAll('.seg-b').forEach(x => x.classList.toggle('on', x === b)); refresh(); };
    aseg.append(b);
  });
  auto.append(aseg, h('p', 'sub', 'セリフが出そろってから、次へ進むまでの待ち時間（声があるときは、鳴り終わるまで待ちます）'));
  body.append(tempo, auto,
    toggle('バトル演出', 'fx', 'ダメージを受けたときの揺れ'),
    toggle('相手のニックネームを表示', 'showFoeNick', 'オフにすると、相手のモンスターは本来の名前だけ表示します'));

  const dataBox = h('div', 'panel opt');
  dataBox.append(h('div', 'opt-head', ''));
  dataBox.firstChild.append(h('span', '', 'データ（押すと、すぐに実行されます）'));
  const row = h('div', 'btn-row');
  const ex = h('button', 'btn small', '書き出す');
  ex.onclick = () => {
    const a = h('a'); a.href = URL.createObjectURL(new Blob([ctx.store.exportText()], { type: 'application/json' }));
    a.download = 'barcode-summoner-save.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const file = h('input'); file.type = 'file'; file.accept = 'application/json,.json'; file.hidden = true;
  file.onchange = async () => {
    try { ctx.store.importText(await file.files[0].text()); toast('読み込みました'); ctx.go('options'); }
    catch (e) { dialog({ title: '読み込めません', text: e.message }); }
  };
  const im = h('button', 'btn small', '読み込む'); im.onclick = () => file.click();
  const rs = h('button', 'btn small danger', '初期化');
  rs.onclick = async () => {
    if (await confirmDialog('ストックと設定をすべて消します。元に戻せません。よろしいですか？', '消す')) { ctx.store.reset(); toast('初期化しました'); ctx.go('options'); }
  };
  row.append(ex, im, rs, file);
  dataBox.append(row);
  if (ctx.store.isVolatile()) dataBox.append(h('p', 'sub warn', 'このブラウザでは保存できないため、閉じると消えます。'));
  body.append(dataBox, h('p', 'ver', `ver ${BUILD} ／ データ v${ctx.data.version}`));
  wrap.append(body);
  foot.append(apply); wrap.append(foot);
  refresh();
  root.append(wrap);
}

// チュートリアル：幕の一覧。台本（data/story.json）にある幕は、遊べる。全4幕の想定で、まだ無い幕は「準備中」
function tutorial(root, ctx) {
  const wrap = h('div', 'page');
  wrap.append(backBar(ctx, 'チュートリアル'));
  const list = h('div', 'list'), acts = ctx.data.story.acts, done = ctx.store.get().tutorial.done;
  list.append(h('p', 'sub', '遊び方を、物語といっしょに学べます。'));
  const TOTAL = 3, names = ['第一幕', '第二幕', '第三幕'];   // チュートリアルは、三幕まで
  for (let n = 0; n < TOTAL; n++) {
    const a = acts[n], seen = a && done.includes(a.id);
    const b = h('button', 'panel stage' + (a ? '' : ' locked') + (seen ? ' done' : '')), info = h('div', 'info');
    info.append(h('div', 'name', a ? (a.title || names[n]) : names[n]), h('div', 'sub', a ? `${a.lines.filter(l => !l.event).length}ページ` : 'まだ準備中です'));
    b.append(info, h('span', 'st-tag', a ? (seen ? '見た' : 'はじめる') : '準備中'));
    b.disabled = !a;
    if (a) b.onclick = () => ctx.go('story', { act: a.id });
    list.append(b);
  }
  wrap.append(list); root.append(wrap);
}

export const screens = { top, tutorial, story, stock, options, summon, summonFx, detail, dex: dexScreen, tower, towerRoster, towerAdd, teamCodeMake, battleMenu, simSetup, pvpLobby, pvpSelect, soundGate, auto, hotSetup, hotPlay, select, match };
