#!/usr/bin/env python3
"""管理表（Excel）1枚で、モンスター・共通技・固有モンスター・タワーを、まとめて管理する。台本（ストーリー）と、図鑑の説明文は、別（import_story.py／data/dex.json）。

使い方（プロジェクトの一番上のフォルダで）
  python3 tests/master.py export 管理表.xlsx [--no-rate]   # いまのゲームのデータ（data/）から、管理表を作る（初回・作り直し用。上書きはしない）。--no-rate＝敵の強さを測らない（一覧は、空になる）
  python3 tests/master.py import 管理表.xlsx [--dry-run] [--bump] [--rate]
        # 管理表 → data/ 。まず、お試しの場所に取り込んで、いまのデータとの違いを見せる。--dry-run なら、ここで止める（何も書き込まない）
        # --bump … 違いがあったら、data/version.json の番号を1つ上げる（端末に古いデータが残らないように）
        # --rate … タワーの敵の強さを測って、タワーのシートに書く（時間がかかる）
  python3 tests/master.py refresh 管理表.xlsx             # 管理表の「敵の一覧(自動)」「確認(自動)」を、いまの内容で書き直す（敵の強さを測るので、20秒ほどかかる）\n  python3 tests/master.py check                            # 往復の確認：data/ → 管理表 → data/ で、同じになるか（変わったら、道具のバグ）

中身は、これまでの取り込みの道具（import_xlsx／import_uniques／import_sizes／tower_xlsx）をそのまま使っている。
13桁の固有コードは、管理表にだけ入れる（GitHubに上げない）。ゲームのデータには、照合用の値だけが入る。
「照合値（自動）」の列：いまのゲームで使っているコードの照合値。控えのコードがなくても、これがあれば、コードは使えるまま引き継がれる。
"""
import json, os, re, shutil, subprocess, sys, tempfile
from copy import copy
import openpyxl
from openpyxl.styles import Alignment, Font, PatternFill

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from import_uniques import EL_JA   # noqa: E402
from rebuild_effects import same_effects   # noqa: E402

JA_EL = {v: k for k, v in EL_JA.items()}
TY_JA = {'phys': '物理', 'mag': '魔法'}
ST = ['HP', '攻撃', '魔攻', '速さ', '物耐', '魔耐']
S_MON, S_SKL, S_UNI = 'モンスター', '共通技', '固有モンスター'
<<<<<<< Updated upstream
UNI_SHEETS = [S_UNI, '通常モンスター(0-99)', '技一覧', '固有技の一覧', 'ID対応表（旧→新）']
=======
S_SIZE, S_IDMAP = '通常モンスター(0-99)', 'ID対応表（旧→新）'   # 古い形の管理表にだけある。新しい形では、取り込みのときに、道具が作る
HIDDEN = ['技一覧', '固有技の一覧']   # 隠しシート：固有モンスターの入力欄の、プルダウンの元
UNI_SHEETS = [S_UNI, S_SIZE, '技一覧', '固有技の一覧', S_IDMAP]   # 古い形（17シート）の管理表を読むときの、元のシート
>>>>>>> Stashed changes
TOWER_SHEETS = ['ステージ', '敵チーム', '固有モンスター(準備中)', '強さの目安', '確認(自動)', '敵の一覧(自動)']
RENAME = {'固有：使い方': '使い方', 'タワー：使い方': '使い方'}   # 管理表の中の名前 → 元のExcelでの名前
HASH_COL = '照合値（自動）'
JSONS = ['monsters', 'skills', 'uniques', 'tower']
<<<<<<< Updated upstream
=======
S_FLOOR = '階層ごとの敵（自動）'
VISIBLE = ['使い方', S_MON, S_SKL, S_UNI, 'ステージ', '敵チーム', '強さの目安', S_FLOOR]   # 見えるシート（隠しシートは HIDDEN）
>>>>>>> Stashed changes
HEAD = PatternFill('solid', fgColor='1F4E79'); HF = Font(bold=True, color='FFFFFF'); GRAY = PatternFill('solid', fgColor='E3E3E3')


def jload(path): return json.load(open(path, encoding='utf8'))
def open_book(path, **kw):
    try: return openpyxl.load_workbook(path, **kw)
    except Exception as e:
        if 'zip' in str(e).lower() or 'encrypt' in str(e).lower() or 'password' in str(e).lower() or type(e).__name__ in ('InvalidFileException', 'BadZipFile'):
            sys.exit(f'{path} を開けませんでした。パスワードがかかっているようです。パスワードなしのコピーを作って、そちらを使ってください（パスワードは、書かないでください）。')
        raise


def copy_sheet(src, wb, name):
    """別のブックの、シートを、まるごと写す（値・式・見た目・列幅・入力規則・固定行）"""
    dst = wb.create_sheet(name)
    for row in src.iter_rows():
        for c in row:
            d = dst.cell(row=c.row, column=c.column, value=c.value)
            if c.has_style:
                d.font = copy(c.font); d.fill = copy(c.fill); d.border = copy(c.border)
                d.alignment = copy(c.alignment); d.number_format = c.number_format; d.protection = copy(c.protection)
    for k, dim in src.column_dimensions.items():
        dst.column_dimensions[k].width = dim.width; dst.column_dimensions[k].hidden = dim.hidden
    for k, dim in src.row_dimensions.items():
        if dim.height: dst.row_dimensions[k].height = dim.height
    for m in src.merged_cells.ranges: dst.merge_cells(str(m))
    dst.freeze_panes = src.freeze_panes
    if src.data_validations:
        for dv in src.data_validations.dataValidation: dst.add_data_validation(copy(dv))
    try:
        for rng in src.conditional_formatting:
            for rule in rng.rules: dst.conditional_formatting.add(str(rng.sqref), rule)
    except Exception: pass
    if src.sheet_properties.tabColor: dst.sheet_properties.tabColor = copy(src.sheet_properties.tabColor)
    return dst


