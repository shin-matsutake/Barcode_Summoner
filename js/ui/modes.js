// CPUタワーのステージ一覧と、オートバトル（CPU同士の観戦。旧クイックバトル）
<<<<<<< HEAD
import { h } from './dom.js?v=20261203-2';
import { portrait, elemIcon, EL } from './portrait.js?v=20261203-2';
import { analyzeAny } from '../unique.js?v=20261203-2';
import { createFighter } from '../core/battle.js?v=20261203-2';
import { pickMonster } from './picker.js?v=20261203-2';
import { DEFAULT_AI } from './ai.js?v=20261203-2';
import { aiPicker } from './aiPicker.js?v=20261203-2';
import { story } from './dialog.js?v=20261203-2';
import { resetButton } from './roster.js?v=20261203-2';
import { ROSTER_MAX, rosterCap, releaseText, TOWER_NAME, floorName } from '../towerRules.js?v=20261203-2';
import { stageOf, randomTeamIdx } from '../data.js?v=20261203-2';
=======
import { h } from './dom.js?v=20261126-6';
import { portrait, elemIcon, EL } from './portrait.js?v=20261126-6';
import { analyzeAny } from '../unique.js?v=20261126-6';
import { createFighter } from '../core/battle.js?v=20261126-6';
import { pickMonster } from './picker.js?v=20261126-6';
import { DEFAULT_AI } from './ai.js?v=20261126-6';
import { aiPicker } from './aiPicker.js?v=20261126-6';
import { story } from './dialog.js?v=20261126-6';
import { resetButton } from './roster.js?v=20261126-6';
import { ROSTER_MAX, rosterCap, releaseText, TOWER_NAME, floorName } from '../towerRules.js?v=20261126-6';
import { stageOf, randomTeamIdx } from '../data.js?v=20261126-6';
>>>>>>> 3bb4b792f635112694a339b6e0d287fa35bf6fe6

function backBar(ctx, title) {
  const bar = h('header', 'bar'), b = h('button', 'btn small', '戻る');
  b.onclick = () => ctx.go('top'); bar.append(b, h('h1', '', title)); return bar;
}

// ステージに入る：ステージの前の文（intro。あれば）→ 選出（仲間が足りなくても入れる。空き枠から召喚できる）
// 相手チームは、そのステージをクリアするまで固定（出入りして、引き直せないように）
export async function enterStage(ctx, n) {
  const stg = stageOf(ctx.data, n);
  if (!stg) return ctx.go('tower');
  const t = ctx.store.get().tower, fixed = t.foe && t.foe.stage === n && stg.teams[t.foe.teamIdx] ? t.foe.teamIdx : null;
  if (fixed == null && stg.intro && n > t.cleared) await story(stg.intro, floorName(ctx.data.tower.stages, n), { bg: 'towerStory' });
  let teamIdx = fixed;
  if (teamIdx == null) { teamIdx = randomTeamIdx(stg); ctx.store.update(s => { s.tower.foe = { stage: n, teamIdx }; }); }
  ctx.go('select', { stage: n, teamIdx });
}

