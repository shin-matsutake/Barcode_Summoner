// CPUの性格を選ぶ部品（シミュレーション・オートバトル・クイックバトルで共通）
// get()：いまの値（'脳筋'・'冷静:30' のような文字。古い数字なら、既定の性格にそろえる）／set(v)：選んだとき
<<<<<<< HEAD
import { h } from './dom.js?v=20261203-2';
import { PERSONALITIES, SLIP_STEPS, DEFAULT_AI, parseAi, makeAi } from './ai.js?v=20261203-2';
=======
import { h } from './dom.js?v=20261126-6';
import { PERSONALITIES, SLIP_STEPS, DEFAULT_AI, parseAi, makeAi } from './ai.js?v=20261126-6';
>>>>>>> 3bb4b792f635112694a339b6e0d287fa35bf6fe6

export function aiPicker(get, set, title = 'CPUの性格') {
  const panel = h('div', 'panel sel-sec');
  const draw = () => {
    const cur = parseAi(get()) || { name: DEFAULT_AI, slip: 0 };
    panel.replaceChildren(h('div', 'sec-l', title));
    const grid = h('div', 'ai-grid');
    PERSONALITIES.forEach(p => {
      const b = h('button', 'seg-b' + (cur.name === p.id ? ' on' : ''), p.id);
      b.onclick = () => { set(makeAi(p.id, cur.slip)); draw(); };
      grid.append(b);
    });
    const info = PERSONALITIES.find(p => p.id === cur.name);
    const slip = h('div', 'seg ai-slip');
    SLIP_STEPS.forEach(s => {
      const b = h('button', 'seg-b' + (cur.slip === s ? ' on' : ''), s === 0 ? 'なし' : `${s / 10}割`);
      b.onclick = () => { set(makeAi(cur.name, s)); draw(); };
      slip.append(b);
    });
    panel.append(grid, h('p', 'sub', info ? info.text : ''), h('div', 'sec-l ai-slip-l', 'うっかり度（わざとミスをする割合）'), slip);
  };
  draw();
  return panel;
}