# ====================================== 書き出し（data/ → 管理表）======================================
def write_monsters(wb):
    M = jload('data/monsters.json')['monsters']
    ws = wb.create_sheet(S_MON)
<<<<<<< Updated upstream
    ws.append(['ID', '名前', '属性', '初期HP', '初期攻撃', '初期魔法攻撃', '初期SPD', '物理耐性', '魔法耐性', '固有技名', '固有技の属性', '固有技の種別', '威力', '効果文', '説明文'])
    for m in M:
        u = m['unique']
        ws.append([f"M{m['id']:03d}", m['name'], EL_JA[m['el']], m['init']['hp'], m['init']['atk'], m['init']['mat'], m['init']['spd'], m['res']['phys'], m['res']['mag'],
                   u['name'], EL_JA[u['el']], TY_JA[u['type']], u['power'], u.get('text', ''), m.get('desc', '')])
    style_head(ws, 15, [8, 22, 6, 9, 9, 11, 9, 9, 9, 22, 9, 9, 7, 60, 60])
=======
    ws.append(['ID', '名前', '属性', '初期HP', '初期攻撃', '初期魔法攻撃', '初期SPD', '物理耐性', '魔法耐性', '固有技名', '固有技の属性', '固有技の種別', '威力', '効果文', '説明文', '大きさ'])
    for m in M:
        u = m['unique']
        ws.append([f"M{m['id']:03d}", m['name'], EL_JA[m['el']], m['init']['hp'], m['init']['atk'], m['init']['mat'], m['init']['spd'], m['res']['phys'], m['res']['mag'],
                   u['name'], EL_JA[u['el']], TY_JA[u['type']], u['power'], u.get('text', ''), m.get('desc', ''), m.get('size')])
    style_head(ws, 16, [8, 22, 6, 9, 9, 11, 9, 9, 9, 22, 9, 9, 7, 60, 60, 10])
    ws.cell(1, 16).comment = None
>>>>>>> Stashed changes


def write_skills(wb):
    S = jload('data/skills.json')['skills']
    ws = wb.create_sheet(S_SKL)
    ws.append(['ID', '技名', '属性', '種別', '威力', '効果文', '説明文'])
    for i, s in enumerate(S):
        ws.append([f'W{i + 1:03d}', s['name'], EL_JA[s['el']], TY_JA[s['type']], s['power'], s.get('text', ''), s.get('desc', '')])
    style_head(ws, 7, [8, 22, 6, 6, 7, 70, 50])


def style_head(ws, ncol, widths):
    for c in range(1, ncol + 1):
        x = ws.cell(1, c); x.fill = HEAD; x.font = HF; x.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
        ws.column_dimensions[openpyxl.utils.get_column_letter(c)].width = widths[c - 1]
    ws.freeze_panes = 'C2'
    for row in ws.iter_rows(min_row=2):
        for c in row: c.alignment = Alignment(vertical='top', wrap_text=True)


def build_unique_book(tmp):
    """固有モンスター管理表を、いまの data/ から作る（build_unique_master.py を使い、場面ごとの値・警告する階・照合値を、あとから全部入れる）"""
    U = jload('data/uniques.json')['monsters']; M = jload('data/monsters.json')['monsters']; S = jload('data/skills.json')['skills']
    idmap = jload('data/unique_id_map.json')
    old = openpyxl.Workbook(); w = old.active; w.title = S_UNI
    w.append(['ID', '名前', '属性', '画像ID（共通）', '大きさ（記入）', '固有技'] + [f'召喚：{k}' for k in ST] + ['13桁の固有コード'])
    for m in sorted(U, key=lambda x: x['id']):
        own = m['imageId'] == m['id']; al = m.get('ally') or {}
        vals = [None] * 6
        if al: vals = [al['stats']['hp'], al['stats']['atk'], al['stats']['mat'], al['stats']['spd'], al['res']['phys'], al['res']['mag']]
        w.append([m['id'], m['name'], EL_JA[m['el']], m['imageId'], (m.get('size') if own else None), m['unique']['name']] + vals + [None])
    n = old.create_sheet('通常モンスター(0-99)'); n.append(['No', '名前', '属性', '画像', '大きさ（記入）', '倍率'])
    for m in M: n.append([m['id'], m['name'], EL_JA[m['el']], m['image'].split('/')[-1], m.get('size'), None])
    d = old.create_sheet('ID対応表（旧→新）'); d.append(['旧ID', '新ID'])
    for k, v in idmap.items(): d.append([int(k), v])
    p_old = os.path.join(tmp, 'old.xlsx'); old.save(p_old)
    p_new = os.path.join(tmp, 'uniq.xlsx')
    subprocess.run([sys.executable, os.path.join(HERE, 'build_unique_master.py'), p_old, p_new], check=True, cwd=ROOT, stdout=subprocess.DEVNULL)
    wb = openpyxl.load_workbook(p_new); ws = wb[S_UNI]
    H = {c.value: c.column for c in ws[1] if c.value}
    nm = lambda e: S[e]['name'] if isinstance(e, int) else e['name']
    hc = len(H) + 1; ws.cell(1, hc, HASH_COL); ws.cell(1, hc).fill = PatternFill('solid', fgColor='6E6E6E'); ws.cell(1, hc).font = HF
    ws.cell(1, hc).alignment = Alignment(horizontal='center', vertical='center', wrap_text=True); ws.column_dimensions[openpyxl.utils.get_column_letter(hc)].width = 22
    byid = {m['id']: m for m in U}
    for r in range(2, ws.max_row + 1):
        m = byid.get(ws.cell(r, H['ID']).value)
        if not m: continue
