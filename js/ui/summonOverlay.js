// 選ぶ画面（オートバトルなど）の中で召喚したときに、召喚の演出（summonFx）を、そのまま、上に重ねて流す
// 演出が終わる（タップで進む）まで待ってから、戻る。図鑑の記録も、ふつうの召喚と同じ
import { h } from './dom.js?v=20261203-10d';
import { summonFx } from './summonFx.js?v=20261203-10d';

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
