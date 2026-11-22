// 固有モンスター（番号100以上。バーコードでは決まらない、決まったステータスの個体）を、戦える形（プロフィール）にする。
// いまは「敵として出るとき」のステータスだけ（uniques.json の stats）。仲間にするときのステータスと召喚のコードは、決まってから足す。
// 書き方：'M101'／'101'／'101:4901234567894'（コロンのあとの13桁は、いまは使わない）
import { analyze } from './core/jan.js?v=20261122-1';

const RE = /^M?(\d{3,6})(?::(\d{13}))?$/;   // 番号は3〜6桁（13桁のバーコードと、取り違えない）
export const isUniqueCode = code => { const m = RE.exec(String(code)); return !!m && +m[1] >= 100; };

export function uniqueProfile(code, data) {
  const m = RE.exec(String(code)), id = m ? +m[1] : NaN;
  const u = (data.uniques || []).find(x => x.id === id);
  if (!u) throw new Error(`固有モンスター ${code} が見つかりません`);
  const monster = { id: u.id, imageId: u.imageId ?? u.id, name: u.name, el: u.el, init: { ...u.stats }, res: { ...u.res }, unique: u.unique, desc: u.desc || '', image: u.image };
  const slots = [
    { slot: 0, kind: 'A', ...data.skills[u.skills[0]] },
    { slot: 1, kind: 'B', ...data.skills[u.skills[1]] },
    { slot: 2, kind: 'U', ...u.unique },
  ];
  return { jan: String(code), speciesId: u.id, isUnique: true, monster, stats: { ...u.stats }, res: { ...u.res }, slots };
}

// 13桁のバーコードも、固有モンスターの指定も、読める
export const analyzeAny = (code, data) => (isUniqueCode(code) ? uniqueProfile(code, data) : analyze(code, data));
