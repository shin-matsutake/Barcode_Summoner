<<<<<<< HEAD
import { h } from './dom.js?v=20261203-2';
import { setBg, getBg } from './bg.js?v=20261203-2';
=======
import { h } from './dom.js?v=20261126-6';
import { setBg, getBg } from './bg.js?v=20261126-6';
>>>>>>> 3bb4b792f635112694a339b6e0d287fa35bf6fe6
const layer = () => document.getElementById('dialog');

// メッセージのダイアログ。押されたボタンの value を返す（自動で閉じたときは null）
// 戻り値の Promise には close(値) がついていて、プログラムから閉じられる（相手を待つ表示などに使う）
export function dialog({ title = '', text = '', buttons = [{ label: 'OK', value: true }], auto = 0 }) {
  let closeRef = () => {};
  const p = new Promise(resolve => {
    const back = h('div', 'dlg-back');
    const box = h('div', 'dlg panel');
    box.setAttribute('role', 'dialog');
    if (title) box.append(h('h2', 'dlg-title', title));
    if (text) box.append(h('p', 'dlg-text', text));
    let done = false, timer = 0;
    const close = v => { if (done) return; done = true; clearTimeout(timer); back.remove(); resolve(v); };
    closeRef = close;
    if (buttons.length) {
      const row = h('div', 'dlg-btns');
      buttons.forEach((b, i) => {
        const btn = h('button', 'btn' + (b.primary || (buttons.length === 1) ? ' primary' : ''), b.label);
        btn.onclick = () => close(b.value);
        if (i === 0) btn.dataset.back = '1';   // 端末の「戻る」を押したとき、押されるボタン（先頭＝やめる・続ける側）
        row.append(btn);
        if (i === 0) setTimeout(() => btn.focus(), 0);
      });
      box.append(row);
    }
    back.append(box);
    layer().append(back);
    if (auto) timer = setTimeout(() => close(null), auto);
  });
  p.close = v => closeRef(v === undefined ? null : v);
  return p;
}
export const confirmDialog = (text, yes = 'はい', no = 'キャンセル') =>
  dialog({ text, buttons: [{ label: no, value: false }, { label: yes, value: true, primary: true }] });
export function closeAllDialogs() { layer().replaceChildren(); }

let toastTimer = 0;
export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

// ストーリーの文を1ページずつ出す（pages は文字列または文字列の配列）。タップ（ボタン）で次へ
// opts.bg：その間だけ使う背景（bg.js のキー。例：'towerStory'）。終わったら、もとの背景にもどす
export async function story(pages, title = '', opts = {}) {
  const list = (Array.isArray(pages) ? pages : [pages]).map(String).filter(t => t.trim());
  const prev = getBg();
  if (opts.bg) setBg(opts.bg);
  try {
    for (let i = 0; i < list.length; i++) {
      await dialog({ title, text: list[i], buttons: [{ label: i < list.length - 1 ? '次へ' : 'OK', value: true }] });
    }
  } finally { if (opts.bg) setBg(prev); }
}
