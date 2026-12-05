// 固有モンスターの召喚前の確認：タワーの進みが、管理表の「警告する階」に届いていないとき、1回だけ聞く
// （ネタバレ防止のため、名前も条件も出さない。文は、全モンスター共通）
<<<<<<< HEAD
import { dialog } from './dialog.js?v=20261203-2';
import { uniqueEntryByCode } from '../unique.js?v=20261203-2';
=======
import { dialog } from './dialog.js?v=20261126-6';
import { uniqueEntryByCode } from '../unique.js?v=20261126-6';
>>>>>>> 3bb4b792f635112694a339b6e0d287fa35bf6fe6

export const EARLY_TEXT = 'いま召喚すると、物語やタワーの難易度が下がるおそれがあります。\n本当に召喚しますか？';

// 警告が要るか（画面を持たない判定。tests/uniques.test.mjs でテストする）
export function needsEarlyWarning(jan, data, cleared) {
  const u = uniqueEntryByCode(jan, data);
  const f = u && Number(u.warnFloor);
  return !!(f > 0 && (Number(cleared) || 0) < f);
}

// 召喚してよければ true
export async function confirmEarlySummon(ctx, jan) {
  if (!needsEarlyWarning(jan, ctx.data, ctx.store.get().tower.cleared)) return true;
  const c = await dialog({ title: '確認', text: EARLY_TEXT, buttons: [{ label: 'やめる', value: 'no' }, { label: 'それでも召喚する', value: 'yes' }] });
  return c === 'yes';
}
