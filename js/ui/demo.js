// 体験版だけの流れ（物語の中の、画面を移動する印から呼ばれる）
//   オートバトルへ（demo_auto）  ：2体を、その場で召喚して選ぶ → オートバトル → 物語の続きへ
//   3V3へ（demo_3v3）           ：さっきの2体 ＋ その場で、もう1体を召喚 → VS魔王（3対3） → 物語の続きへ
//   エンディングへ（demo_ending）：エンドロール → タップで、トップへ
// 勝ち負けは、問わない（どちらでも、続きへ進む）
export const BOSS_TEAM = ['4930771301784', '4912437156549', '4907166638671'];   // ケルベロス → レッドドラゴン → 終焉ノ魔王（この順に出る）
export const BOSS_AI = '堅実';                                                    // 相手の考え方（数字1〜4、または性格の名前）

// 体験版の曲（sound/BGM/ の中。.mp3）。物語は3種類：一幕の最初〜オートバトルの前＝story1／オートバトルのあと〜3V3の前＝story2／VS魔王のあと〜エンドロール＝ending。バトルは、オートバトル＝BGM_06、VS魔王＝BGM_09
export const BGM = { story1: 'BGM/demo_story1', story2: 'BGM/demo_story2', ending: 'BGM/demo_ending', autoBattle: 'BGM/BGM_06', boss: 'BGM/BGM_09' };

export function demoMove(ctx, ev, actId, row) {
  const bgm = ev === 'demo_auto' ? BGM.story2 : BGM.ending;   // 印のあとの、物語の曲。VS魔王のあとは、エンドロールまで、同じ曲（demo_ending）でつなぐ
  const next = { screen: 'story', params: { act: actId, resume: row + 1, bgm } };   // 印の、次の行から続ける
  if (ev === 'demo_auto') return ctx.go('auto', { demo: { next, bgm: BGM.autoBattle } });
  if (ev === 'demo_3v3') {
    const preset = (ctx.session.demoTeam || []).filter(Boolean).slice(0, 2);    // さっきのオートバトルの2体
    return ctx.go('select', { mode: 'code', jans: BOSS_TEAM, fight: 3, ai: BOSS_AI, summon: 'live', demo: { next, preset, bgm: BGM.boss, back: { act: actId, resume: Math.max(0, row), bgm: BGM.story2 } } });
  }
  if (ev === 'demo_ending') return ctx.go('endroll');
}