<<<<<<< Updated upstream
        if m.get('noTower'):   # タワーに出ない個体（召喚用だけ）は、タワー用を空欄にする（空欄＝タワーには出ない）
            for k in ['技A', '技B', '固有技の威力'] + ST: ws.cell(r, H[f'タワー：{k}']).value = None
        for ja, key in (('ストーリー', 'story'), ('召喚', 'ally')):
            sc = m.get(key)
            if not sc: continue
            ws.cell(r, H[f'{ja}：技A'], nm(sc['skills'][0])); ws.cell(r, H[f'{ja}：技B'], nm(sc['skills'][1])); ws.cell(r, H[f'{ja}：固有技の威力'], sc['power'])
            for k, v in zip(ST, [sc['stats']['hp'], sc['stats']['atk'], sc['stats']['mat'], sc['stats']['spd'], sc['res']['phys'], sc['res']['mag']]): ws.cell(r, H[f'{ja}：{k}'], v)
        if m.get('warnFloor'): ws.cell(r, H['警告する階'], m['warnFloor'])
        if m.get('codeHash'):
            c = ws.cell(r, hc, m['codeHash']); c.number_format = '@'; c.fill = GRAY
=======
        base = None if m.get('noTower') else [nm(m['skills'][0]), nm(m['skills'][1]), m['unique']['power'], m['stats']['hp'], m['stats']['atk'], m['stats']['mat'], m['stats']['spd'], m['res']['phys'], m['res']['mag']]
        if base is None:   # タワーに出ない個体（召喚用だけ）は、タワー用を空欄にする（空欄＝タワーには出ない）
            for k in ['技A', '技B', '固有技の威力'] + ST: ws.cell(r, H[f'タワー：{k}']).value = None
        # ストーリー用・召喚用：すべての項目を書く（調整のとき、実際の値が、そのまま見えるように）。タワー用と違うセルは、色がつく（あとで）
        #   取り込みの道具は、空欄を「タワー用と同じ」として読むので、空欄にしても、動く
        for ja, key in (('ストーリー', 'story'), ('召喚', 'ally')):
            sc = m.get(key)
            if not sc: continue
            vals = [nm(sc['skills'][0]), nm(sc['skills'][1]), sc['power'], sc['stats']['hp'], sc['stats']['atk'], sc['stats']['mat'], sc['stats']['spd'], sc['res']['phys'], sc['res']['mag']]
            for idx, (k, v) in enumerate(zip(['技A', '技B', '固有技の威力'] + ST, vals)):
                ws.cell(r, H[f'{ja}：{k}']).value = v
        if m.get('warnFloor'): ws.cell(r, H['警告する階'], m['warnFloor'])
        if m.get('codeHash'):
            c = ws.cell(r, hc, m['codeHash']); c.number_format = '@'; c.fill = GRAY
    # ストーリー用・召喚用で、タワー用と違うセルに、色をつける（意図した違いが見え、直し忘れも見つけやすい）
    from openpyxl.formatting.rule import FormulaRule
    from openpyxl.utils import get_column_letter as L
    orange = PatternFill('solid', bgColor='F8CBAD', fgColor='F8CBAD')
    for ja in ('ストーリー', '召喚'):
        for k in ['技A', '技B', '固有技の威力'] + ST:
            sc, tc = L(H[f'{ja}：{k}']), L(H[f'タワー：{k}'])
            ws.conditional_formatting.add(f'{sc}2:{sc}{ws.max_row}', FormulaRule(formula=[f'AND({sc}2<>"",{tc}2<>"",{sc}2<>{tc}2)'], fill=orange))
>>>>>>> Stashed changes
    wb.save(p_new)
    return p_new


