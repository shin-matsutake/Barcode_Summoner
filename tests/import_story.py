# Excel（台本）→ data/story.json
# 使い方: python3 tests/import_story.py <台本.xlsx または .xlsb> [出力ファイル(省略時 data/story.json)] [--sheets 二幕,三幕] [--merge] [--bump]
#   --sheets … 読み込むシートの名前（省略時は「一幕」だけ）。幕の番号は、シートの名前で決まる（一幕＝act1、二幕＝act2、三幕＝act3。チュートリアルは三幕まで）
#   --merge  … いまの story.json に、読み込んだ幕だけを、入れ替え・追加する（ほかの幕と、登場人物は、残す）。省略すると、読み込んだ幕だけの story.json になる
#   --bump   … version.json の番号を1つ上げる（端末に古いデータが残らないように）
# .xlsb（Excelバイナリ形式）も読める（pyxlsb が要る：pip install pyxlsb）
# 列の並び：A=NO. B=話者 C=ト書き D=セリフ E=画像 F=音声（7列目以降は、メモ。読まない）。「NO.」の行より上は、登場人物の一覧（B=呼び名 D=説明）
#   ・NO.が空の行も読む。行の番号（id）は、NO.→音声ID→自動、の順で決める。同じ番号が2回あるときは、2回目以降に _2・_3 をつける
#   ・話者が空で、ト書きだけの行は、「イベント」として読む：
#       名前を入力 → name／召喚モード起動 → summon／召喚失敗 → summon_fail／召喚成功 → summon_ok／場面転換：○○ → scene（場面の名前を scene に入れる）
#       ○○VS○○ → バトルの印（読み飛ばす。バトルは、BATTLE で決める）
#     召喚の流れ：summon（召喚画面を開く）→ 失敗したら、summon_fail〜summon_ok の間のセリフを出して、もう一度 summon → 成功したら、summon_ok の次から続く
#   ・セリフとト書きの中の「#NAME」「♯NAME」は、「{名前}」に直す（ゲームで、プレイヤーの名前になる）
#   ・話者「ボク」の名前欄は、「{名前}」（プレイヤーの名前。決まる前は、「ボク」）
# 表記ゆれの直し：話者の別名（ALIAS）、音声ID・NO.の特殊な下線（‗）を、ふつうの下線（_）にそろえる。画像が sample.png（仮）のときは、空にする
import sys, re, json, os, unicodedata
ALIAS = {'コウタ': 'ボク', 'カーバンクル': 'カール'}          # 台本の表記ゆれ（話者の名前）。カーバンクル（人物表）＝カール（セリフの話者）は、同じ人物
DISPLAY = {'ボク': '{名前}', 'オウサマ': '王様', 'センセイ': '先生'}   # 名前欄に出す名前（ないものは、呼び名のまま）。{名前}＝プレイヤーの名前
# 幕の最後のバトル（なければ、バトルなし）。mine＝自分側、foe＝相手側（13桁の番号、または、固有モンスターの 'M101@ally' などの書き方）、ai＝相手の考え方（数字1〜4、または性格の名前）、labels＝HUDの名前
#   mustWin＝負けたら「やり直す」か「ギブアップ」（勝つ前提）。endTitle・endText＝バトルのあとに出す文
BATTLE = {
    '一幕': {'mine': ['6759900504500'], 'foe': ['1033836826208'], 'ai': 1, 'labels': {'a': 'ボク', 'b': 'ノマン'}},   # ボク＝シャドウウルフ、ノマン＝エアーゴブリン。4000回の試算：お互いランダム59%、ダメージを読む77%、平均約4.3ターン
    '三幕': {'mine': ['M101@ally'], 'foe': ['M100@story'], 'ai': '堅実', 'labels': {'a': '{名前}', 'b': 'メイ'}, 'mustWin': True,
           'endTitle': '第三幕 おわり', 'endText': 'バトルの基本を、体験できました。\nチュートリアルは、ここまでです。'},   # もふもふカーバンクル（召喚用の設定）対 幼龍カーバンクル（ストーリー用の設定）
}
SIDE = {'オウサマ': 'R', 'ノマン': 'R', 'バナド': 'R', 'ローレル': 'R', 'メイ': 'R', 'カール': 'R', 'フウマ': 'L', 'カゲツ': 'L', 'ミズキ': 'L', 'ダイチ': 'L', 'センセイ': 'L'}   # 立ち絵の位置（ボクは、立ち絵なし＝null）
SIDE.update({'山の王様': 'L', 'ガイドン': 'L', 'デビルン': 'L', '里の王子': 'R', 'メイド': 'R', '魔王': 'R', '魔物たち': 'L'})   # 体験版の台本の登場人物
DEFAULT_IMG = {'魔物たち': 'C799_1'}   # 台本の画像の欄が空のときに使う、その人の立ち絵
# 体験版：ト書きの「オートバトルへ」「3V3へ」「エンディングへ」は、画面を移動する印（そのあとの行から、物語が続く）
def demo_event(note):
    n = unicodedata.normalize('NFKC', note).replace(' ', '').replace('\u3000', '').upper()
    return {'オートバトルへ': 'demo_auto', '3V3へ': 'demo_3v3', 'エンディングへ': 'demo_ending'}.get(n)
