# 固有モンスター管理表（Excel）を作る。1枚に、固有モンスターの情報を、すべてまとめる（ほかの資料を見に行かなくてよい）。
# 使い方：python3 tests/build_unique_master.py 前の管理表.xlsx 出力.xlsx
#   ・前の管理表（IDごとの、13桁コード・大きさ・召喚用ステータス）の入力は、引き継ぐ。
#   ・タワー用の技・ステータスは、いまの data/uniques.json から入れる。ストーリー用・召喚用は、空欄（ストーリー用は、空欄の項目が、タワー用と同じになる）
import json, sys, os, openpyxl
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from import_uniques import SKILLS, EL_JA
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter as L

SIZES = ['特大', '大', '中', '小', '極小']
Y = PatternFill('solid', fgColor='FFF2A8'); G = PatternFill('solid', fgColor='E3E3E3'); HF = Font(bold=True, color='FFFFFF')
COL = {'共通': '1F4E79', 'タワー': '7A4B1F', 'ストーリー': '6B2E6B', '召喚': '2E6B3A', 'チェック': '6E6E6E'}
MULT = '=IF({c}="",1,IFERROR(INDEX({{1,0.9,0.75,0.6,0.5}},MATCH({c},{{"特大","大","中","小","極小"}},0)),1))'
CODE_CHECK = ('=IF({c}="","",IF(NOT(ISNUMBER(--{c})),"数字だけで入力",IF(LEN({c})<>13,"13桁で入力",'
              'IF(MOD(10-MOD(SUMPRODUCT(--MID({c},{{1,3,5,7,9,11}},1))+3*SUMPRODUCT(--MID({c},{{2,4,6,8,10,12}},1)),10),10)=--MID({c},13,1),'
              '"NG：13桁目が合っている（正規の商品と重なるおそれ）","OK（正規の商品と重ならない）"))))')
ST = ['HP', '攻撃', '魔攻', '速さ', '物耐', '魔耐']