def write_guide(ws):
    lines = [
        ('バーコード・サモナー 管理表（1枚で、まとめて管理）', 'title'),
        ('', ''),
<<<<<<< Updated upstream
        ('■ このファイルで管理するもの（シート）', 'h'),
        ('・モンスター：通常モンスター100体（No0〜99）。能力・固有技・説明文', ''),
        ('・共通技：共通技100種。属性・威力・効果の文・説明文', ''),
        ('・固有モンスター（と、その横のシート）：固有モンスター（No100以上）。1体＝1行。場面は、タワー用／ストーリー用／召喚用。13桁のコードも、ここ', ''),
        ('   「通常モンスター(0-99)」＝通常モンスターの大きさ。「技一覧」「固有技の一覧」「ID対応表」＝参照用（直すものではない）', ''),
        ('・ステージ／敵チーム／強さの目安：タワー（階層と敵）。直すところ。タワーの使い方は、「タワー：使い方」', ''),
        ('・階層ごとの敵（自動）：階層×パターンを、1行にまとめた一覧（名前と属性。★＝固有モンスター）。まず、これを見る。', ''),
        ('・敵の一覧(自動)：階層ごとの敵の顔ぶれ（名前・属性・能力・技・個体の強さ）。確認(自動)：階層ごとの通過率と、「きびしめ／ちょうどよい／やさしめ」の判定。どちらも自動。直さない。ステージ・敵チームを直したら、python3 tests/master.py refresh 管理表.xlsx で、書き直す', ''),
        ('・別のまま：台本（ストーリー）＝import_story.py。図鑑の説明文＝data/dex.json', ''),
        ('', ''),
        ('■ 直し方（流れ）', 'h'),
        ('1. この管理表の、黄色いセルを直す（灰色は、自動。直さない）。', ''),
        ('2. python3 tests/master.py import 管理表.xlsx --dry-run　… お試し。何も書き込まず、いまのデータとの違いだけを見る。エラーは、どのシートのどの行かが出る。', ''),
        ('3. 違いが、思ったとおりなら、--dry-run を外して実行（--bump をつけると、データの版が1つ上がる）。', ''),
        ('4. npm test を実行して、全部通ることを確認する。', ''),
=======
        ('■ シート（見えるもの）', 'h'),
        ('・モンスター：通常モンスター100体（No0〜99）。能力・固有技・説明文・大きさ（特大／大／中／小／極小。空欄＝特大）', ''),
        ('・共通技：共通技100種。属性・威力・効果の文・説明文', ''),
        ('・固有モンスター：固有モンスター（No100以上）。1体＝1行。場面は、タワー用（基本）／ストーリー用／召喚用。**ストーリー用・召喚用も、全部の値を書く**（調整のとき、実際の値が見える）。**タワー用と違うセルは、オレンジ色**になる（意図した違いか、タワー用だけ直して直し忘れていないか、確認する）。空欄にすると「タワー用と同じ」として取り込まれる（召喚用のステータス6項目だけは、召喚できる個体では、必ず書く）。13桁のコードも、ここ', ''),
        ('・ステージ／敵チーム／強さの目安：タワー（階層と敵）。階層ごとの強さの目安も、ここ', ''),
        ('・階層ごとの敵（自動）：階層×パターンを、1行にまとめた一覧（敵の名前と属性・通過率・判定）。★＝固有モンスター。直さない（直すのは、ステージ・敵チーム）', ''),
        ('・別のまま：台本（ストーリー）＝python3 tests/import_story.py。図鑑の説明文＝data/dex.json', ''),
        ('■ 隠しシート（直さない）：技一覧・固有技の一覧（固有モンスターの入力欄の、プルダウンの元）', 'h'),
        ('', ''),
        ('■ 直し方（流れ）', 'h'),
        ('1. この管理表の、直したいセルを直す。「（自動）」と、隠しシートは、直さない。', ''),
        ('2. python3 tests/master.py import 管理表.xlsx --dry-run　… お試し。何も書き込まず、いまのデータとの違いだけを見る。エラーは、どのシートのどの行かが出る。', ''),
        ('3. 違いが、思ったとおりなら、--dry-run を外して実行（--bump をつけると、データの版が1つ上がる）。', ''),
        ('4. ステージ・敵チームを直したら、python3 tests/master.py refresh 管理表.xlsx で、「階層ごとの敵（自動）」を書き直す（20秒ほど）。', ''),
        ('5. npm test を実行して、全部通ることを確認する。', ''),
>>>>>>> Stashed changes
        ('', ''),
        ('■ 13桁の固有コードについて（大事）', 'h'),
        ('・コードは、この管理表の「固有モンスター」シートにだけ入れる。ゲームのデータには、照合用の値（ハッシュ）だけが入る。この管理表は、GitHubに上げない。', ''),
        ('・「照合値（自動）」の列：いまのゲームで使っているコードの照合値。控えのコードがなくても、これがあれば、コードは、使えるまま引き継がれる。', ''),
        ('・控えのコードを、「13桁の固有コード」に書くと、取り込みのとき、照合値と合うか確認される（合わなければ、エラー）。', ''),
        ('・コードを作り直すと、すでに配ったコードが使えなくなる。作り直すときだけ、「照合値（自動）」の欄を空にして、make_unique_codes.py を使う。', ''),
        ('', ''),
        ('■ 召喚前の確認', 'h'),
        ('・「固有モンスター」シートの「警告する階」に数字を入れると、タワーのクリア済みの階がその数字より低い人が召喚するとき、確認が出る（空欄＝確認なし）。', ''),
        ('', ''),
        ('■ 注意', 'h'),
        ('・パスワードをかけたファイルは、取り込みの道具も、私（Claude）も、読めません。パスワードなしのコピーを使ってください。', ''),
<<<<<<< Updated upstream
        ('・シートの名前は、変えないでください（取り込みが、名前で探します）。', ''),
    ]
    for i, (t, k) in enumerate(lines, 1):
        c = ws.cell(i, 1, t); c.alignment = Alignment(wrap_text=True, vertical='top')
=======
        ('・シートの名前と、1行目の見出しは、変えないでください（取り込みが、名前で探します）。', ''),
    ]
    for i, (t, k) in enumerate(lines, 1):
        c = ws.cell(i, 1, t.replace('**', '')); c.alignment = Alignment(wrap_text=True, vertical='top')