ACT_NO = {'一幕': 1, '二幕': 2, '三幕': 3}   # チュートリアルは、三幕まで
EVENTS = {'名前を入力': 'name', '召喚モード起動': 'summon', '召喚失敗': 'summon_fail', '召喚成功': 'summon_ok'}
norm_id = lambda s: re.sub(r'[^0-9A-Za-z]+', '_', str(s or '').strip()).strip('_')
S = lambda v: ('' if v is None else str(v)).strip()
fix_name = lambda t: re.sub(r'[#♯＃]NAME', '{名前}', t)


def read_rows(path, sheet):
    """シートの中身を、行のリスト（値のリスト）で返す。.xlsx も .xlsb も読める"""
    if path.lower().endswith('.xlsb'):
        try: from pyxlsb import open_workbook
        except ImportError: sys.exit('.xlsb を読むには、pyxlsb が要ります：pip install pyxlsb（または、Excelで .xlsx に保存し直してください）')
        with open_workbook(path) as wb:
            if sheet not in wb.sheets: sys.exit(f'シート「{sheet}」がありません（あるシート：{wb.sheets}）')
            with wb.get_sheet(sheet) as sh: return [[c.v for c in r] for r in sh.rows()]
    from openpyxl import load_workbook
    wb = load_workbook(path, data_only=True)
    if sheet not in wb.sheetnames: sys.exit(f'シート「{sheet}」がありません（あるシート：{wb.sheetnames}）')
    return [list(r) for r in wb[sheet].iter_rows(values_only=True)]


