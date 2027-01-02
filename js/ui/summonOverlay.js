// 選ぶ画面（オートバトルなど）の中で召喚したときに、召喚の演出（summonFx）を、そのまま、上に重ねて流す
// 演出が終わる（タップで進む）まで待ってから、戻る。図鑑の記録も、ふつうの召喚と同じ
import { h } from './dom.js?v=20261203-14d';
import { summonFx } from './summonFx.js?v=20261203-14d';
import { detail } from './summon.js?v=20261203-14d';

export function summonOverlay(ctx, jan) {
  return new Promise(resolve => {
    const host = h('div', 'sfx-host');
    host.style.cssText = 'position:absolute;inset:0;z-index:3000;';
    (document.getElementById('app') || document.body).append(host);
    let cleanup = null, ended = false;
    const fin = () => { if (ended) return; ended = true; try { cleanup && cleanup(); } catch (e) { console.error(e); } host.remove(); resolve(); };
    try { cleanup = summonFx(host, { ...ctx, go: fin }, { jan, after: { screen: 'top', params: {} } }); }
    catch (e) { console.error(e); fin(); }
  });
}

// 体験版：召喚の演出のあとに、ふつうの召喚と同じ「召喚した仲間」の画面を出して、ニックネームをつけて「決定」で、先へ進む
// ニックネームは、この端末の、そのときだけの記録（ctx.session.demoNicks）。ストックには、加えない
export const demoNick = (ctx, jan) => ((ctx.session && ctx.session.demoNicks) || {})[jan] || '';
export function confirmOverlay(ctx, jan) {
  return new Promise(resolve => {
    const host = h('div', 'sfx-host');
    host.style.cssText = 'position:absolute;inset:0;z-index:3000;display:flex;flex-direction:column;background:#06101c;padding:var(--top-pad) 12px calc(env(safe-area-inset-bottom) + var(--safe-y));overflow:hidden auto;';   // 余白は、ふつうの画面（#screen）と同じ
    (document.getElementById('app') || document.body).append(host);
    const done = nick => { ctx.session.demoNicks = { ...(ctx.session.demoNicks || {}), [jan]: nick }; host.remove(); resolve(nick); };
    detail(host, { ...ctx, go: () => {} }, { jan, isNew: true, demo: { done } });
  });
}
