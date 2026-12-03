// 相性図：火→風→土→水→火（矢印の元が、先に強い）／光⇔闇（お互いに強い）。ゲームのルール（core/rules.js の beats）と同じ
//   ・小さい図：通常のバトルの右上に、いつも出す（押すと、大きい図が開く）
<<<<<<< Updated upstream
//   ・大きい図：バトルを止めて見る（開いている間は、制限時間が止まる。止める処理は、バトル画面の側）
//   ・属性のアイコンは、images/elements/ の画像（portrait.js の elemIcon）。画像がなくても、色と漢字で出る
import { h } from './dom.js?v=20261126-2';
import { elemIcon } from './portrait.js?v=20261126-2';
=======
//   ・大きい図：背景を透かして、バトルが見える。開いている間も、制限時間は止まらない（止めない）
//   ・属性のアイコンは、images/elements/ の画像（portrait.js の elemIcon）。画像がなくても、色と漢字で出る
import { h } from './dom.js?v=20261126-6';
import { elemIcon } from './portrait.js?v=20261126-6';
>>>>>>> Stashed changes

// ふつうの4属性の並び（時計まわり）と、図の中の位置（%）
export const RING = [['fire', 50, 15], ['wind', 85, 50], ['earth', 50, 85], ['water', 15, 50]];
const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };

// 矢印の線（時計まわり：火→風→土→水→火）。アイコンのふちから、ふちへ
function ringArrows(stroke) {
  const s = svg('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' });
  const id = `aff-ar-${stroke}`;
  const defs = svg('defs'), mk = svg('marker', { id, viewBox: '0 0 10 10', refX: '7', refY: '5', markerWidth: '4.5', markerHeight: '4.5', orient: 'auto' });
  mk.append(svg('path', { d: 'M2 1L8 5L2 9', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  defs.append(mk); s.append(defs);
  RING.forEach(([, x1, y1], i) => {
    const [, x2, y2] = RING[(i + 1) % 4], dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;
    s.append(svg('line', { x1: x1 + ux * 13, y1: y1 + uy * 13, x2: x2 - ux * 15, y2: y2 - uy * 15, stroke: 'currentColor', 'stroke-width': String(stroke), 'stroke-linecap': 'round', 'marker-end': `url(#${id})` }));
  });
  return s;
}
function pairArrow() {   // 光⇔闇（両方向の矢印）
  const s = svg('svg', { viewBox: '0 0 40 10', 'aria-hidden': 'true', class: 'aff-pair-ar' });
  const id = 'aff-ar-pair', defs = svg('defs'), mk = svg('marker', { id, viewBox: '0 0 10 10', refX: '7', refY: '5', markerWidth: '4', markerHeight: '4', orient: 'auto-start-reverse' });
  mk.append(svg('path', { d: 'M2 1L8 5L2 9', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  defs.append(mk); s.append(defs);
  s.append(svg('line', { x1: '5', y1: '5', x2: '35', y2: '5', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'marker-start': `url(#${id})`, 'marker-end': `url(#${id})` }));
  return s;
}

// 図そのもの。size＝'mini'（小）／'big'（大）
export function affinityChart(size = 'big') {
  const box = h('div', `aff aff-${size}`), ring = h('div', 'aff-ring');
  ring.append(ringArrows(size === 'mini' ? 3 : 1.6));
  for (const [el, x, y] of RING) { const i = h('span', 'aff-i'); i.style.left = x + '%'; i.style.top = y + '%'; i.append(elemIcon(el, 'aff-e')); ring.append(i); }
  const pair = h('div', 'aff-pair');
  pair.append(elemIcon('light', 'aff-e'), pairArrow(), elemIcon('dark', 'aff-e'));
  box.append(ring, pair);
  return box;
}

// 小さい図（押すと onOpen）。通常のバトルの右上に置く
export function affinityMini(onOpen) {
  const b = h('button', 'aff-mini'); b.type = 'button'; b.setAttribute('aria-label', '相性図を開く');
  b.append(affinityChart('mini')); b.onclick = e => { e.stopPropagation(); onOpen(); };
  return b;
}

// 「相性」ボタン（横並びバトルの右上）
export function affinityButton(onOpen) {
  const b = h('button', 'btn small aff-btn', '相性'); b.type = 'button'; b.onclick = onOpen; return b;
}

// 大きい図を開く。閉じたら解決する Promise（端末の「戻る」でも閉じる）
export function openAffinity() {
  return new Promise(resolve => {
<<<<<<< Updated upstream
    const layer = document.getElementById('dialog'), back = h('div', 'dlg-back'), box = h('div', 'dlg panel aff-dlg');
=======
    const layer = document.getElementById('dialog'), back = h('div', 'dlg-back aff-back'), box = h('div', 'dlg panel aff-dlg');
>>>>>>> Stashed changes
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '相性図');
    const close = h('button', 'btn primary', 'とじる'); close.dataset.back = '1';
    const done = () => { back.remove(); resolve(); };
    close.onclick = done; back.onclick = e => { if (e.target === back) done(); };
    const btns = h('div', 'dlg-btns'); btns.append(close);
    box.append(h('h2', 'dlg-title', '相性図'), affinityChart('big'), h('p', 'sub aff-note', '矢印の元が、先に強い。光と闇は、お互いに強い。'), btns);
    back.append(box); layer.append(back);
  });
}
