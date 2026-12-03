<<<<<<< Updated upstream
// ブラウザでの通し確認（npm test には入れていない）：二幕の召喚（失敗→やり直し→成功）・三幕の名前入力・プロフィール・模擬戦の決着。
=======
// ブラウザでの通し確認（npm test には入れていない）：二幕の召喚（失敗→やり直し→成功）・三幕の名前入力・プロフィール・模擬戦の決着。版の文字（?v=）は、js/version.js の BUILD に合わせる。
>>>>>>> Stashed changes
// 使い方：プロジェクトの一番上で `python3 -m http.server 8123` を起動したまま（同じコマンドの中で）、`node tests/browser/story_e2e.mjs`。Playwright と Chromium の場所は、この環境のもの（/opt/npm-tools・/opt/pw-browsers）。root と版（?v=）は、必要なら書き換える。
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const root = '/home/claude/work/bs/barcode-summoner';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--no-sandbox', '--use-fake-ui-for-media-stream'] });
const pg = await (await b.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 })).newPage();
const errs = []; pg.on('pageerror', e => errs.push('pageerror: ' + e.message)); pg.on('console', m => { if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) errs.push('console: ' + m.text()); });
await pg.goto('http://localhost:8123/index.html'); await pg.waitForTimeout(1500);
<<<<<<< Updated upstream
const M = '/js/main.js?v=20261126-2';
=======
const M = '/js/main.js?v=20261126-6';
>>>>>>> Stashed changes
const go = (n, p = {}) => pg.evaluate(async ([M, n, p]) => { (await import(M)).go(n, p); }, [M, n, p]);
const snap = async n => { await pg.waitForTimeout(500); await pg.screenshot({ path: `/home/claude/work/shots/${n}.png` }); };
const screen = () => pg.evaluate(() => document.getElementById('app')?.dataset.screen);
const clickText = (re, sel = 'button') => pg.evaluate(([re, sel]) => { const x = [...document.querySelectorAll(sel)].find(e => new RegExp(re).test(e.textContent.trim())); if (x) { x.click(); return true; } return false; }, [re, sel]);
const story = JSON.parse(fs.readFileSync(root + '/data/story.json', 'utf8'));
const L2 = story.acts[1].lines, iSummon = L2.findIndex(l => l.event === 'summon'), iFail = L2.findIndex(l => l.event === 'summon_fail'), iOk = L2.findIndex(l => l.event === 'summon_ok');
const log = [];
const say = (k, v) => { log.push(k + ': ' + v); };
// ---- 二幕：召喚の行から始める → 召喚画面
await go('story', { act: 'act2', resume: iSummon }); await pg.waitForTimeout(800);
say('二幕：召喚の行で、召喚画面に移った', (await screen()) === 'summon');
// 番号入力に切り替えて、正しくない番号 → 失敗（物語に戻る）
await clickText('番号を入力'); await pg.waitForTimeout(300);
await pg.evaluate(() => { const i = document.querySelector('input.jan-input'); i.value = '1234567890123'; i.dispatchEvent(new Event('input', { bubbles: true })); });
await snap('s1_summon_number'); await clickText('^召喚する'); await pg.waitForTimeout(800);
say('正しくない番号で、物語に戻った', (await screen()) === 'story');
const t1 = await pg.evaluate(() => document.querySelector('.st-text, .st-body, [class*=text]')?.textContent);
await snap('s2_fail_line1'); say('失敗の台詞（1行目）', JSON.stringify(L2[iFail + 1].text.slice(0, 12)) + ' / 画面：' + JSON.stringify((await pg.evaluate(() => document.body.innerText)).includes(L2[iFail + 1].text.slice(0, 8))));
// 失敗の台詞を進める（2行）→ もう一度、召喚画面へ
for (let k = 0; k < 6 && (await screen()) === 'story'; k++) { await pg.mouse.click(195, 300); await pg.waitForTimeout(700); }
say('失敗の台詞のあと、もう一度、召喚画面', (await screen()) === 'summon');
// 正しい番号 → 演出 → 詳細 → 仲間に加える → 物語（お見事）
await clickText('番号を入力'); await pg.waitForTimeout(300);
await pg.evaluate(() => { const i = document.querySelector('input.jan-input'); i.value = '4901234567894'; i.dispatchEvent(new Event('input', { bubbles: true })); });
await clickText('^召喚する'); await pg.waitForTimeout(500);
for (let k = 0; k < 40 && (await screen()) !== 'detail'; k++) { await clickText('スキップ|タップ|とばす'); await pg.waitForTimeout(500); }
say('召喚の演出のあと、詳細に移った', (await screen()) === 'detail');
await snap('s3_detail_in_story'); await clickText('仲間に加える'); await pg.waitForTimeout(900);
say('仲間に加えたあと、物語に戻った', (await screen()) === 'story');
say('「お見事」から続いている', JSON.stringify((await pg.evaluate(() => document.body.innerText)).includes(L2[iOk + 1].text.slice(0, 2))) + ' / ' + L2[iOk + 1].text.slice(0, 6));
// ---- 三幕：名前入力
const L3 = story.acts[2].lines, iName = L3.findIndex(l => l.event === 'name');
await go('story', { act: 'act3', resume: iName }); await pg.waitForTimeout(800);
say('三幕：名前入力の画面が出た', await pg.evaluate(() => !!document.querySelector('.name-dlg')));
await snap('s4_name_dialog');
await pg.evaluate(() => { const i = document.querySelector('.name-input'); i.value = 'リクあいうえおかきくけこ'; i.dispatchEvent(new Event('input', { bubbles: true })); });
say('入力は10文字まで', await pg.evaluate(() => document.querySelector('.name-input').value));
await clickText('^決定$'); await pg.waitForTimeout(800);
<<<<<<< Updated upstream
say('名前が保存された', await pg.evaluate(async () => (await import('/js/storage.js?v=20261126-2')).get().profile.name));
=======
say('名前が保存された', await pg.evaluate(async () => (await import('/js/storage.js?v=20261126-6')).get().profile.name));
>>>>>>> Stashed changes
await snap('s5_after_name');
const shown = await pg.evaluate(() => document.body.innerText); say('「リクあいうえおかきく…です」が出た', shown.includes('リクあいうえおか'));
// ---- プロフィール（オプション）
await go('options'); await pg.waitForTimeout(600); await snap('s6_options');
await pg.evaluate(() => document.querySelectorAll('.prof-pic')[2].click());
<<<<<<< Updated upstream
say('立ち絵3を選んだ', await pg.evaluate(async () => (await import('/js/storage.js?v=20261126-2')).get().profile.portrait));
=======
say('立ち絵3を選んだ', await pg.evaluate(async () => (await import('/js/storage.js?v=20261126-6')).get().profile.portrait));
>>>>>>> Stashed changes
// ---- 三幕の模擬戦（負ける組み合わせで、やり直し／ギブアップを確認）
const bt = story.acts[2].battle;
await go('match', { kind: 'tutorial', act: 'act3', mineJans: ['M101'], foeJans: ['M100@story'], ai: '策士', labels: bt.labels, mustWin: true, endTitle: bt.endTitle, endText: bt.endText });
await pg.waitForTimeout(2500);
say('HUDの名前に、プレイヤーの名前が出ている', (await pg.evaluate(() => document.body.innerText)).includes('リクあいうえおか'));
let dlg = null;
for (let k = 0; k < 90 && !dlg; k++) { await pg.evaluate(() => { const s = [...document.querySelectorAll('button.skill:not(.wait)')]; if (s.length) s[Math.floor(Math.random()*s.length)].click(); }); await pg.waitForTimeout(700); dlg = await pg.evaluate(() => document.querySelector('.dlg')?.textContent.replace(/\s+/g, ' ')); if (dlg && !/決着/.test(dlg)) dlg = null; }
say('決着の画面', dlg);
await snap('s7_battle_end');
say('負けたときのボタン', JSON.stringify(await pg.evaluate(() => [...document.querySelectorAll('.dlg button')].map(x => x.textContent.trim()))));
await clickText('^やり直す$'); await pg.waitForTimeout(1500);
say('やり直すと、もう一度バトル', (await screen()) === 'match' && (await pg.evaluate(() => !!document.querySelector('button.skill'))));
await go('match', { kind: 'tutorial', act: 'act3', mineJans: ['M101'], foeJans: ['M100@story'], ai: '策士', labels: bt.labels, mustWin: true, endTitle: bt.endTitle, endText: bt.endText }); await pg.waitForTimeout(2000);
let d2 = null; for (let k = 0; k < 90 && !d2; k++) { await pg.evaluate(() => { const s = [...document.querySelectorAll('button.skill:not(.wait)')]; if (s.length) s[Math.floor(Math.random()*s.length)].click(); }); await pg.waitForTimeout(700); d2 = await pg.evaluate(() => document.querySelector('.dlg')?.textContent.replace(/\s+/g, ' ')); if (d2 && !/決着/.test(d2)) d2 = null; }
await clickText('^ギブアップ$|^つづきへ$'); await pg.waitForTimeout(800);
say('ギブアップ（または勝ち）のあとの文', await pg.evaluate(() => document.querySelector('.dlg')?.textContent.replace(/\s+/g, ' ')));
await snap('s8_giveup_end'); await clickText('^OK$|^とじる$|^つづき|^はい$|閉じる'); await pg.waitForTimeout(800);
say('幕の終了後に、チュートリアル一覧へ', await screen());
<<<<<<< Updated upstream
say('三幕が、見終わった扱い', await pg.evaluate(async () => (await import('/js/storage.js?v=20261126-2')).get().tutorial.done.join()));
=======
say('三幕が、見終わった扱い', await pg.evaluate(async () => (await import('/js/storage.js?v=20261126-6')).get().tutorial.done.join()));
>>>>>>> Stashed changes
console.log(log.join('\n')); console.log('errors:', JSON.stringify(errs.slice(0, 6)));
await b.close();
