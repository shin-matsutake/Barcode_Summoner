// ブラウザでの確認（npm test には入れていない）。使い方は、story_e2e.mjs の先頭と同じ。版の文字（?v=）は、js/version.js の BUILD に合わせる。
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
for (const mode of ['演出あり', '静止表示']) {
  const ctxb = await b.newContext({ viewport: { width: 390, height: 780 }, reducedMotion: mode === '静止表示' ? 'reduce' : 'no-preference' });
  const pg = await ctxb.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  const reqs = []; pg.on('request', r => { const u = r.url(); if (/sound\/se\/(ON|VS)\.mp3/.test(u)) reqs.push({ k: u.match(/(ON|VS)\.mp3/)[1], t: Date.now() }); });
  await pg.goto('http://localhost:8123/index.html'); await pg.waitForTimeout(1200);
  await pg.evaluate(() => [...document.querySelectorAll('button')].find(x => /音を出して始める/.test(x.textContent))?.click()); await pg.waitForTimeout(500);
  const pre = reqs.length; reqs.length = 0;   // 先読み（音をオンにしたとき）の分は、別に数える
  await pg.evaluate(async () => { window.__bi = 0; new MutationObserver(() => { if (!window.__bi && document.querySelector('.bi')) window.__bi = Date.now(); }).observe(document.body, { childList: true, subtree: true }); (await import('/js/main.js?v=20261126-6')).go('match', { kind: 'code', mineJans: ['4901234567894'], foeJans: ['4902102072619'], ai: 1, intro: true }); });
  await pg.waitForTimeout(2800);
  const t0 = await pg.evaluate(() => window.__bi);
  console.log(`【${mode}】先読み（音をオンにしたとき）の読み込み: ${pre}回 / 演出が始まってからの読み込み時刻（ミリ秒）:`, JSON.stringify(reqs.map(r => `${r.k}=${r.t - t0}`)), '/ エラー:', JSON.stringify(errs));
  await ctxb.close();
}
await b.close();