>>>>>>> Stashed changes
        if k == 'title': c.font = Font(bold=True, size=14)
        elif k == 'h': c.font = Font(bold=True, size=11, color='1F4E79')
    ws.column_dimensions['A'].width = 150


<<<<<<< Updated upstream
S_FLOOR = '階層ごとの敵（自動）'


def write_floor_summary(tw, wb):
    """階層ごとに、敵の顔ぶれを、1行（階層×パターン）にまとめたシート。「敵の一覧(自動)」「確認(自動)」から作る（自動。直さない）"""
    if S_FLOOR in wb.sheetnames: wb.remove(wb[S_FLOOR])
    L, C = tw['敵の一覧(自動)'], tw['確認(自動)']
    info = {}
    for r in C.iter_rows(min_row=8, values_only=True):
        if isinstance(r[0], (int, float)): info[(int(r[0]), int(r[1]))] = (r[2] == '○', r[3])
=======
def write_floor_summary(tw, wb, placeholder=False):
    """階層ごとに、敵の顔ぶれと、通過率・判定（きびしめ／ちょうどよい／やさしめ）を、1行（階層×パターン）にまとめたシート（自動。直さない）。tw＝敵の強さを測ったあとのタワーのブック"""
    idx = wb.index(wb[S_FLOOR]) if S_FLOOR in wb.sheetnames else len(wb.sheetnames)
    if S_FLOOR in wb.sheetnames: wb.remove(wb[S_FLOOR])
    ws = wb.create_sheet(S_FLOOR, idx)
    ws['A1'] = '階層ごとの敵（自動）：階層×パターンを、1行にまとめた一覧。★＝固有モンスター／（控え）＝持ち込むだけで、戦わない。直さないでください（直すのは、「ステージ」「敵チーム」。直したら、python3 tests/master.py refresh 管理表.xlsx で、書き直す）。'
    ws['A1'].font = Font(bold=True)
    if placeholder or tw is None:
        ws['A3'] = 'まだ、作られていません。python3 tests/master.py refresh 管理表.xlsx を実行してください（敵の強さを測って、この表を作ります）。'; ws.column_dimensions['A'].width = 120; return ws
    L, C = tw['敵の一覧(自動)'], tw['確認(自動)']
    lo_n, hi_n, lo_b, hi_b = C['B4'].value, C['C4'].value, C['B5'].value, C['C5'].value   # 判定の範囲（通常の階層・ボスの階層）
    layers = [C.cell(6, c).value for c in range(10, 15)]
    info = {}
    for r in C.iter_rows(min_row=8, values_only=True):
        if not isinstance(r[0], (int, float)): continue
        boss = r[2] == '○'; rate = None
        if r[8] in layers and r[9 + layers.index(r[8])] is not None: rate = float(r[9 + layers.index(r[8])])
        lo, hi = (lo_b, hi_b) if boss else (lo_n, hi_n)
        verdict = '' if rate is None else ('きびしめ' if rate < lo else 'やさしめ' if rate > hi else 'ちょうどよい')
        info[(int(r[0]), int(r[1]))] = (boss, r[3], r[8], rate, verdict)
>>>>>>> Stashed changes
    groups = {}
    for r in L.iter_rows(min_row=4, values_only=True):
        if isinstance(r[0], (int, float)): groups.setdefault((int(r[0]), int(r[1])), []).append(r)
    width = max([len(v) for v in groups.values()] or [3])
<<<<<<< Updated upstream
    ws = wb.create_sheet(S_FLOOR, wb.index(wb['確認(自動)']))
    ws['A1'] = '階層ごとの敵（自動）：階層×パターンを、1行にまとめた一覧。★＝固有モンスター／（控え）＝持ち込むだけで、戦わない。直さないでください（直すのは、「ステージ」「敵チーム」）。'
    ws['A1'].font = Font(bold=True)
    ws.append([]); ws.append(['階層', 'パターン', 'ボス', '持ち込み/戦う'] + [f'{i}体目' for i in range(1, width + 1)])
    for c in range(1, width + 5):
        x = ws.cell(3, c); x.fill = HEAD; x.font = HF; x.alignment = Alignment(horizontal='center', vertical='center')
    for (st, pt), mem in sorted(groups.items()):
        boss, bf = info.get((st, pt), (False, ''))
        row = [st, pt, '○' if boss else '', bf]
        for m in sorted(mem, key=lambda x: x[2]):
            name = f"{'★' if str(m[4]).startswith('M') else ''}{m[5]}（{m[6]}）" + ('' if m[3] == '○' else '（控え）')
            row.append(name)
        ws.append(row)
    for i, w in enumerate([6, 8, 6, 12] + [26] * width, 1): ws.column_dimensions[openpyxl.utils.get_column_letter(i)].width = w
    ws.freeze_panes = 'E4'
