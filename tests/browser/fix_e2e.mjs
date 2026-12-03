// ブラウザでの確認（npm test には入れていない）。使い方は、story_e2e.mjs の先頭と同じ。版の文字（?v=）は、js/version.js の BUILD に合わせる。
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox'] });
const pg = await (await b.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 })).newPage();
const errs = []; pg.on('pageerror', e => errs.push(e.message));
const bgm = []; pg.on('request', r => { const m = r.url().match(/sound\/BGM\/([^/?]+)\.mp3/); if (m) bgm.push(m[1]); });
await pg.goto('http://localhost:8123/index.html'); await pg.waitForTimeout(1200);
await pg.evaluate(() => [...document.querySelectorAll('button')].find(x => /音を出して始める/.test(x.textContent))?.click()); await pg.waitForTimeout(600);
const M = '/js/main.js?v=20261126-6';
const go = (n, p = {}) => pg.evaluate(async ([M, n, p]) => { (await import(M)).go(n, p); }, [M, n, p]);
const num = () => pg.evaluate(() => document.querySelector('.tnum, [class*=tnum]')?.textContent || [...document.querySelectorAll('div,span')].find(e => /^\d+s$/.test(e.textContent.trim()))?.textContent);
// BGM：物語 → チュートリアルのバトル
bgm.length = 0; await go('story', { act: 'act1' }); await pg.waitForTimeout(500);
const afterStory = [...bgm]; bgm.length = 0;
await go('match', { kind: 'tutorial', act: 'act1', mineJans: ['6759900504500'], foeJans: ['1033836826208'], ai: 1, labels: { a: 'ボク', b: 'ノマン' }, intro: false }); await pg.waitForTimeout(1500);
console.log('BGM：物語で読み込んだ曲', JSON.stringify(afterStory), '→ チュートリアルのバトルで読み込んだ曲', JSON.stringify(bgm));
// タイマー：メニューを開いている間も、減る
const t1 = await num(); await pg.evaluate(() => [...document.querySelectorAll('button')].find(x => /メニュー/.test(x.textContent))?.click()); await pg.waitForTimeout(2200);
const t2 = await num(); console.log('タイマー：メニューを開く前', t1, '→ 2.2秒後（メニューを開いたまま）', t2);
await pg.evaluate(() => [...document.querySelectorAll('.dlg button')].find(x => /続ける|閉じる|もどる|戻る|やめない|キャンセル/.test(x.textContent))?.click()); await pg.waitForTimeout(500);
// 相性図：開いている間も、減る。背景が透ける
const t3 = await num(); await pg.evaluate(() => document.querySelector('.aff-mini')?.click()); await pg.waitForTimeout(2200);
const t4 = await num(); console.log('タイマー：相性図を開く前', t3, '→ 2.2秒後（開いたまま）', t4);
await pg.screenshot({ path: '/home/claude/work/shots/f1_aff_transparent.png' });
await pg.evaluate(() => document.querySelector('.aff-dlg .btn')?.click()); await pg.waitForTimeout(300);
// 技を選んで、メッセージの札
await pg.evaluate(() => document.querySelector('button.skill:not(.wait)')?.click()); await pg.waitForTimeout(2200);
console.log('メッセージの札（物理／魔法）:', await pg.evaluate(() => [...document.querySelectorAll('.tbadge')].filter(e => !e.closest('button.skill')).map(e => e.textContent)));
await pg.screenshot({ path: '/home/claude/work/shots/f2_message.png' });
// ストックの詳細
await pg.evaluate(async () => { const s = await import('/js/storage.js?v=20261126-6'); s.update(x => { x.stock.push({ jan: '4901234567894', nick: '', date: '2026-11-26' }); }); });
await go('detail', { jan: '4901234567894' }); await pg.waitForTimeout(700);
console.log('ストック詳細の技の札:', await pg.evaluate(() => [...document.querySelectorAll('.dskill')].map(e => ({ cls: e.className, 札: !!e.querySelector('.tbadge'), アイコン: !!e.querySelector('.eic'), 旧表記: !!e.querySelector('.sk-meta') }))));
await pg.screenshot({ path: '/home/claude/work/shots/f3_stock_detail.png' });
// 一幕のおわりの文（勝つまで）— 文だけ確認
console.log('エラー', JSON.stringify(errs)); await b.close();
