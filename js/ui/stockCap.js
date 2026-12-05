// ストックの上限（30体）。上限は、ここだけで決める
export const STOCK_MAX = 30;
export const stockFull = st => st.stock.length >= STOCK_MAX;

// 「仲間に加えて戦う」の予約（saveOnStart）の数も、ふくめて、あと何体入るか
export function stockRoom(ctx, items = [], self = null) {
  const st = ctx.store.get();
  const pending = items.filter(x => x && x !== self && x.saveOnStart && !st.stock.some(s => s.jan === x.jan)).length;
  return STOCK_MAX - st.stock.length - pending;
}

// 持ち込みを選んだときの、確認の文と、ボタン（満員なら、「仲間に加えて戦う」は出さない）
export const joinNote = (ctx, items, self) => (stockRoom(ctx, items, self) > 0 ? '' : `\n\nストックがいっぱいです（${STOCK_MAX}体）。仲間には加えられません。`);
export function joinButtons(ctx, items, self) {
  const b = [{ label: 'やめる', value: 'x' }, { label: 'この子で戦う', value: 'once', primary: stockRoom(ctx, items, self) <= 0 }];
  if (stockRoom(ctx, items, self) > 0) b.push({ label: '仲間に加えて戦う', value: 'save', primary: true });
  return b;
}