=======
    ws.append([]); ws.append(['階層', 'パターン', 'ボス', '持ち込み/戦う', '想定する層', '通過率', '判定'] + [f'{i}体目' for i in range(1, width + 1)])
    for c in range(1, width + 8):
        x = ws.cell(3, c); x.fill = HEAD; x.font = HF; x.alignment = Alignment(horizontal='center', vertical='center')
    fills = {'きびしめ': 'F8CBAD', 'やさしめ': 'BDD7EE', 'ちょうどよい': 'C6E0B4'}
    for (st, pt), mem in sorted(groups.items()):
        boss, bf, layer, rate, verdict = info.get((st, pt), (False, '', '', None, ''))
        row = [st, pt, '○' if boss else '', bf, layer, rate, verdict]
        for m in sorted(mem, key=lambda x: x[2]):
            row.append(f"{'★' if str(m[4]).startswith('M') else ''}{m[5]}（{m[6]}）" + ('' if m[3] == '○' else '（控え）'))
        ws.append(row)
        r = ws.max_row
        ws.cell(r, 6).number_format = '0%'
        if verdict: ws.cell(r, 7).fill = PatternFill('solid', fgColor=fills[verdict])
    ws.cell(ws.max_row + 2, 1, f'判定の範囲（通過率）：通常の階層 {lo_n:.0%}〜{hi_n:.0%}／ボスの階層 {lo_b:.0%}〜{hi_b:.0%}（外れると、きびしめ・やさしめ）。範囲を変えたいときは、tests/tower_xlsx.py の確認シートの初期値を直す。')
    for i, w in enumerate([6, 8, 6, 12, 10, 8, 12] + [26] * width, 1): ws.column_dimensions[openpyxl.utils.get_column_letter(i)].width = w
    ws.freeze_panes = 'H4'
    return ws
>>>>>>> Stashed changes


def stage_dir(tmp):
    """お試しの作業場所（data/ のコピー。js・tests は、本物を見る）。本物の data/ を、汚さないため"""
    stg = os.path.join(tmp, 'stg'); os.makedirs(stg, exist_ok=True)
    if not os.path.exists(os.path.join(stg, 'data')): shutil.copytree(os.path.join(ROOT, 'data'), os.path.join(stg, 'data'))
    for d in ('js', 'tests'):
        if not os.path.exists(os.path.join(stg, d)): os.symlink(os.path.join(ROOT, d), os.path.join(stg, d))
    return stg


def rate_tower_book(tower_path, tmp):
    """タワーのブックに、「敵の一覧(自動)」「確認(自動)」を書く（tower_xlsx.py import が、敵の強さを測って、書き込む）"""
    print('タワーの敵の強さを測っています（20秒ほどかかります）…', flush=True)
    run([sys.executable, os.path.join('tests', 'tower_xlsx.py'), 'import', tower_path, '--no-bump'], stage_dir(tmp), 'タワーの強さの測定')


def refresh(master):
<<<<<<< Updated upstream
    """管理表の「敵の一覧(自動)」「確認(自動)」を、いまのタワーのシート（管理表の中）の内容で、書き直す"""
=======
    """管理表の「階層ごとの敵（自動）」を、いまの「ステージ」「敵チーム」の内容で、書き直す（敵の強さを測るので、20秒ほどかかる）"""
>>>>>>> Stashed changes
    with tempfile.TemporaryDirectory() as tmp:
        paths = split(master, tmp)
        rate_tower_book(paths['twr'], tmp)
        tw = openpyxl.load_workbook(paths['twr']); wb = open_book(master)
<<<<<<< Updated upstream
        for n in ('確認(自動)', '敵の一覧(自動)'):
            i = wb.index(wb[n]); wb.remove(wb[n]); dst = copy_sheet(tw[n], wb, n); wb.move_sheet(dst, offset=i - wb.index(dst))
        write_floor_summary(tw, wb)
        wb.save(master)
    print('書き直しました：階層ごとの敵（自動）・確認(自動)・敵の一覧(自動)')
=======
        for n in ('確認(自動)', '敵の一覧(自動)'):   # 古い形（17シート）の管理表には、この2枚もある
            if n in wb.sheetnames: i = wb.index(wb[n]); wb.remove(wb[n]); dst = copy_sheet(tw[n], wb, n); wb.move_sheet(dst, offset=i - wb.index(dst))
        write_floor_summary(tw, wb)
        wb.save(master)
    print('書き直しました：階層ごとの敵（自動）')
>>>>>>> Stashed changes


def export(out):
    if os.path.exists(out): sys.exit(f'{out} がすでにあります（上書きしません）')
    with tempfile.TemporaryDirectory() as tmp:
        wb = openpyxl.Workbook(); wb.remove(wb.active)
        write_guide(wb.create_sheet('使い方'))
        write_monsters(wb); write_skills(wb)
        up = openpyxl.load_workbook(build_unique_book(tmp))
<<<<<<< Updated upstream
        for n in UNI_SHEETS: copy_sheet(up[n], wb, n)
        copy_sheet(up['使い方'], wb, '固有：使い方')
        tp = os.path.join(tmp, 'tower.xlsx')
        subprocess.run([sys.executable, os.path.join(HERE, 'tower_xlsx.py'), 'template', tp], check=True, cwd=ROOT, stdout=subprocess.DEVNULL)
        if '--no-rate' not in sys.argv: rate_tower_book(tp, tmp)   # 階層ごとの敵の一覧と、通過率の確認を、書き込む（測るので、20秒ほどかかる）
        tw = openpyxl.load_workbook(tp)
        copy_sheet(tw['使い方'], wb, 'タワー：使い方')
        for n in TOWER_SHEETS: copy_sheet(tw[n], wb, n)
        if '--no-rate' not in sys.argv: write_floor_summary(tw, wb)
        wb.save(out)
    print(f'作りました：{out}（シート {len(wb.sheetnames)}）。13桁のコードは、まだ空です（照合値は入っています）。GitHubには、上げないでください')
