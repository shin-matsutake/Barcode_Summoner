// 名前を入力する画面（物語の「名前を入力」。10文字まで。空欄のまま決定すると「ボク」）
//   askName(ctx, { current, skipLabel }) → 決めた名前（空欄＝''）。「そのまま進む」を押したときは、いまの名前のまま
<<<<<<< Updated upstream
import { h } from './dom.js?v=20261126-2';
import { NAME_MAX, DEFAULT_NAME, normName } from '../profile.js?v=20261126-2';
=======
import { h } from './dom.js?v=20261126-6';
import { NAME_MAX, DEFAULT_NAME, normName } from '../profile.js?v=20261126-6';
>>>>>>> Stashed changes

export function askName(ctx, { current = '' } = {}) {
  return new Promise(resolve => {
    const layer = document.getElementById('dialog'), back = h('div', 'dlg-back'), box = h('div', 'dlg panel name-dlg');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '名前の入力');
    const input = h('input', 'name-input'); input.type = 'text'; input.value = current; input.placeholder = DEFAULT_NAME; input.maxLength = 40;
    input.autocomplete = 'off'; input.setAttribute('aria-label', '名前');
    const count = h('div', 'jan-count', '');
    const paint = () => { count.textContent = `${[...normName(input.value)].length}/${NAME_MAX}`; };
    input.oninput = () => { const v = [...input.value].slice(0, NAME_MAX).join(''); if (v !== input.value) input.value = v; paint(); };
    const done = v => { back.remove(); resolve(v); };
    const ok = h('button', 'btn primary', '決定'), skip = h('button', 'btn', 'そのまま進む');
    ok.onclick = () => done(normName(input.value));
    skip.onclick = () => done(normName(current)); skip.dataset.back = '1';
    input.onkeydown = e => { if (e.key === 'Enter') ok.click(); };
    const btns = h('div', 'dlg-btns'); btns.append(skip, ok);
    box.append(h('h2', 'dlg-title', 'お名前は？'), h('p', 'sub', `${NAME_MAX}文字まで。空欄のままだと「${DEFAULT_NAME}」です。あとから、オプションで変えられます。`), input, count, btns);
    back.append(box); layer.append(back); paint(); setTimeout(() => input.focus(), 0);
  });
}
