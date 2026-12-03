// 右上の歯車ボタン →「かんたん設定」。画面を離れずに、音・音量・バトルの速さ・物語のオートの速さを直せる。
// バトル中も、止めずに、動いたまま。変更は、その場で保存する（オプション画面の「決定」は、いらない）。オプション画面と最初の画面では、出さない。
<<<<<<< Updated upstream
import { h } from './dom.js?v=20261126-2';
import { setSound, soundOn, setLiveVolume, clearLiveVolume, playSe } from '../audio.js?v=20261126-2';

const HIDE = new Set(['options', 'soundGate']);
=======
import { h } from './dom.js?v=20261126-6';
import { setSound, soundOn, setLiveVolume, clearLiveVolume, playSe } from '../audio.js?v=20261126-6';

const HIDE = new Set(['options', 'soundGate', 'top']);   // 歯車（かんたん設定）を出さない画面。トップ画面には、「オプション」のボタンがあるので、不要
>>>>>>> Stashed changes
let btn = null;

// 歯車の形（8つの歯と、まんなかの穴）
const gearPath = (() => {
  const P = (deg, r) => { const a = deg * Math.PI / 180; return `${(12 + r * Math.sin(a)).toFixed(2)} ${(12 - r * Math.cos(a)).toFixed(2)}`; };
  const pts = [];
  for (let i = 0; i < 8; i++) { const c = i * 45; pts.push(P(c - 22.5, 8.2), P(c - 11, 10.6), P(c + 11, 10.6), P(c + 22.5, 8.2)); }
  const hole = 'M12 8.6a3.4 3.4 0 1 0 0.01 0z';
  return `M${pts.join('L')}Z ${hole}`;
})();

export function initGear(ctx) {
  const app = document.getElementById('app'); if (!app || btn) return;
  btn = h('button', 'gear'); btn.type = 'button'; btn.setAttribute('aria-label', 'かんたん設定'); btn.hidden = true;
  btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${gearPath}"/></svg>`;
  btn.onclick = () => openEasySettings(ctx);
  app.append(btn);
}
export const updateGear = name => { if (btn) btn.hidden = HIDE.has(name); };

function openEasySettings(ctx) {
  const layer = document.getElementById('dialog'); if (!layer || layer.querySelector('.dlg')) return;
  const o = ctx.store.get().options;
  const set = (k, v) => ctx.store.update(s => { s.options[k] = v; });
  const back = h('div', 'dlg-back'), box = h('div', 'dlg panel easy');
  box.setAttribute('role', 'dialog'); box.append(h('h2', 'dlg-title', 'かんたん設定'));
  const row = (label, ...kids) => { const r = h('div', 'opt'); const hd = h('div', 'opt-head'); hd.append(h('span', '', label)); r.append(hd, ...kids); return [r, hd]; };
  const seg = (items, cur, onPick) => {
    const s = h('div', 'seg');
    items.forEach(([v, l]) => { const b = h('button', 'seg-b' + (cur === v ? ' on' : ''), l); b.onclick = () => { onPick(v); s.querySelectorAll('.seg-b').forEach(x => x.classList.toggle('on', x === b)); }; s.append(b); });
    return s;
  };
  const slider = (label, key, note) => {
    const val = h('b', '', String(o[key])), r = h('input'); r.type = 'range'; r.min = 0; r.max = 100; r.value = o[key];
    r.oninput = () => { val.textContent = r.value; setLiveVolume(key, +r.value); };               // 動かしているあいだは、すぐ反映
    r.onchange = () => { set(key, +r.value); clearLiveVolume(); if (key === 'se') playSe('se/select'); };   // 離したら、保存。効果音は、選択音で確かめる
    const [rowEl, hd] = row(label, r); hd.append(val); if (note) rowEl.append(h('p', 'sub', note)); return rowEl;
  };
  box.append(
    row('音（この起動のあいだ）', seg([[true, '音を出す'], [false, '消音']], soundOn(), v => setSound(v)))[0],
    slider('BGM音量', 'bgm'),
    slider('効果音の音量', 'se', '声（ボイス）の音量も、ここで変わります'),
    row('バトルの速さ', seg([['slowest', 'ゆっくり'], ['slow', 'じっくり'], ['normal', 'ふつう'], ['quick', 'はやい'], ['fast', '高速']], o.tempo || 'normal', v => set('tempo', v)))[0],
    row('物語のオートの速さ', seg([['fast', 'はやい'], ['normal', 'ふつう'], ['slow', 'ゆっくり']], o.autoSpeed || 'normal', v => set('autoSpeed', v)))[0]);
  const close = h('button', 'btn primary', 'とじる'); close.dataset.back = '1';
  close.onclick = () => { clearLiveVolume(); back.remove(); };
  const btns = h('div', 'dlg-btns'); btns.append(close); box.append(btns);
  back.append(box); layer.append(back);
}
