// バトルに入る演出：画面が光り、左右からモンスターが現れて、「VS」→「BATTLE START」
//   playIntro(root, { left:{ monster, label }, right:{ monster, label }, fx }) → 終わると解決する Promise。タップで飛ばせる
//   fx が false（オプションの「バトル演出」オフ）のときや、「動きを減らす」設定のときは、短い静止表示
<<<<<<< HEAD
import { h } from './dom.js?v=20261203-2';
import { portrait, elemIcon, EL, sizeScale } from './portrait.js?v=20261203-2';
import { playSe, INTRO_SE } from '../audio.js?v=20261203-2';
=======
import { h } from './dom.js?v=20261126-6';
import { portrait, elemIcon, EL, sizeScale } from './portrait.js?v=20261126-6';
import { playSe, INTRO_SE } from '../audio.js?v=20261126-6';
>>>>>>> 3bb4b792f635112694a339b6e0d287fa35bf6fe6

// 効果音を鳴らす時刻（ミリ秒。演出が始まってから）。css/style.css の .bi-side（キャラクターが現れる）と .bi-vs（VSの文字）の、動き出す時刻に合わせてある（テストで確認）
//   on：キャラクターが現れるとき（右が0.15秒、左が0.3秒に現れる。それぞれが現れるときに、1回ずつ＝2回。1回にするなら [150]）／vs：「VS」の文字が出るとき
//   静止表示（バトル演出オフ・「動きを減らす」）のときは、すぐ ON、少しあとに VS
export const INTRO_SE_AT = { on: [150, 300], vs: 800, stillOn: 0, stillVs: 300 };

const card = (side, { monster, label }) => {
  const c = h('div', `bi-side ${side}`), box = h('div', 'bi-card');
  box.style.setProperty('--el', EL[monster.el].c);
  const pt = h('div', 'bi-pt'); pt.append(portrait(monster, { view: 'front', fit: { scale: 1.05 * sizeScale(monster) } }));
  const nm = h('div', 'bi-name'); nm.append(h('span', 'bi-who', label || ''), h('b', '', monster.name), elemIcon(monster.el, 'sm'));
  box.append(pt, nm); c.append(box);
  return c;
};

export function playIntro(root, { left, right, fx = true }) {
  const still = !fx || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return new Promise(resolve => {
    const bi = h('div', 'bi' + (still ? ' still' : ''));
    bi.append(h('i', 'bi-bg'), card('R', right), card('L', left), h('div', 'bi-vs', 'VS'), h('div', 'bi-start', 'BATTLE START'), h('i', 'bi-flash'), h('i', 'bi-scan'));
    root.append(bi);
    let done = false;
    const se = [];   // 効果音の予約。タップで飛ばしたら、まだ鳴っていない分は、鳴らさない
    const at = (ms, key) => se.push(setTimeout(() => { if (!done) playSe(key); }, ms));
    if (still) { at(INTRO_SE_AT.stillOn, INTRO_SE.on); at(INTRO_SE_AT.stillVs, INTRO_SE.vs); }
    else { INTRO_SE_AT.on.forEach(ms => at(ms, INTRO_SE.on)); at(INTRO_SE_AT.vs, INTRO_SE.vs); }
    const end = () => { if (done) return; done = true; clearTimeout(t); se.forEach(clearTimeout); bi.classList.add('out'); setTimeout(() => { bi.remove(); resolve(); }, still ? 0 : 250); };
    const t = setTimeout(end, still ? 900 : 2300);
    bi.addEventListener('click', end);   // タップで飛ばす
  });
}
