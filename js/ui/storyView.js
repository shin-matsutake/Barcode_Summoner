// 物語（チュートリアルの幕）：立ち絵・メッセージ欄・文字送り
//   立ち絵は、左（L）と右（R）に、最大2人。しゃべっている人は明るく、もう1人は暗く出る。
//   ボク（主人公）は、立ち絵なしで、メッセージ欄だけ（ひとりごと）。位置は、data/story.json の cast[名前].side（L／R／null）
//   タップ（または、メッセージ欄を押す）で、文字を最後まで出す→次へ。「スキップ」で、幕の終わりへ
//   オート：文字が出そろってから、少し待って、自動で次へ（待ち時間は、オプションの「オートの速さ」）。声が鳴っているときは、鳴り終わるまで待つ。
//           最後の1行では止まる（いきなりバトルに入らない）。ログを開いている間・確認のダイアログの間は、止まる
//   ログ：ここまでの会話を、さかのぼって読む
//   イベント（話者もセリフもない行。data/story.json の line.event）：name＝名前の入力／summon＝召喚画面を開く（失敗したら summon_fail〜summon_ok のセリフ→もう一度。成功したら summon_ok の次から）／scene＝場面転換（いまは、何もしない）
//   名前：「{名前}」と、話者ボクの名前欄は、プレイヤーの名前（空欄なら「ボク」）。params：{ act, resume（この行から始める）, retryRow（召喚に失敗して戻ったとき。召喚の行の番号）}
//   音声：sound/voice/<音声ID>.mp3 があれば、セリフに合わせて鳴らす（なければ、鳴らさない）
import { soundOn } from '../audio.js?v=20261203-10d';
import { h } from './dom.js?v=20261203-10d';
import { demoMove } from './demo.js?v=20261203-10d';
import { confirmDialog } from './dialog.js?v=20261203-10d';
import { withName } from '../profile.js?v=20261203-10d';
import { askName } from './nameDialog.js?v=20261203-10d';

const CHAR_MS = 32;   // 1文字が出る間隔（ミリ秒）

// オートの待ち時間（文字が出そろってから、次へ進むまで）＝ base ＋ 1文字あたり × 文字数
export const AUTO = { fast: { base: 500, per: 22 }, normal: { base: 900, per: 42 }, slow: { base: 1500, per: 70 } };
export const autoWaitMs = (len, speed = 'normal') => { const a = AUTO[speed] || AUTO.normal; return Math.round(a.base + a.per * Math.max(0, len)); };
const SPRITE_WAIT_MS = 1500;   // 立ち絵の読み込みを待つ最長（これを過ぎたら、読み込み中でも進める）
const SPRITE_FADE_MS = 180;    // 立ち絵が入れ替わる・出る・消えるときの、ふわっとする長さ
const PRELOAD_AHEAD = 6;       // 何人ぶん先まで、立ち絵を先に読み込んでおくか
const VOICE_GAP = 600;   // 声が鳴り終わってから、次へ進むまで