def main():
    old_path, out = sys.argv[1], sys.argv[2]
    ow = openpyxl.load_workbook(old_path, data_only=True)
    ws0 = ow['固有モンスター']; rows0 = list(ws0.iter_rows(values_only=True)); H0 = {h: i for i, h in enumerate(rows0[0]) if h}
    old = {r[H0['ID']]: r for r in rows0[1:] if r[H0['ID']] is not None}
    U = {m['id']: m for m in json.load(open('data/uniques.json', encoding='utf8'))['monsters']}
    S = json.load(open('data/skills.json', encoding='utf8'))['skills']
    T = json.load(open('data/tower.json', encoding='utf8'))['stages']
    idmap = {int(k): v for k, v in json.load(open('data/unique_id_map.json', encoding='utf8')).items()}
    floors = {}
    for s in T:
        for tm in s['teams']:
            for x in tm:
                if x.startswith('M'): floors.setdefault(int(x[1:]), set()).add(s['stage'])
    wb = openpyxl.Workbook(); ws = wb.active; ws.title = '使い方'
    for i, t in enumerate([
        '固有モンスター管理表（固有モンスターの情報は、このファイル1枚で、すべて決まります）',
        '',
        '・黄色いセルが、記入するところです。グレーは、自動で入る（または、触らない）ところです。1体＝1行。',
        '・IDは、図鑑の番号。同じ個体（シルバーフェンリル・鬼）は、画像・図鑑が共通（画像IDが同じ）。IDが違う行は、ステータスや技だけが違う別の姿です。',
        '・大きさ：特大1.0／大0.9／中0.75／小0.6／極小0.5（バトルの絵だけ）。空欄は特大。画像IDが同じ行は、共通の行に合わせます。',
        '・固有技：名前は、「固有技の一覧」シートから選びます。効果の文章は、そのシートに出ます（効果のコードは、プログラム側にあります。新しい固有技・効果の変更は、依頼が必要です）。',
        '   属性・種別は、この表に書きます。威力は、場面ごとに書けます。',
        '・場面は3つ：タワー用（基本）／ストーリー用／召喚用（仲間になるとき）。それぞれ、技A・技B・固有技の威力・ステータス6項目を、別々に指定できます。',
        '   ストーリー用：空欄の項目は、タワー用と同じになります（変えたい項目だけ書く）。',
        '   召喚用：技A・技B・固有技の威力の空欄は、タワー用と同じ。ステータス6項目は、すべて入ったときだけ召喚できます（一部だけ入れると、取り込みでエラー）。',
        '   タワー用は、必ず全部入れます（空欄だと、その行は、取り込まれません）。',
        '・技A・技Bは、「技一覧」シートの名前を選びます（プルダウン。打ち間違いの防止）。技の威力などの変更は、技一覧のもとのデータ（skills.json）で行います。',
        '・13桁の固有コード：入力すると、そのコードで仲間になります（召喚用のステータスが入っているときだけ）。13桁目（確認用の数字）が「合わない」番号にしてあります。',
        '   ふつうの入力では弾かれる番号なので、正規の商品のバーコードと重なりません。コードは、tests/make_unique_codes.py が乱数で作ります（空欄の行にだけ）。',
        '   ゲームのデータには、コードそのものは入りません（ハッシュ値だけ）。このファイルが控えです。GitHubには、上げないでください。',
        '・警告する階（数字。空欄は、確認なし）：召喚する前に、タワーのクリア済みの階がこの数字より低いと、「いま召喚すると、難易度が下がるおそれがあります。本当に召喚しますか？」と確認が出ます。モンスターの名前や条件は、出ません。召喚できる個体だけ。',
        '・チェックの列（自動）：技の名前が正しいか／コードが使える番号か／タワーで登場する階層。',
        '・記入したら、このファイルを送ってください。取り込み：python3 tests/import_uniques.py 固有モンスター管理表.xlsx data',
        '・「通常モンスター」シート：No0〜99の大きさ。「ID対応表」シート：以前のID（M901など）と新しいIDの対応。'], 1):
        ws.cell(i, 1, t)
    ws['A1'].font = Font(bold=True, size=13); ws.column_dimensions['A'].width = 130
    # 技一覧
    wk = wb.create_sheet('技一覧')
    wk.append(['No', '名前', '属性', '種別', '威力', '効果の文章'])
    for i, s in enumerate(S): wk.append([i, s['name'], EL_JA[s['el']], '物理' if s['type'] == 'phys' else '魔法', s['power'], (s.get('text') or '').replace('\n', ' ／ ')])
    # 100技のあとに、固有技の名前も並べる（技A・技Bに、他の固有モンスターの固有技も使えるように）
    for j, nm in enumerate(sorted(SKILLS)): wk.cell(102 + j, 1, '固有'); wk.cell(102 + j, 2, nm)
    NSK = 101 + len(SKILLS)
    for c, w in enumerate([6, 26, 6, 6, 6, 90], 1): wk.column_dimensions[L(c)].width = w
    # 固有技の一覧
    wu = wb.create_sheet('固有技の一覧')
    wu.append(['固有技', '効果の文章（コードと対応。変更は依頼が必要）', '使っているモンスター'])
    users = {}
    for r in old.values():
        m = U.get(idmap_rev := None) if False else None
    new2old = {v: k for k, v in idmap.items()}
    uniq_names = {}
    for rid in old:
        m = U.get(rid)
        if m: uniq_names.setdefault(m['unique']['name'], []).append(m['name'])
    for nm in sorted(SKILLS): 
        wu.append([nm, SKILLS[nm][0].replace('\n', ' ／ '), '、'.join(dict.fromkeys(uniq_names.get(nm, [])))])
    for c, w in enumerate([30, 120, 40], 1): wu.column_dimensions[L(c)].width = w
    # 固有モンスター
    w2 = wb.create_sheet('固有モンスター', 1)
    common = ['ID', '名前', '属性', '画像ID（共通）', '大きさ（記入）', '倍率', '説明', '固有技', '固有技の属性', '固有技の種別']
    sc = lambda ja: [f'{ja}：技A', f'{ja}：技B', f'{ja}：固有技の威力'] + [f'{ja}：{k}' for k in ST]
    hdr = common + sc('タワー') + sc('ストーリー') + sc('召喚') + ['13桁の固有コード', '警告する階', '技名チェック', 'コード検査', '登場する階層（タワー）', 'メモ']
    w2.append(hdr); H = {h: i + 1 for i, h in enumerate(hdr)}
    ids = sorted(old, key=lambda i: (i >= 900, i))
    rowof = {rid: i for i, rid in enumerate(ids, 2)}
    for i, rid in enumerate(ids, 2):
        o = old[rid]; m = U.get(rid)
        name, el_ja, img = o[H0['名前']], o[H0['属性']], o[H0['画像ID（共通）']]
        own = img == rid
        size = o[H0['大きさ（記入）']] if own else f'=E{rowof[img]}'
        fl = ','.join(str(x) for x in sorted(floors.get(rid, []))) or '（登場しない）'
        if m:
            nm = lambda e: S[e]['name'] if isinstance(e, int) else e['name']   # 技A・技Bに、他の固有モンスターの固有技を使っている行は、技の番号ではなく、技のデータが入っている
            tw = [nm(m['skills'][0]), nm(m['skills'][1]), m['unique']['power'], m['stats']['hp'], m['stats']['atk'], m['stats']['mat'], m['stats']['spd'], m['res']['phys'], m['res']['mag']]
            sk = [m['unique']['name'], EL_JA[m['unique']['el']], '物理' if m['unique']['type'] == 'phys' else '魔法']; desc = m['desc']
            memo = '' if own else f'画像・図鑑は {img} と共通。大きさも {img} の行に合わせる（ステータス・技は別）'
        else:
            tw = [None] * 9; sk = [o[H0['固有技']] if '固有技' in H0 else None, None, None]; desc = ''
            memo = '固有技・タワー用が未入力（入力するまで、取り込まない）'
        # 召喚用：前の管理表の入力を引き継ぐ（前は6項目：HP・攻撃・魔攻・速さ・物耐・魔耐）
        al = [o[H0[f'召喚：{k}']] if f'召喚：{k}' in H0 else None for k in ST]
        code = o[H0['13桁の固有コード']]
        row = [rid, name, el_ja, img, size, None, desc] + sk + tw + [None] * 9 + [None, None, None] + al + [code, None, None, None, fl, memo]
        # 召喚用は、技A・技B・威力の3つのあとに、ステータス6項目
        row = row[:len(common) + 9] + [None] * 9 + [None, None, None] + al + row[len(common) + 9 + 9 + 3 + 6:]
        w2.append(row)
        w2.cell(i, H['倍率'], MULT.format(c=f'E{i}'))
        w2.cell(i, H['技名チェック'], f'=IF(K{i}="","",IF(AND(COUNTIF(技一覧!$B$2:$B${NSK},K{i})>0,COUNTIF(技一覧!$B$2:$B${NSK},L{i})>0),"OK","技名を確認"))')
        cc = L(H['13桁の固有コード']); w2.cell(i, H['コード検査'], CODE_CHECK.format(c=f'{cc}{i}'))
        w2.cell(i, H['13桁の固有コード']).number_format = '@'
    n = w2.max_row
    for c in range(1, len(hdr) + 1):
        x = w2.cell(1, c); x.font = HF; x.alignment = Alignment(horizontal='center', wrap_text=True, vertical='center')
        h = hdr[c - 1]; grp = 'タワー' if h.startswith('タワー') else 'ストーリー' if h.startswith('ストーリー') else '召喚' if h.startswith('召喚') else 'チェック' if h in ('技名チェック', 'コード検査', '登場する階層（タワー）', 'メモ') else '共通'
        x.fill = PatternFill('solid', fgColor=COL[grp])
        for r in range(2, n + 1):
            cell = w2.cell(r, c)
            if h in ('倍率', '技名チェック', 'コード検査', '登場する階層（タワー）', 'メモ'): cell.fill = G
            elif h in ('ID', '名前', '画像ID（共通）'): cell.fill = G
            else: cell.fill = Y
    for r in range(2, n + 1):
        if w2.cell(r, H['画像ID（共通）']).value != w2.cell(r, 1).value: w2.cell(r, H['大きさ（記入）']).fill = G
    w2.row_dimensions[1].height = 34
    def dv(formula, col):
        d = DataValidation(type='list', formula1=formula, allow_blank=True); w2.add_data_validation(d)
        for r in range(2, n + 1): d.add(f'{L(H[col])}{r}')
    for ja in ('タワー', 'ストーリー', '召喚'):
        for k in ('技A', '技B'): dv(f'技一覧!$B$2:$B${NSK}', f'{ja}：{k}')
    dv('"' + ','.join(SIZES) + '"', '大きさ（記入）')
    dv('"火,風,土,水,光,闇"', '固有技の属性'); dv('"物理,魔法"', '固有技の種別'); dv(f'固有技の一覧!$A$2:$A${len(SKILLS) + 1}', '固有技')
    widths = {'ID': 6, '名前': 22, '属性': 6, '画像ID（共通）': 9, '大きさ（記入）': 10, '倍率': 6, '説明': 24, '固有技': 26, '固有技の属性': 8, '固有技の種別': 8, '13桁の固有コード': 18, '警告する階': 10, '技名チェック': 10, 'コード検査': 24, '登場する階層（タワー）': 20, 'メモ': 40}
    for h, c in H.items(): w2.column_dimensions[L(c)].width = widths.get(h, 16 if h.endswith('技A') or h.endswith('技B') else 8)
    w2.freeze_panes = 'C2'
    # 通常モンスター・ID対応表（前の管理表から、そのまま）
    for nm in ('通常モンスター(0-99)', 'ID対応表（旧→新）'):
        src = ow[nm]; dst = wb.create_sheet(nm)
        for r in src.iter_rows(values_only=True): dst.append(list(r))
        for c in range(1, src.max_column + 1): dst.cell(1, c).fill = PatternFill('solid', fgColor='1F4E79'); dst.cell(1, c).font = HF
        for c in range(1, src.max_column + 1): dst.column_dimensions[L(c)].width = src.column_dimensions[L(c)].width or 14
    d = DataValidation(type='list', formula1='"' + ','.join(SIZES) + '"', allow_blank=True); wb['通常モンスター(0-99)'].add_data_validation(d)
    wn = wb['通常モンスター(0-99)']
    for r in range(2, wn.max_row + 1): d.add(f'E{r}'); wn.cell(r, 5).fill = Y; wn.cell(r, 6, MULT.format(c=f'E{r}'))
    wb.save(out); print('作りました →', out, f'（固有 {len(ids)} 行）')

if __name__ == '__main__': main()
