// エンドロール：文字が、下から上へ、ゆっくり流れる。流れ終わったら、「タップでトップへ」
// 文言は data/endroll.json の lines（1行ずつ。空の文字は、すきま。「# 」で始まる行は、見出し）
import { h } from './dom.js?v=20261203-10d';

const SPEED = 46;   // 1秒に進む長さ（px）。大きいほど、速い
const FALLBACK = ['# （エンドロールの文言が、ここに入ります）', '', 'ご プレイ ありがとうございました'];

export function endroll(root, ctx) {
  const wrap = h('div', 'endroll'), roll = h('div', 'er-roll'), hint = h('div', 'er-hint', 'タップでトップへ');
  wrap.append(roll, hint); root.append(wrap);
  let alive = true, ready = false, timer = null;
  const toTop = () => { if (!ready || !alive) return; alive = false; ctx.go('top'); };
  wrap.onclick = toTop;
  const start = lines => {
    for (const raw of lines) {
      const t = String(raw);
      roll.append(t.startsWith('# ') ? h('h2', 'er-h', t.slice(2)) : t === '' ? h('div', 'er-gap') : h('p', 'er-l', t));
    }
    const vh = wrap.clientHeight || 700, total = roll.scrollHeight;
    const dist = vh + total, sec = dist / SPEED;
    roll.style.transition = 'none'; roll.style.transform = `translateY(${vh}px)`;
    void roll.offsetWidth;
    roll.style.transition = `transform ${sec}s linear`; roll.style.transform = `translateY(${-total}px)`;
    timer = setTimeout(() => { ready = true; hint.classList.add('on'); }, sec * 1000);
  };
  fetch('data/endroll.json?t=' + Date.now()).then(r => r.json()).then(d => start(Array.isArray(d.lines) && d.lines.length ? d.lines : FALLBACK)).catch(() => start(FALLBACK));
  return () => { alive = false; clearTimeout(timer); };
}