export function story(root, ctx, params = {}) {
  const S = ctx.data.story, act = S.acts.find(a => a.id === params.act);
  if (!act) { ctx.go('tutorial'); return; }
  let i = Math.max(0, Math.min(act.lines.length - 1, Number(params.resume) || 0)), retryRow = params.retryRow ?? null, typing = false, timer = 0, voice = null, alive = true, seq = 0, waiting = false;   // seq・waiting：立ち絵が出るのを待っているあいだ
  let autoOn = !!ctx.store.get().options.storyAuto, autoTimer = 0, paused = false, voiceBusy = false;
  const nm = s => withName(s, ctx.store.get());   // 「{名前}」→ プレイヤーの名前
  let total = 0; const disp = act.lines.map(l => (l.event ? total : ++total));   // 「何ページ目」の数え方（イベントの行は、数えない）
  const log = [];   // 見た行のログ { name, side, text }
  const shown = { L: null, R: null };   // それぞれの側に出ている立ち絵 { who, img }

  const wrap = h('div', 'page story');
  const bar = h('header', 'bar');
  const back = h('button', 'btn small', '戻る'), skip = h('button', 'btn small', 'SKIP');
  const logBtn = h('button', 'btn small', 'LOG'), autoBtn = h('button', 'btn small st-auto', 'AUTO');
  const prog = h('span', 'st-prog', '');
  bar.append(back, h('h1', '', act.title), prog);
  const tools = h('div', 'st-tools');
  tools.append(logBtn, autoBtn, skip);
  const stage = h('div', 'st-stage');
  const sp = { L: h('div', 'st-sp L'), R: h('div', 'st-sp R') };
  stage.append(sp.L, sp.R);
  const winWrap = h('div', 'st-winwrap'), win = h('div', 'panel st-win');   // 名前の札は、枠の外に出すので、枠（panel）の外に置く
  const name = h('div', 'st-name'), text = h('div', 'st-text'), next = h('span', 'st-next', '▼');
  win.append(text, next); winWrap.append(name, tools, win);   // LOG・AUTO・SKIP は、メッセージ欄の右下の縁に重ねる（高さを使わない）
  wrap.append(bar, stage, winWrap);
  root.append(wrap);

  // 会話が終わったら、幕の最後のバトルへ（なければ、幕を見終わったことにして、一覧へ）。バトルの勝ち負けで、物語は分かれない
  const finish = () => {
    const b = act.battle;
    if (b) return ctx.go('match', { kind: 'tutorial', act: act.id, mineJans: b.mine, foeJans: b.foe, ai: b.ai || 1, labels: b.labels, mustWin: !!b.mustWin, endTitle: b.endTitle, endText: b.endText, intro: true });
    ctx.store.update(s => { if (!s.tutorial.done.includes(act.id)) s.tutorial.done.push(act.id); });
    ctx.go('tutorial');
  };
  // 確認のダイアログの間は、オートを止める
  const ask = async (text, yes, no) => { paused = true; clearTimeout(autoTimer); const r = await confirmDialog(text, yes, no); paused = false; if (!r) scheduleAuto(); return r; };
  back.onclick = async () => { if (await ask('物語を中断して、戻りますか？', '中断して戻る', '続ける')) ctx.go('tutorial'); };
  skip.onclick = async () => {
    const dm = act.lines.findIndex((x, k) => k > i && /^demo_/.test(x.event || ''));   // 体験版：飛ばしても、次の画面移動の印までで止まる
    if (dm >= 0) { if (await ask('会話を飛ばして、次の場面へ進みますか？', '飛ばす', '続ける')) { i = dm; show(); } return; }
    if (await ask(act.battle ? '会話を飛ばして、バトルへ進みますか？' : 'この幕を、最後まで飛ばしますか？', '飛ばす', '続ける')) finish(); };

  // オート
  const speed = () => ctx.store.get().options.autoSpeed || 'normal';
  const paintAuto = () => { autoBtn.classList.toggle('on', autoOn); autoBtn.setAttribute('aria-pressed', String(autoOn)); autoBtn.textContent = 'AUTO'; };
  function scheduleAuto(ms) {
    clearTimeout(autoTimer);
    if (!autoOn || !alive || typing || paused) return;
    if (i + 1 >= act.lines.length) return;   // 最後の1行は、タップを待つ
    if (voiceBusy && ms == null) return;     // 声が鳴っている間は、鳴り終わりで進む
    const l = act.lines[i], wait = ms != null ? ms : autoWaitMs((l.text || l.note || '').length, speed());
    autoTimer = setTimeout(() => { if (document.hidden || paused) return scheduleAuto(); advance(); }, wait);
  }
  autoBtn.onclick = () => {
    autoOn = !autoOn; paintAuto();
    ctx.store.update(s => { s.options.storyAuto = autoOn; });
    if (autoOn) scheduleAuto(); else clearTimeout(autoTimer);
  };
  paintAuto();

  // ログ（ここまでの会話。端末の「戻る」でも閉じられる）
  logBtn.onclick = () => {
    paused = true; clearTimeout(autoTimer);
    const layer = document.getElementById('dialog'), back2 = h('div', 'dlg-back'), box = h('div', 'dlg panel st-log');
    box.setAttribute('role', 'dialog');
    const list = h('div', 'st-log-list');
    log.slice(0, i + 1).forEach((e, k) => {
      if (!e) return;
      const it = h('div', 'st-log-item' + (k === i ? ' now' : ''));
      if (e.name) it.append(h('div', 'st-log-name side' + (e.side || 'N'), e.name));
      it.append(h('div', 'st-log-text', e.text));
      list.append(it);
    });
    const close = h('button', 'btn primary', '閉じる'); close.dataset.back = '1';
    close.onclick = () => { back2.remove(); paused = false; scheduleAuto(); };
    box.append(h('h2', 'dlg-title', '会話のログ'), list, h('div', 'dlg-btns').appendChild(close).parentNode);
    back2.append(box); layer.append(back2);
    list.scrollTop = list.scrollHeight; setTimeout(() => close.focus(), 0);
  };

  // 立ち絵：先に読み込んでおく → 準備ができてから、ふわっと入れ替える（前の絵は、同時に消える）
  const imgUrl = img => `images/story/${!img ? 'sample.png' : /\.\w+$/.test(img) ? img : img + '.png'}`;   // 画像ID（C705_H）→ images/story/C705_H.png
  const pics = new Map();   // url → { im, ok: Promise<boolean> }
  const load = url => {
    if (!pics.has(url)) {
      const im = new Image(); im.src = url;
      const ok = (im.decode ? im.decode() : new Promise((res, rej) => { im.onload = res; im.onerror = rej; })).then(() => true, () => false);
      pics.set(url, { im, ok });
    }
    return pics.get(url).ok;
  };
  const preload = from => {   // from 行目から先の、立ち絵が出る行の画像を、読み込んでおく
    const seen = new Set();
    for (let k = from; k < act.lines.length && seen.size < PRELOAD_AHEAD; k++) {
      const l = act.lines[k], c = S.cast[l.who];
      if (c && c.side && l.img) { const u = imgUrl(l.img); if (!seen.has(u)) { seen.add(u); load(u); } }
    }
  };
  const tok = { L: 0, R: 0 };
  async function setSprite(side, who, img) {
    const el = sp[side];
    if (!who) { tok[side]++; el.replaceChildren(); el.classList.remove('on'); shown[side] = null; return; }
    if (!img && shown[side] && shown[side].who === who) return;   // 画像の指定がない行は、その人の、いまの立ち絵のまま
    if (shown[side] && shown[side].who === who && shown[side].img === img) return;   // 同じ人は、そのまま
    shown[side] = { who, img }; const my = ++tok[side];
    const url = imgUrl(img);
    const ok = await Promise.race([load(url), new Promise(r => setTimeout(() => r(null), SPRITE_WAIT_MS))]);   // 準備ができるまで待つ（待ちすぎない）
    if (!alive || my !== tok[side]) return;   // そのあいだに、次の指定が来ていたら、やめる
    let node;
    if (ok === false) { node = h('div', 'st-ph', nm((S.cast[who] && S.cast[who].display) || who)); }   // 立ち絵がないときは、名前の仮の札
    else { node = new Image(); node.alt = who; node.src = url; }
    node.classList.add('in');
    const old = [...el.children]; old.forEach(o => o.classList.add('out'));
    el.append(node); el.classList.add('on');
    setTimeout(() => old.forEach(o => o.remove()), SPRITE_FADE_MS);
  }

  function playVoice(id) {
    if (voice) { try { voice.pause(); } catch (e) { /* 何もしない */ } voice = null; }
    voiceBusy = false;
    if (!id || !soundOn()) return;   // 消音のときは鳴らさない
    try {
      const a = new Audio(`sound/voice/${id}.mp3`); a.volume = Math.max(0, Math.min(1, (ctx.store.get().options.voice ?? 100) / 100));   // ボイスの音量は、効果音とは別（オプションの「ボイス音量」）
      voice = a;
      a.onplaying = () => { if (voice !== a) return; voiceBusy = true; clearTimeout(autoTimer); };   // 鳴り始めたら、オートは声の終わりまで待つ
      a.onended = () => { if (voice !== a) return; voiceBusy = false; if (!typing) scheduleAuto(VOICE_GAP); };
      a.onerror = () => { if (voice !== a) return; voiceBusy = false; };
      a.play().catch(() => { if (voice === a) voiceBusy = false; });   // ファイルがない・自動再生できない、は、声なしの待ち時間で進む
    } catch (e) { voiceBusy = false; }
  }

  // 1行ぶんの流れ：立ち絵が出る → 文字が出る → 声が鳴る（立ち絵がない行は、待たずに文字から）
  // イベントの行（名前の入力・召喚・場面転換）
  const stepOn = () => { if (!alive) return; if (i + 1 >= act.lines.length) return finish(); i++; show(); };
  const nextOf = (from, ev) => act.lines.findIndex((x, k) => k > from && x.event === ev);
  function openSummon(row) {   // 召喚画面を開く。失敗したら summon_fail の次へ、成功したら summon_ok の次へ戻ってくる
    const fail = nextOf(row, 'summon_fail'), ok = nextOf(row, 'summon_ok');
    ctx.go('summon', { story: { act: act.id, i: row, failAt: fail < 0 ? null : fail, okAt: ok < 0 ? null : ok } });
  }
  async function runEvent(l) {
    clearInterval(timer); clearTimeout(autoTimer); typing = false;
    prog.textContent = '';   // ページ数は出さない
    if (l.event === 'name') {
      paused = true; const n = await askName(ctx, { current: ctx.store.get().profile.name }); paused = false;
      if (!alive) return;
      ctx.store.update(s => { s.profile.name = n; });
      return stepOn();
    }
    if (/^demo_/.test(l.event)) return demoMove(ctx, l.event, act.id, i);   // 体験版：オートバトル／3V3／エンディングへ
    if (l.event === 'summon') return openSummon(i);
    if (l.event === 'summon_fail') { const ok = nextOf(i, 'summon_ok'); if (ok < 0) return stepOn(); i = ok; return show(); }   // 失敗の台詞は、失敗して戻ったときだけ（ふつうに進んだときは、飛ばす）
    if (l.event === 'summon_ok') { if (retryRow != null) { const r = retryRow; retryRow = null; return openSummon(r); } return stepOn(); }   // 失敗の台詞のあとは、もう一度、召喚画面へ
    return stepOn();   // scene（場面転換）など：いまは、何もしない
  }
  async function show() {
    if (act.lines[i].event) return runEvent(act.lines[i]);
    const my = ++seq, l = act.lines[i], c = S.cast[l.who] || { display: l.who || '', side: null };
    clearInterval(timer); clearTimeout(autoTimer);
    ['L', 'R'].forEach(s => sp[s].classList.toggle('dim', !c.side || c.side !== s));   // しゃべっていない側は、暗く
    name.textContent = l.who ? nm(c.display) : '';
    name.className = 'st-name ' + (c.side === 'L' ? 'sideL' : c.side === 'R' ? 'sideR' : 'sideN');
    win.classList.toggle('solo', !c.side);   // ひとりごと
    prog.textContent = '';   // ページ数は出さない
    const body = nm(l.text || l.note || '');
    log[i] = { name: l.who ? nm(c.display) : '', side: c.side, text: body };
    text.style.minHeight = ''; text.textContent = body; text.style.minHeight = text.offsetHeight + 'px';   // 全文の高さを先に決める（2行が基本。3行の行だけ広がる。文字が出ている途中で、枠が伸びない）
    text.textContent = ''; next.style.visibility = 'hidden'; typing = true;
    preload(i + 1);
    if (c.side) { waiting = true; await setSprite(c.side, l.who, l.img); waiting = false; if (!alive || my !== seq) return; }
    let k = 0;
    timer = setInterval(() => { text.textContent = body.slice(0, ++k); if (k >= body.length) done(); }, CHAR_MS);
    if (!body) done();
    playVoice(l.voice);
  }
  function done() { clearInterval(timer); typing = false; next.style.visibility = 'visible'; const l = act.lines[i]; text.textContent = nm(l.text || l.note || ''); scheduleAuto(); }
  function advance() {
    if (!alive || waiting) return;   // 立ち絵が出るのを待っているあいだは、進めない
    if (typing) return done();
    if (i + 1 >= act.lines.length) return finish();
    i++; show();
  }
  const tap = e => { if (e.target.closest('.bar') || e.target.closest('.st-tools')) return; advance(); };
  wrap.addEventListener('click', tap);
  preload(0); show();
  return () => { alive = false; clearInterval(timer); clearTimeout(autoTimer); if (voice) { try { voice.pause(); } catch (e) { /* 何もしない */ } } };
}