=======
        for n in [S_UNI] + HIDDEN: copy_sheet(up[n], wb, n)
        tp = os.path.join(tmp, 'tower.xlsx')
        subprocess.run([sys.executable, os.path.join(HERE, 'tower_xlsx.py'), 'template', tp], check=True, cwd=ROOT, stdout=subprocess.DEVNULL)
        rate = '--no-rate' not in sys.argv
        if rate: rate_tower_book(tp, tmp)   # 敵の強さを測って、通過率と判定を出す（20秒ほど）
        tw = openpyxl.load_workbook(tp)
        for n in ['ステージ', '敵チーム', '強さの目安']: copy_sheet(tw[n], wb, n)
        write_floor_summary(tw if rate else None, wb, placeholder=not rate)
        wb._sheets = [wb[n] for n in VISIBLE + HIDDEN]
        for n in HIDDEN: wb[n].sheet_state = 'hidden'
        wb.active = 0
        wb.save(out)
    print(f'作りました：{out}（見えるシート {len(VISIBLE)}・隠しシート {len(HIDDEN)}）。13桁のコードは、まだ空です（照合値は入っています）。GitHubには、上げないでください')
>>>>>>> Stashed changes


# ====================================== 取り込み（管理表 → data/）======================================
def split(master, tmp):
<<<<<<< Updated upstream
    wb = open_book(master)
    optional = {'使い方', '固有：使い方', 'タワー：使い方', '固有モンスター(準備中)', '確認(自動)', '敵の一覧(自動)'}   # 説明・自動で作られるシートは、なくてもよい（Excelの修復で消えても、取り込める）
    miss = [n for n in [S_MON, S_SKL] + UNI_SHEETS + ['ステージ', '敵チーム', '強さの目安'] if n not in wb.sheetnames]
    if miss: sys.exit('管理表に、次のシートがありません（名前を変えていませんか？）：' + '、'.join(miss))
    paths = {}
    for key, names in (('mon', [S_MON]), ('skl', [S_SKL]), ('uni', UNI_SHEETS + ['固有：使い方']), ('twr', ['タワー：使い方'] + TOWER_SHEETS)):
        b = openpyxl.Workbook(); b.remove(b.active)
        for n in names:
            if n in wb.sheetnames: copy_sheet(wb[n], b, RENAME.get(n, n))
            elif n in optional: b.create_sheet(RENAME.get(n, n))   # なくなった説明シートは、空のシートで代わりにする
        paths[key] = os.path.join(tmp, f'{key}.xlsx'); b.save(paths[key])
=======
    """管理表 → これまでの取り込みの道具が読む形（モンスター／共通技／固有モンスター／タワーの、4つのブック）に分ける。
    新しい形（8シート）では、通常モンスターの大きさ・ID対応表・タワーの自動シートを、ここで作る。古い形（17シート）の管理表も読める"""
    wb = open_book(master)
    miss = [n for n in [S_MON, S_SKL, S_UNI, 'ステージ', '敵チーム', '強さの目安'] + HIDDEN if n not in wb.sheetnames]
    if miss: sys.exit('管理表に、次のシートがありません（名前を変えていませんか？）：' + '、'.join(miss))
    paths = {}
    def book(key, build):
        b = openpyxl.Workbook(); b.remove(b.active); build(b)
        paths[key] = os.path.join(tmp, f'{key}.xlsx'); b.save(paths[key])
    book('mon', lambda b: copy_sheet(wb[S_MON], b, S_MON))
    book('skl', lambda b: copy_sheet(wb[S_SKL], b, S_SKL))
    def uni(b):
        for n in [S_UNI] + HIDDEN: copy_sheet(wb[n], b, n)
        if S_SIZE in wb.sheetnames: copy_sheet(wb[S_SIZE], b, S_SIZE)   # 古い形
        else:   # 新しい形：「モンスター」シートの「大きさ」列から、「通常モンスター(0-99)」を作る
            ms = wb[S_MON]; H = {c.value: c.column for c in ms[1] if c.value}
            if '大きさ' not in H: sys.exit('「モンスター」シートに、「大きさ」の列がありません')
            z = b.create_sheet(S_SIZE); z.append(['No', '名前', '属性', '画像', '大きさ（記入）', '倍率'])
            for r in range(2, ms.max_row + 1):
                mid = str(ms.cell(r, 1).value or '')
                if re.fullmatch(r'M\d{3}', mid): z.append([int(mid[1:]), ms.cell(r, 2).value, ms.cell(r, 3).value, mid + '_F.png', ms.cell(r, H['大きさ']).value, None])
        if S_IDMAP in wb.sheetnames: copy_sheet(wb[S_IDMAP], b, S_IDMAP)
        else:
            d = b.create_sheet(S_IDMAP); d.append(['旧ID', '新ID'])
            for k, v in jload(os.path.join(ROOT, 'data', 'unique_id_map.json')).items(): d.append([int(k), v])
        b.create_sheet('使い方')
    book('uni', uni)
    def twr(b):
        for n in ['ステージ', '敵チーム', '強さの目安']: copy_sheet(wb[n], b, n)
        for n in ['使い方', '固有モンスター(準備中)', '確認(自動)', '敵の一覧(自動)']:   # 説明・自動で作られるシート。空のシートで、代わりにする（古い形の管理表では、元のシートを使う）
            if n in wb.sheetnames: copy_sheet(wb[n], b, n)
            else: b.create_sheet(n)
    book('twr', twr)
>>>>>>> Stashed changes
    return paths


