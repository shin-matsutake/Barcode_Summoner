// 固有モンスター（番号100以上）を、戦える形（プロフィール）にする。
//   タワーの敵として出るとき：'M101'／'101'／'101:4901234567894' の書き方 → タワー用の設定（技A・技B・固有技の威力・ステータス）。'M101@story' → ストーリー用（空欄の項目は、タワー用と同じ）、'M101@ally' → 召喚用（味方になる時の設定。物語で、味方として使うとき）
//   仲間として召喚するとき：13桁の固有コード → ally（召喚用）の設定。uniques.json には、コードそのものではなく、ハッシュ値（codeHash）だけが入っている。ally と codeHash が両方入っている個体だけ
// 同じ個体の別の姿（シルバーフェンリル・鬼）は、imageId（＝図鑑・画像のID）が共通で、ステータスだけが違う。
<<<<<<< HEAD
import { analyze } from './core/jan.js?v=20261203-2';
import { sha256Hex } from './sha256.js?v=20261203-2';
=======
import { analyze } from './core/jan.js?v=20261126-6';
import { sha256Hex } from './sha256.js?v=20261126-6';
>>>>>>> 3bb4b792f635112694a339b6e0d287fa35bf6fe6

export const CODE_SALT = 'barcode-summoner:unique:';   // 13桁コードの、ハッシュ値を作るときの固定の文字列（tests/import_uniques.py と同じ）
export const codeHash = code => sha256Hex(CODE_SALT + String(code));
const hashMemo = new Map();   // 同じ番号を、何度も計算しない（ストックの一覧など、何度も読むため）
const hashOf = code => { let h = hashMemo.get(code); if (!h) { h = codeHash(code); if (hashMemo.size > 500) hashMemo.clear(); hashMemo.set(code, h); } return h; };

const RE = /^M?(\d{3,6})(?:@(tower|story|ally))?(?::(\d{13}))?$/;   // 番号は3〜6桁（13桁のバーコードと、取り違えない）。@story＝ストーリー用の設定、@ally＝召喚用（味方になる時）の設定
export const isUniqueCode = code => { const m = RE.exec(String(code)); return !!m && +m[1] >= 100; };

// 場面ごとの設定（技A・技B・固有技の威力・ステータス）。scene：'tower'（基本）／'story'／'ally'（召喚）。なければ null
const sceneOf = (u, scene) => scene === 'tower'
  ? (u.noTower ? null : { skills: u.skills, power: u.unique.power, stats: u.stats, res: u.res })   // noTower：召喚用だけで、タワーの敵には使わない個体
  : (u[scene] ? { skills: u[scene].skills || u.skills, power: u[scene].power ?? u.unique.power, stats: u[scene].stats, res: u[scene].res } : null);

// 技A・技B：技一覧の番号、または、他の固有モンスターの固有技（定義が、そのまま入っている）
const skillOf = (e, data) => (typeof e === 'number' ? data.skills[e] : e);

function build(u, data, scene, code) {
  const sc = sceneOf(u, scene); if (!sc) return null;
  const unique = { ...u.unique, power: sc.power };
  const monster = { id: u.id, imageId: u.imageId ?? u.id, name: u.name, el: u.el, size: u.size, init: { ...sc.stats }, res: { ...sc.res }, unique, desc: u.desc || '', image: u.image };
  const slots = [
    { slot: 0, kind: 'A', ...skillOf(sc.skills[0], data) },
    { slot: 1, kind: 'B', ...skillOf(sc.skills[1], data) },
    { slot: 2, kind: 'U', ...unique },
  ];
  return { jan: String(code), speciesId: u.imageId ?? u.id, uniqueId: u.id, isUnique: true, isAlly: scene === 'ally', scene, monster, stats: { ...sc.stats }, res: { ...sc.res }, slots };
}

// 'M101'（タワー）／'M101@story'（ストーリー）から、敵（または、ストーリーの登場）
export function uniqueProfile(code, data) {
  const m = RE.exec(String(code)), id = m ? +m[1] : NaN, scene = (m && m[2]) || 'tower';
  const u = (data.uniques || []).find(x => x.id === id);
  if (!u) throw new Error(`固有モンスター ${code} が見つかりません`);
  const p = build(u, data, scene, code);
  if (!p) throw new Error(`固有モンスター ${code} の ${scene} 用の設定がありません`);
  return p;
}
// 13桁の固有コードから、仲間（召喚用の設定）。なければ null
// 13桁の固有コードに合う個体のデータ（uniques.json の1件）。合わなければ null
export function uniqueEntryByCode(code, data) {
  if (!/^\d{13}$/.test(String(code))) return null;
  const h = hashOf(String(code));
  return (data.uniques || []).find(x => x.codeHash === h && x.ally) || null;
}
export const isUniqueAllyCode = (code, data) => !!uniqueEntryByCode(code, data);   // 13桁目の確認用の数字が合わなくても、通してよい番号か
export function uniqueByCode(code, data) {
  const u = uniqueEntryByCode(code, data);
  return u ? build(u, data, 'ally', code) : null;
}

// 13桁のバーコード・13桁の固有コード・固有モンスターの指定（M101）のどれでも、読める
export const analyzeAny = (code, data) => (isUniqueCode(code) ? uniqueProfile(code, data) : uniqueByCode(code, data) || analyze(code, data));