export function tower(root, ctx) {
  const wrap = h('div', 'page');
  wrap.append(backBar(ctx, TOWER_NAME));
  const list = h('div', 'list'), t = ctx.store.get().tower, cleared = t.cleared;
  const stages = ctx.data.tower.stages;

  // 仲間の欄（押すと一覧）。塔の入口（いちばん下）に置く
  const rp = h('button', 'panel roster-panel');
  const rh = h('div', 'rp-head');
  const cap = rosterCap(cleared);
  rh.append(h('b', '', 'タワーの仲間'), h('span', 'rp-n', `${t.roster.length}/${cap}`));
  const faces = h('div', 'rp-faces');
  for (let i = 0; i < ROSTER_MAX; i++) {
    const j = t.roster[i];
    if (j) faces.append(portrait(analyzeAny(j, ctx.data).monster, { view: 'icon', cls: 'xs' }));
    else faces.append(h('div', 'rp-empty' + (i >= cap ? ' rp-lock' : ''), i >= cap ? '🔒' : '＋'));   // 🔒＝まだ開いていない枠
  }
  rp.append(rh, faces, h('p', 'sub', t.roster.length ? 'タップで一覧を見る・仲間を加える・魔界に戻す' : 'まず、仲間を加えましょう'), h('p', 'sub rel-line', releaseText(t)));
  rp.onclick = () => ctx.go('towerRoster');

  // 塔：下（入口）から上（頂上）へ登る。上のステージほど、画面の上。まだ先のステージは「？？？」
  if (!stages.length) list.append(h('div', 'panel empty', 'タワーのデータがありません'));
  // クリアすると、次の階が見えるようになる。まだ先の階は、数も名前も、見せない（階の数は、ネタバレになるため）
  const lastStage = stages.length ? stages[stages.length - 1].stage : 0, seen = stages.filter(g => g.stage <= cleared + 1);
  if (cleared + 1 >= lastStage) list.append(h('div', 'tower-top', '▲ 頂上'));   // 先の階がある間は、何も出さない
  let current = null;
  for (const stg of [...seen].reverse()) {
    const open = true, done = stg.stage <= cleared, far = false;
    const b = h('button', 'panel stage' + (open ? '' : ' locked') + (done ? ' done' : '') + (far ? ' far' : ''));
    const info = h('div', 'info');
    if (far) info.append(h('div', 'name', `${stg.stage}F　？？？`), h('div', 'sub', 'まだ、見えません'));
    else info.append(h('div', 'name', floorName(stages, stg.stage)), h('div', 'sub', `${stg.rule.bring}体持ち込み・${stg.rule.fight}体で戦う`));
    b.append(info, h('span', 'st-tag', done ? 'クリア済み' : open ? '挑戦できる' : far ? '' : 'ロック中'));
    b.disabled = !open;
    b.onclick = () => enterStage(ctx, stg.stage);
    if (stg.stage === Math.min(cleared + 1, stages.length ? stages[stages.length - 1].stage : 1)) { b.classList.add('now'); current = b; }
    list.append(b);
  }
  list.append(h('div', 'tower-top bottom', '▼ 入口'), rp);
  const rb = resetButton(ctx, () => ctx.go('tower'));
  if (rb) list.append(rb);
  wrap.append(list); root.append(wrap);
  if (current) setTimeout(() => { try { current.scrollIntoView({ block: 'center' }); } catch (e) { /* 何もしない */ } }, 30);   // いまの階が、見えるところへ
}

export function auto(root, ctx) {
  const S = ctx.session.auto || (ctx.session.auto = { a: null, b: null, ai: DEFAULT_AI });
  const wrap = h('div', 'page');
  root.append(wrap);
  const draw = () => {
    wrap.replaceChildren(backBar(ctx, 'オートバトル'));
    const body = h('div', 'list');
    body.append(h('p', 'sub', '2体を選ぶと、CPUどうしが自動で戦います。'));
    for (const w of ['a', 'b']) {
      const box = h('div', 'panel qpick');
      box.append(h('div', 'sec-l', w === 'a' ? 'A（下側）' : 'B（上側）'));
      if (S[w]) {
        const p = analyzeAny(S[w], ctx.data), f = createFighter(p);
        const row = h('div', 'row');
        row.append(portrait(p.monster, { view: 'icon', cls: 'sm' }));
        const t = h('div', 'info');
        t.append(h('div', 'name', p.monster.name), h('div', 'sub', `HP ${f.maxHp}／攻 ${f.base.atk}／魔 ${f.base.mat}／速 ${f.base.spd}`));
        row.append(t, elemIcon(p.monster.el));
        box.append(row);
      } else box.append(h('p', 'sub', 'まだ選んでいません'));
      const pk = h('button', 'btn small', S[w] ? '選び直す' : '選ぶ');
      pk.onclick = async () => { const r = await pickMonster(ctx, { tabs: ['stock', 'summon', 'random'], title: w === 'a' ? 'Aを選ぶ' : 'Bを選ぶ' }); if (r) { S[w] = r.jan; draw(); } };
      box.append(pk); body.append(box);
    }
    body.append(aiPicker(() => S.ai, v => { S.ai = v; }, 'CPUの性格（両方に適用）'));
    wrap.append(body);
    const foot = h('div', 'detail-foot');
    const go = h('button', 'btn primary big-btn', '対戦開始'); go.disabled = !(S.a && S.b);
    go.onclick = () => ctx.go('match', { kind: 'auto', mineJans: [S.a], foeJans: [S.b], ai: S.ai, aiA: S.ai, watch: true });
    foot.append(go); wrap.append(foot);
  };
  draw();
}