def run(cmd, cwd, label):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    out = (r.stdout or '') + (r.stderr or '')
    if r.returncode != 0:
        print(f'【{label}】エラー（何も書き込んでいません）'); print(out.strip()); sys.exit(1)
    return out


def import_master(master, dry=False, bump=False, rate=False):
    with tempfile.TemporaryDirectory() as tmp:
        paths = split(master, tmp)
        stg = os.path.join(tmp, 'stg'); os.makedirs(stg)
        shutil.copytree(os.path.join(ROOT, 'data'), os.path.join(stg, 'data'))
        for d in ('js', 'tests'): os.symlink(os.path.join(ROOT, d), os.path.join(stg, d))
        py = sys.executable; T = lambda f: os.path.join('tests', f)
        out = run([py, T('import_xlsx.py'), paths['mon'], paths['skl'], 'data'], stg, 'モンスター・共通技')
        print('【モンスター・共通技】読み込みOK')   # 効果の並び順の違いは、あとで、いまのデータと比べて整理する
        out = run([py, T('import_uniques.py'), paths['uni'], 'data'], stg, '固有モンスター'); print('【固有モンスター】', out.strip().split('\n')[0])
        out = run([py, T('import_sizes.py'), paths['uni'], 'data'], stg, '通常モンスターの大きさ'); print('【大きさ】', out.strip().split('\n')[-1])
        tcmd = [py, T('tower_xlsx.py'), 'import', paths['twr'], '--no-bump'] + ([] if rate else ['--no-rate'])   # 測りの結果は、お試しの場所のコピーに書かれるだけ。管理表に反映するのは、refresh
        out = run(tcmd, stg, 'タワー'); print('【タワー】', [l for l in out.strip().split('\n') if l][-1:])
        keep_same_effects(stg)
        changed = []
        for n in JSONS:
            a, b = jload(os.path.join(ROOT, 'data', n + '.json')), jload(os.path.join(stg, 'data', n + '.json'))
            if a != b: changed.append(n)
        report(changed, stg)
        if dry or not changed:
            print('（--dry-run のため、何も書き込んでいません）' if dry else '違いはありません。何も書き込みませんでした。'); return changed
        for n in changed: shutil.copy(os.path.join(stg, 'data', n + '.json'), os.path.join(ROOT, 'data', n + '.json'))
        vp = os.path.join(ROOT, 'data', 'version.json'); v = jload(vp)['version']
        if bump: json.dump({'version': v + 1}, open(vp, 'w')); print(f'書き込みました：{"、".join(c + ".json" for c in changed)}。データの版を {v} → {v + 1} に上げました')
        else: print(f'書き込みました：{"、".join(c + ".json" for c in changed)}。※ data/version.json の番号（いま {v}）を上げてください（--bump で自動）')
        return changed


def keep_same_effects(stg):
    """効果の並び順だけが違う（意味は同じ）ときは、いまのデータの並びのまま残す（読み取りの順番で、データが、むだに変わらないように）"""
    for n, key in (('monsters', 'monsters'), ('skills', 'skills')):
        p = os.path.join(stg, 'data', n + '.json'); new = jload(p); old = {x['id']: x for x in jload(os.path.join(ROOT, 'data', n + '.json'))[key]}; hit = 0
        for x in new[key]:
            o = old.get(x['id']); tgt, src = (x.get('unique') or x), ((o or {}).get('unique') or o or {})
            if o and 'effects' in tgt and 'effects' in src and tgt['effects'] != src['effects'] and same_effects(tgt['effects'], src['effects']): tgt['effects'] = src['effects']; hit += 1
        if hit: json.dump(new, open(p, 'w', encoding='utf8'), ensure_ascii=False, indent=1)


def report(changed, stg):
    if not changed: print('\nいまのデータとの違い：なし'); return
    print('\nいまのデータとの違い：' + '、'.join(c + '.json' for c in changed))
    for n in changed:
        a, b = jload(os.path.join(ROOT, 'data', n + '.json')), jload(os.path.join(stg, 'data', n + '.json'))
        key = {'monsters': 'monsters', 'skills': 'skills', 'uniques': 'monsters', 'tower': 'stages'}[n]
        ia = {x.get('id', x.get('stage')): x for x in a[key]}; ib = {x.get('id', x.get('stage')): x for x in b[key]}
        diff = [k for k in sorted(set(ia) | set(ib), key=str) if ia.get(k) != ib.get(k)]
        print(f'  {n}.json：違う行 {len(diff)} 件（番号：{diff[:12]}{"…" if len(diff) > 12 else ""}）')


def check():
    with tempfile.TemporaryDirectory() as tmp:
        p = os.path.join(tmp, 'm.xlsx'); export(p)
        changed = import_master(p, dry=True)
    print('\n往復チェック：' + ('OK（data/ → 管理表 → data/ で、同じになりました）' if not changed else f'NG（違いが出たファイル：{changed}）'))
    return not changed


if __name__ == '__main__':
    a = sys.argv[1:]
    os.chdir(ROOT)
    if len(a) >= 2 and a[0] == 'export': export(a[1])
    elif len(a) >= 2 and a[0] == 'import': import_master(a[1], dry='--dry-run' in a, bump='--bump' in a, rate='--rate' in a)
    elif len(a) >= 2 and a[0] == 'refresh': refresh(a[1])
    elif a[:1] == ['check']: sys.exit(0 if check() else 1)
    else: print(__doc__)
