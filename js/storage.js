// 保存。localStorage のキーは barcodeSummoner_v1。使えない環境ではその場かぎり（メモリのみ）で動く。
<<<<<<< HEAD
import { ROSTER_MAX, defaultTower, normalizeTower } from './towerRules.js?v=20261203-2';
import { emptyDex, normalizeDex } from './dex.js?v=20261203-2';
import { normProfile } from './profile.js?v=20261203-2';
=======
import { ROSTER_MAX, defaultTower, normalizeTower } from './towerRules.js?v=20261126-6';
import { emptyDex, normalizeDex } from './dex.js?v=20261126-6';
import { normProfile } from './profile.js?v=20261126-6';
>>>>>>> 3bb4b792f635112694a339b6e0d287fa35bf6fe6
const KEY = 'barcodeSummoner_v1';
const SCHEMA = 1;
export { ROSTER_MAX };   // タワーの仲間の最大数
const defaults = () => ({
  schema: SCHEMA,
  stock: [],      // { jan:'13桁', nick:'ニックネーム', date:'2026-11-02' }
  fav: [],        // お気に入り（最大10体）のJANコード
  options: { bgm: 50, se: 70, tempo: 'normal', fx: true, showFoeNick: true, autoSpeed: 'normal', storyAuto: false },   // autoSpeed：物語のオートの待ち時間（fast／normal／slow）。storyAuto：オートを入れたままにするか
  tower: defaultTower(),   // 中身と、仲間のルールは js/towerRules.js
  dex: emptyDex(),   // 図鑑の記録。中身は js/dex.js
  tutorial: { done: [] },   // 見終わった幕（'act1' など）
  profile: { name: '', portrait: 1 },   // プレイヤーの名前（空欄＝「ボク」）と立ち絵（1〜4）。中身は js/profile.js
});
let state = defaults();
let volatile = false;

const validItem = it => it && typeof it.jan === 'string' && /^\d{13}$/.test(it.jan);
function migrate(o) {
  const d = defaults();
  if (!o || typeof o !== 'object') return d;
  return {
    ...d, ...o, schema: SCHEMA,
    options: { ...d.options, ...(o.options || {}) },
    stock: Array.isArray(o.stock) ? o.stock.filter(validItem).map(it => ({ jan: it.jan, nick: String(it.nick || '').slice(0, 10), date: String(it.date || '') })) : [],
    tower: normalizeTower(o.tower),
    dex: normalizeDex(o.dex),
    tutorial: { done: Array.isArray(o.tutorial && o.tutorial.done) ? o.tutorial.done.filter(x => typeof x === 'string').slice(0, 20) : [] },
    profile: normProfile(o.profile),
    fav: Array.isArray(o.fav) ? o.fav.filter(j => /^\d{13}$/.test(j)).slice(0, 10) : [],
  };
}
export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = migrate(JSON.parse(raw));
  } catch (e) { volatile = true; state = defaults(); }
  return state;
}
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
  catch (e) { volatile = true; return false; }
}
export const get = () => state;
export const isVolatile = () => volatile;
export function update(fn) { fn(state); return save(); }
export const exportText = () => JSON.stringify(state, null, 1);
export function importText(text) {
  const o = JSON.parse(text);
  if (!o || typeof o !== 'object' || !Array.isArray(o.stock)) throw new Error('このファイルは保存データではありません');
  if (o.schema > SCHEMA) throw new Error('新しいバージョンの保存データです。アプリを更新してください');
  state = migrate(o);
  return save();
}
export function reset() { state = defaults(); return save(); }