def parse_sheet(rows, name, cast):
    """1つのシート → 幕。登場人物は cast に足す（すでにいる人物は、説明が空のときだけ、説明を足す）"""
    header = next((i for i, r in enumerate(rows) if r and S(r[0]) == 'NO.'), None)
    if header is None: header = next((i for i, r in enumerate(rows) if r and S(r[0]).startswith('列')), None)   # 「NO.」の行がないときは、表の見出し（列1〜列6）を、見出し行にする
    if header is None: sys.exit(f'シート「{name}」に、「NO.」の見出し行がありません')
    pad = lambda r: list(r) + [None] * (7 - len(r))
    for r in rows[:header]:
        r = pad(r)
        if S(r[1]) and S(r[3]):   # 登場人物の一覧
            who = ALIAS.get(S(r[1]), S(r[1]))
            if who not in cast: cast[who] = {'display': DISPLAY.get(who, who), 'side': SIDE.get(who), 'role': S(r[3])}
            elif not cast[who].get('role'): cast[who]['role'] = S(r[3])
    n = ACT_NO.get(name)
    if n is None: sys.exit(f'シート名「{name}」は、一幕・二幕・三幕のどれかにしてください')
    act_id, lines, used, notes = f'act{n}', [], set(), []
    for ri, r in enumerate(rows[header + 1:], header + 2):
        r = pad(r)
        if not any(S(x) for x in r[:6]) or S(r[0]).startswith('列'): continue   # 空の行と、表の見出し（列1〜列6）は読まない
        who, note, text = ALIAS.get(S(r[1]), S(r[1])), fix_name(S(r[2])), fix_name(S(r[3]))
        img = S(r[4]).replace('.png', ''); img = '' if img.lower().startswith('sample') else img   # sample.png は、仮の画像
        img = img or DEFAULT_IMG.get(who, '')
        voice = norm_id(r[5])
        base = norm_id(r[0]) or voice or f'{act_id}_r{ri}'
        lid, k = base, 1
        while lid in used: k += 1; lid = f'{base}_{k}'
        used.add(lid)
        line = {'id': lid, 'who': who, 'note': note, 'text': text, 'img': img, 'voice': voice}
        if not who and not text and note:   # ト書きだけの行＝イベント
            ev = demo_event(note) or EVENTS.get(note)
            if ev: line.update({'note': '', 'event': ev})
            elif re.match(r'場面転換[：:]', note): line.update({'note': '', 'event': 'scene', 'scene': re.split(r'[：:]', note, 1)[1].strip()})
            elif 'VS' in note.upper(): notes.append(f'行{ri}：バトルの印「{note}」は、読み飛ばしました（バトルは、BATTLE で決めます）'); continue
        if who and who not in cast: cast[who] = {'display': DISPLAY.get(who, who), 'side': SIDE.get(who), 'role': ''}
        lines.append(line)
    # 召喚の流れの確認：summon → summon_fail → summon_ok の順に並んでいるか
    seq = [l['event'] for l in lines if l.get('event', '').startswith('summon')]
    if seq and seq != ['summon', 'summon_fail', 'summon_ok'] * (len(seq) // 3): sys.exit(f'シート「{name}」：召喚の印の並びが、「召喚モード起動→召喚失敗→召喚成功」になっていません：{seq}')
    act = {'id': act_id, 'title': name, 'lines': lines}
    if name in BATTLE: act['battle'] = BATTLE[name]
    if any(l.get('event', '').startswith('demo_') for l in lines): act.pop('battle', None)   # 体験版の幕は、幕の最後のバトルをしない（バトルは、印の場所で行う）
    return act, notes


def main():
    argv = sys.argv[1:]
    args, skip = [], False
    for i, a in enumerate(argv):
        if skip: skip = False; continue
        if a == '--sheets': skip = True; continue
        if not a.startswith('--'): args.append(a)
    flags = [a for a in argv if a.startswith('--')]
    if not args: print(__doc__); sys.exit(1)
    path = args[0]; out = args[1] if len(args) > 1 else 'data/story.json'
    sheets = ['一幕']
    for i, a in enumerate(argv):
        if a == '--sheets': sheets = argv[i + 1].split(',')
    old = json.load(open(out, encoding='utf-8')) if os.path.exists(out) else None
    merge = '--merge' in flags and old
    cast = json.loads(json.dumps(old['cast'])) if merge else {}
    acts = {a['id']: a for a in old['acts']} if merge else {}
    allnotes = []
    for name in sheets:
        act, notes = parse_sheet(read_rows(path, name), name, cast); acts[act['id']] = act; allnotes += notes
    for who in cast:   # 名前欄に出す名前（DISPLAY）は、いつも、ここで決めたものにそろえる
        if who in DISPLAY: cast[who]['display'] = DISPLAY[who]
        if who in SIDE: cast[who]['side'] = SIDE[who]   # 立ち絵の位置も、いつも、ここで決めたものにそろえる
    data = {'cast': cast, 'acts': sorted(acts.values(), key=lambda a: int(a['id'][3:]))}
    json.dump(data, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    cnt = lambda a: (len([l for l in a['lines'] if not l.get('event')]), len([l for l in a['lines'] if l.get('event')]))
    print(f'登場人物 {len(cast)} / 幕 {[a["title"] for a in data["acts"]]} / （セリフ, イベント）{[cnt(a) for a in data["acts"]]} → {out}', '（変更あり）' if old != data else '（変更なし）')
    for n in allnotes: print('  ' + n)
    if '--bump' in flags and old != data:
        vp = os.path.join(os.path.dirname(out), 'version.json'); v = json.load(open(vp)); v['version'] += 1; json.dump(v, open(vp, 'w')); print('version →', v['version'])


if __name__ == '__main__':
    main()
