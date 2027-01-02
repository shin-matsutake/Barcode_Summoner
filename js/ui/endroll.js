// エンドロール：文字が、下から上へ、ゆっくり流れる。最後の2行（finale）は、画面の真ん中で止まる。止まったら、「タップでトップへ」
// 文言は data/endroll.json：lines（流れる部分。1行ずつ。空の文字は、すきま。「# 」で始まる行は、見出し）／finale（最後に、真ん中で止まる行）
import { h } from './dom.js?v=20261203-14d';

const SPEED = 46;   // 1秒に進む長さ（px）。大きいほど、速い
const FALLBACK = { lines: ['# （エンドロールの文言が、ここに入ります）', '', 'ご プレイ ありがとうございました'], finale: [] };

export function endroll(root, ctx) {
  const wrap = h('div', 'endroll'), roll = h('div', 'er-roll'), hint = h('div', 'er-hint', 'タップでトップへ');
  wrap.append(roll, hint); root.append(wrap);
  let alive = true, ready = false, timer = null;
  const toTop = () => { if (!ready || !alive) return; alive = false; ctx.go('top'); };
  wrap.onclick = toTop;
  const start = d => {
    const lines = Array.isArray(d.lines) ? d.lines : [], fin = Array.isArray(d.finale) ? d.finale : [];
    for (const raw of lines) {
      const t = String(raw);
      roll.append(t.startsWith('# ') ? h('h2', 'er-h', t.slice(2)) : t === '' ? h('div', 'er-gap') : h('p', 'er-l', t));
    }
    const vh = wrap.clientHeight || 700;
    let finBox = null;
    if (fin.length) {
      roll.append(h('div', 'er-space'));   // 流れる部分が、画面の外へ出きってから、最後の2行が出る
      roll.lastChild.style.height = `${vh}px`;
      finBox = h('div', 'er-fin'); fin.forEach(t => finBox.append(h('p', 'er-fl', String(t)))); roll.append(finBox);
    }
    const total = roll.scrollHeight;
    const endY = finBox ? vh / 2 - (finBox.offsetTop + finBox.offsetHeight / 2) : -total;   // 最後の2行の中心が、画面の真ん中に来るところで、止める
    const sec = (vh - endY) / SPEED;
    roll.style.transition = 'none'; roll.style.transform = `translateY(${vh}px)`;
    void roll.offsetWidth;
    roll.style.transition = `transform ${sec}s linear`; roll.style.transform = `translateY(${endY}px)`;
    timer = setTimeout(() => { ready = true; hint.classList.add('on'); }, sec * 1000);
  };
  fetch('data/endroll.json?t=' + Date.now()).then(r => r.json()).then(d => start((d && ((d.lines && d.lines.length) || (d.finale && d.finale.length))) ? d : FALLBACK)).catch(() => start(FALLBACK));
  return () => { alive = false; clearTimeout(timer); };
}
