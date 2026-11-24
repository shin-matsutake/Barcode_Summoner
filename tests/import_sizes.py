# 通常モンスター（No0〜99）の「大きさ」を、管理表の「通常モンスター(0-99)」シートから、data/monsters.json に入れる
# 使い方：python3 tests/import_sizes.py 固有モンスター管理表.xlsx data
# 大きさ：特大／大／中／小／極小（空欄＝特大。データには入れない）。倍率は、ゲーム側（js/ui/portrait.js の SIZE_SCALE）。
import json, sys, openpyxl
OK = ('特大', '大', '中', '小', '極小')
xl, out = sys.argv[1], sys.argv[2]
ws = openpyxl.load_workbook(xl, data_only=True)['通常モンスター(0-99)']
size = {}
for r in list(ws.iter_rows(values_only=True))[1:]:
    if r[0] is None: continue
    if r[4] not in (None, '') and r[4] not in OK: raise SystemExit(f'No{r[0]}：大きさ「{r[4]}」は、特大／大／中／小／極小のどれかにしてください')
    size[int(r[0])] = r[4] or None
d = json.load(open(f'{out}/monsters.json', encoding='utf8'))
n = 0
for m in d['monsters']:
    s = size.get(m['id'])
    if s: m['size'] = s; n += 1
    else: m.pop('size', None)
json.dump(d, open(f'{out}/monsters.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print(f'通常モンスター {len(d["monsters"])} 体のうち、{n} 体に大きさを入れました（空欄は、特大）')
