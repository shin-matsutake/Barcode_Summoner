# 固有モンスター（monster_list.xlsx の「固有モンスター」シート）→ data/uniques.json
# 使い方：python3 tests/import_uniques.py 固有モンスター管理表.xlsx data
#   ・固有モンスターの情報は、管理表の1枚だけから読む（ほかの資料は見ない）
#   ・場面ごとに、技A・技B・固有技の威力・ステータスを指定できる：タワー用（基本）／ストーリー用（空欄の項目は、タワー用と同じ）／召喚用（技A・技B・威力の空欄は、タワー用と同じ。ステータス6項目が全部入ったときだけ召喚できる）
#   ・固有技の効果の文章とコードは、下の SKILLS（技の名前ごと）。属性・種別・威力は、管理表に書く
#   ・「警告する階」の列（なくてもよい。数字）：召喚する前に、タワーのクリア済みの階がこの数字より低いと、「本当に召喚しますか？」と確認が出る（空欄は、確認なし。召喚できる個体だけ）
#   ・No 100 は取り込まない（調整中）。書き方の例の行も取り込まない
#   ・固有技の効果の文章は、下の TEXT で「今までの形（1行＝1つの効果）」にそろえる（Excelにも書き戻せる）
#   ・効果のコード（effects）は、下の EFFECTS に、技の名前ごとに書く（文章から自動では作らない）
#   ・技A・技B は、技一覧の名前から、番号に直す
import json, sys, re, hashlib, openpyxl

CODE_SALT = 'barcode-summoner:unique:'   # js/unique.js の CODE_SALT と同じ。ゲームのデータには、コードそのものではなく、ハッシュ値だけを入れる
code_hash = lambda code: hashlib.sha256((CODE_SALT + code).encode('utf-8')).hexdigest()

EL = {'火': 'fire', '風': 'wind', '土': 'earth', '水': 'water', '光': 'light', '闇': 'dark'}
TY = {'物理': 'phys', '魔法': 'mag'}
T3 = 1 / 3

def ex(el, ty, power, **kw): return {'op': 'extra', 'type': ty, 'power': power, 'el': el, **kw}
POST = 'postFoeHpHigher'   # 攻撃が終わった時点で、相手のHPが自分より多い

# 技の名前 → (効果の文章, 効果のコード)
SKILLS = {
 '神秘結界': ('必ず先攻になる\n相手の攻撃を無効化し、無効化した攻撃を、反動や追加効果もふくめて、コピーして追加で使う\nこの技は1度使うと2ターン使用できない',
   [{'op': 'forceFirst'}, {'op': 'nullifyFoe'}, {'op': 'copyFoe'}, {'op': 'cooldown', 'n': 2}]),
 'ミステリアス・ジュエルバリア': ('必ず先攻になる\n相手の攻撃を無効化し、無効化した攻撃を、反動や追加効果もふくめて、コピーして追加で使う',
   [{'op': 'forceFirst'}, {'op': 'nullifyFoe'}, {'op': 'copyFoe'}]),   # No100用（取り込まない。文章だけ直す）
 '神域・大秘宝結界': ('必ず先攻になる\n相手の攻撃を無効化し、無効化した攻撃を、反動や追加効果もふくめて、コピーして追加で使う',
   [{'op': 'forceFirst'}, {'op': 'nullifyFoe'}, {'op': 'copyFoe'}]),   # リングカーバンクル（旧名：ミステリアス・ジュエルバリア）
 '真・神秘結界': ('必ず先攻になる\n相手の攻撃を無効化し、無効化した攻撃を、追加効果もふくめて、コピーして追加で使う\nただし反動は無効化する\nこの技は1度使うと2ターン使用できない',
   [{'op': 'forceFirst'}, {'op': 'nullifyFoe'}, {'op': 'copyFoe', 'noRecoil': True}, {'op': 'cooldown', 'n': 2}]),
 'もふもふ大結界': ('必ず後攻になる\nこのターンに受けた相手の攻撃を、追加効果もふくめて、コピーして追加で使う\n与えたダメージの1/3のHPを回復する\n次のターンに受けるダメージを半減する',
   [{'op': 'forceLast'}, {'op': 'copyFoe', 'cond': 'foeHit'}, {'op': 'drain', 'ratio': T3, 'post': True}, {'op': 'nextHalf'}]),
 'スチーム・ブレス': ('必ず後攻になる\nこの攻撃は打ち消されることはない\n相手に水属性威力50の追加物理攻撃と火属性威力50の追加物理攻撃\nこのターンの相手の攻撃が水か火ならば、次のターンの攻撃の威力+100',
   [{'op': 'forceLast'}, {'op': 'unblockable'}, ex('water', 'phys', 50), ex('fire', 'phys', 50),
    {'op': 'nextPower', 'n': 100, 'cond': 'foeSkillEl:water'}, {'op': 'nextPower', 'n': 100, 'cond': 'foeSkillEl:fire'}]),
 'グラン・オペラ・ファンタジア': ('この攻撃は打ち消されることはない\n相手に光属性威力60の追加魔法攻撃\n先攻なら、相手のHPが自分より多ければ、さらに威力60の風属性追加魔法攻撃\nこのターンに与えたダメージの1/3のHPを回復する',
   [{'op': 'unblockable'}, ex('light', 'mag', 60), ex('wind', 'mag', 60, cond=['first', 'foeHpHigher']), {'op': 'drain', 'ratio': T3}]),
 '大洋の白き災厄': ('与えたダメージの半分のダメージを受ける\n攻撃後、相手に水属性威力100の追加物理攻撃を行う\nこの時、相手のHPが自分より多ければ、この追加攻撃で与えたダメージの半分のHPを回復する',
   [{'op': 'recoil', 'ratio': 0.5, 'excludeExtras': True}, ex('water', 'phys', 100, tag='x'), {'op': 'drain', 'ratio': 0.5, 'of': 'x', 'cond': POST}]),
 '九連狐火': ('相手に闇属性威力90の追加魔法攻撃\n攻撃後、相手のHPが自分より多ければ、HPを900回復し、相手に900ダメージ与える',
   [ex('dark', 'mag', 90), {'op': 'heal', 'n': 900, 'cond': POST}, {'op': 'foeDamage', 'n': 900, 'cond': POST}]),
 '神威・天照太陽焔': ('必ず先攻になる\n相手に風属性威力60の追加物理攻撃と光属性威力70の追加魔法攻撃\n攻撃後、相手のHPが自分より多ければ、HPを300回復し、このターン受けるダメージを半分にする',
   [{'op': 'forceFirst'}, ex('wind', 'phys', 60), ex('light', 'mag', 70), {'op': 'heal', 'n': 300, 'cond': POST}, {'op': 'halfNow', 'cond': POST}]),
 'オーバードライブ・バースト': ('相手に光属性威力70の追加物理攻撃と火属性威力70の追加魔法攻撃\n攻撃後、相手のHPが自分より多ければ、HPを300回復する',
   [ex('light', 'phys', 70), ex('fire', 'mag', 70), {'op': 'heal', 'n': 300, 'cond': POST}]),
 '極光天翔': ('相手に光属性威力60の追加物理攻撃\n攻撃後、相手のHPが自分より多ければ、さらに威力60の光属性追加魔法攻撃を与え、この追加攻撃で与えたダメージ分のHPを回復する',
   [ex('light', 'phys', 60), ex('light', 'mag', 60, cond='afterFoeHpHigher', tag='x'), {'op': 'drain', 'ratio': 1, 'of': 'x'}]),
 'テンタクル・テンペスト': ('相手に水属性威力80の追加物理攻撃と風属性威力80の追加物理攻撃\n攻撃後、相手のHPが自分より多ければ、さらに威力80の闇属性追加物理攻撃',
   [ex('water', 'phys', 80), ex('wind', 'phys', 80), ex('dark', 'phys', 80, cond='afterFoeHpHigher')]),
 'おやすみハグ': ('相手のHP分のダメージを受ける\nこの技の効果で自分が受けたダメージの9/10のダメージを与える\nこの技の効果で与えたダメージの1/3のHPを回復する\n次のターン必ず後攻になる',
   [{'op': 'selfDamageFoeHp'}, {'op': 'foeDamageSelfTaken', 'ratio': 0.9}, {'op': 'drain', 'ratio': T3, 'of': 'fixed'}, {'op': 'nextLast'}]),
 '終焉黙示録\u3000魔降炎': ('相手に闇属性威力100の追加物理攻撃と光属性威力50の追加魔法攻撃\n次のターン行動ができない\n次のターン受けるダメージが2/3になる',
   [ex('dark', 'phys', 100), ex('light', 'mag', 50), {'op': 'selfStun'}, {'op': 'nextTake', 'mult': 2 / 3}]),
 'ロイヤルファング': ('攻撃後、素早さを攻撃力に変換し、威力90の風属性追加物理攻撃\n攻撃後、相手のHPが自分より多ければ、さらに威力50の闇属性追加物理攻撃',
   [ex('wind', 'phys', 90, stat='spd'), ex('dark', 'phys', 50, cond='afterFoeHpHigher')]),
 '黄泉帰還': ('必ず後攻になる\n先攻の相手の攻撃で倒された場合、倒されずに、相手のHPを半分にし、自分のHPを半分まで回復して、そのまま攻撃する\nこの攻撃で相手を倒した場合、HPを1000回復する',
   [{'op': 'forceLast'}, {'op': 'revive', 'foeCut': 0.5, 'heal': 0.5}, {'op': 'onKill', 'heal': 1000}]),
 'ぷるぷるボディ': ('先攻なら、次のターン受けるダメージが1/3になる\n後攻なら、受けた攻撃の威力分、自分の攻撃の威力を増加する\n攻撃後、相手のHPが自分より多ければ、与えたダメージの1/3のHPを回復する',
   [{'op': 'nextTake', 'mult': T3, 'cond': 'first'}, {'op': 'bonus', 'power': 'foe', 'cond': 'last'}, {'op': 'drain', 'ratio': T3, 'cond': POST}]),
 'シュレーディンガー・パンドラ': ('必ず先攻になる\n相手の技の効果を無効化し、通常の威力の攻撃にする\n相手の技の効果に回復が含まれている場合、本来回復するはずだったHP分、自分のHPを回復する\n追加効果がない技だった場合、自分のHPの半分のダメージを相手に与える',
   [{'op': 'forceFirst'}, {'op': 'negateFoeEffects'}, {'op': 'foeNoEffectDamage', 'ratio': 0.5}]),
 '酒呑狂乱・百鬼夜行': ('与えたダメージの半分のダメージを受ける\n相手に火属性威力70の追加物理攻撃と土属性威力50の追加物理攻撃\n次のターン行動ができない\n次のターン受けるダメージが1/3になる',
   [{'op': 'recoil', 'ratio': 0.5, 'excludeExtras': True}, ex('fire', 'phys', 70), ex('earth', 'phys', 50), {'op': 'selfStun'}, {'op': 'nextTake', 'mult': T3}]),
 '偽ノ奇跡・天火降臨': ('相手に土属性威力60の追加魔法攻撃と火属性威力60の追加魔法攻撃\n次のターンの攻撃の威力を60上げる',
   [ex('earth', 'mag', 60), ex('fire', 'mag', 60), {'op': 'nextPower', 'n': 60}]),
 '獣覇権666': ('相手に水属性威力60の追加物理攻撃\n相手に666ダメージ\n自分に666ダメージ',
   [ex('water', 'phys', 60), {'op': 'foeDamage', 'n': 666}, {'op': 'selfDamage', 'n': 666}]),
 '終末黙示': ('相手に風属性威力130の追加物理攻撃と火属性威力130の追加物理攻撃\n次のターン行動ができない\n次のターン受けるダメージが倍になる',
   [ex('wind', 'phys', 130), ex('fire', 'phys', 130), {'op': 'selfStun'}, {'op': 'nextDouble'}]),
}
NAME_FIX = {'リングカーカーバンクル': 'リングカーバンクル'}   # 名前の誤字


def check_ok(code):
    """13桁のコードの、13桁目（確認用の数字）が合っているか（ゲームの isValidCheckDigit と同じ計算）"""
    if not re.fullmatch(r'\d{13}', code): return False
    d = [int(c) for c in code]; t = sum(v * (3 if i % 2 else 1) for i, v in enumerate(d[:12]))
    return (10 - t % 10) % 10 == d[12]

STAT = [('HP', int), ('攻撃', int), ('魔攻', int), ('速さ', int), ('物耐', float), ('魔耐', float)]
SCENES = [('タワー', 'tower'), ('ストーリー', 'story'), ('召喚', 'ally')]
EL_JA = {v: k for k, v in EL.items()}

def cell(v):
    return None if v in (None, '') else v

def read_master(path):
    ws = openpyxl.load_workbook(path, data_only=True)['固有モンスター']
    rows = list(ws.iter_rows(values_only=True)); H = {h: i for i, h in enumerate(rows[0]) if h}
    out = []
    for r in rows[1:]:
        if r[H['ID']] is None: continue
        g = lambda k: cell(r[H[k]])
        code = g('13桁の固有コード')
        if isinstance(code, (int, float)): code = str(int(code)).zfill(13)
        row = {'id': int(g('ID')), 'name': g('名前'), 'el': g('属性'), 'imageId': int(g('画像ID（共通）')), 'sizeCell': g('大きさ（記入）'),
               'desc': g('説明') or '', 'skill': g('固有技'), 'skEl': g('固有技の属性'), 'skType': g('固有技の種別'),
               'code': str(code).strip() if code else None, 'hash': (str(g('照合値（自動）')).strip() if '照合値（自動）' in H and g('照合値（自動）') else None), 'warn': g('警告する階') if '警告する階' in H else None, 'sc': {}}
        for ja, key in SCENES:
            row['sc'][key] = {'skills': [g(f'{ja}：技A'), g(f'{ja}：技B')], 'power': g(f'{ja}：固有技の威力'),
                              'vals': [g(f'{ja}：{k}') for k, _ in STAT]}
        out.append(row)
    own = {r['id']: r for r in out if r['imageId'] == r['id']}
    for r in out:
        sz = own[r['imageId']]['sizeCell'] if r['imageId'] in own else None
        r['size'] = sz if sz in ('特大', '大', '中', '小', '極小') else None   # 空欄＝特大（データには入れない）
    return out

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    master_path, out = args[0], args[1]
    master = read_master(master_path)
    S = json.load(open(f'{out}/skills.json', encoding='utf8'))['skills']
    sid = {s['name']: i for i, s in enumerate(S)}
    mons, errs, skipped = [], [], []
    # 他の固有モンスターの固有技を、技A・技Bに使えるようにする：固有技の名前 → 技の定義（持ち主の、属性・種別・威力（タワー用）と、効果）。持ち主は、本体の行（IDが小さい順）
    UOWN = {}
    for o in sorted(master, key=lambda x: (x['imageId'] != x['id'], x['id'])):
        if o['skill'] in SKILLS and o['skill'] not in UOWN and o['skEl'] in EL and o['skType'] in TY and o['sc']['tower']['power'] is not None:
            UOWN[o['skill']] = {'name': o['skill'], 'el': EL[o['skEl']], 'type': TY[o['skType']], 'power': int(o['sc']['tower']['power']), 'effects': SKILLS[o['skill']][1], 'text': SKILLS[o['skill']][0]}
    for r in master:
        who = f"{r['name']}（ID{r['id']}）"
        tw = r['sc']['tower']
        no_tower = not any(tw['vals']) and not any(tw['skills'])      # タワー用が空欄＝タワーには出ない（召喚用だけ）
        al = r['sc']['ally']
        if no_tower and not any(al['vals']):
            skipped.append((r['id'], r['name'], 'タワー用も召喚用も空欄')); continue
        if r['skill'] not in SKILLS: errs.append(f"{who}：固有技「{r['skill']}」の効果のコードが未登録です（新しい固有技は、コードを足す必要があります）"); continue
        if r['el'] not in EL or r['skEl'] not in EL or r['skType'] not in TY: errs.append(f'{who}：属性・種別を確認してください'); continue
        text, eff = SKILLS[r['skill']]
        def scene(key):
            """場面ごとの設定。ストーリー用は、空欄の項目をタワー用で補う。召喚用は、技A・技B・威力をタワー用で補い、ステータスは6項目すべて必要"""
            sc = r['sc'][key]
            sk = [sc['skills'][i] or tw['skills'][i] for i in (0, 1)]
            if key != 'tower' and no_tower and key == 'story': return None
            for n in sk:
                if n is None: missing.append((r['id'], r['name'], f'{key}：技A・技Bが空欄')); return 'skip'
                if n not in sid and n not in UOWN: errs.append(f"{who}（{key}）：技「{n}」が、技一覧にも、固有技の一覧にもありません"); return None
            pw = sc['power'] if sc['power'] is not None else tw['power']
            if pw is None: errs.append(f'{who}（{key}）：固有技の威力が空欄です'); return None
            vals = sc['vals'] if key == 'tower' else [v if v is not None else (tw['vals'][i] if key == 'story' else None) for i, v in enumerate(sc['vals'])]
            if key == 'ally':
                if all(v is None for v in vals): return None            # 召喚用ステータスが空欄＝まだ召喚できない
                if any(v is None for v in vals): errs.append(f'{who}（召喚）：ステータスが一部だけ入っています。6項目すべて入れるか、すべて空欄にしてください'); return None
            if any(v is None for v in vals): errs.append(f'{who}（{key}）：ステータスが空欄です'); return None
            vals = [t(v) for (k, t), v in zip(STAT, vals)]
            return {'skills': [sid[n] if n in sid else UOWN[n] for n in sk],   # 技一覧の技は番号、固有技は、定義をそのまま入れる
                     'power': int(pw), 'stats': dict(zip(['hp', 'atk', 'mat', 'spd'], vals[:4])), 'res': dict(zip(['phys', 'mag'], vals[4:]))}
        missing = []
        T, St, A = (None, None, None) if False else (scene('tower') if not no_tower else None, scene('story'), scene('ally'))
        if 'skip' in (T, St, A):
            skipped.extend(missing); continue                         # 技A・技Bが空欄の行は、取り込まない（理由を出す）
        if T is None and not no_tower: continue
        if T is None and A is None: continue
        base = T or A                                                   # タワーに出ない個体は、召喚用の値を、基本の値にする
        m = {'id': r['id'], 'name': r['name'], 'el': EL[r['el']], 'imageId': r['imageId'],
             'unique': {'name': r['skill'], 'el': EL[r['skEl']], 'type': TY[r['skType']], 'power': base['power'], 'effects': eff, 'text': text},
             'skills': base['skills'], 'stats': base['stats'], 'res': base['res'],
             'story': {k: St[k] for k in ('skills', 'power', 'stats', 'res')} if St else None,
             'desc': r['desc'], 'image': f"images/monsters/M{r['imageId']}_F.png"}
        if r['size']: m['size'] = r['size']
        if no_tower: m['noTower'] = True                                 # タワーの敵としては使えない（召喚用だけ）
        if A: m['ally'] = {k: A[k] for k in ('skills', 'power', 'stats', 'res')}
        if r['code']:
            c = r['code']
            if not re.fullmatch(r'\d{13}', c): errs.append(f'{who}：コードは、数字13桁にしてください')
            elif check_ok(c): errs.append(f'{who}：13桁目が合っているコードです。正規の商品のバーコードと重なるおそれがあるので、使えません（13桁目が合わない番号にしてください）')
            m['codeHash'] = code_hash(c)   # コードそのものは、入れない
            if r['hash'] and r['hash'] != m['codeHash']: errs.append(f'{who}：13桁の固有コードが、いまのゲームの照合値と合いません（控えが違うか、打ち間違い）。新しいコードにしたいときは、「照合値（自動）」の欄を空にしてください')
        elif r['hash']: m['codeHash'] = r['hash']                           # 控えのコードがなくても、いまのゲームの照合値は引き継ぐ（コードの作り直しで、配ったコードが使えなくなるのを防ぐ）
        if r['warn'] is not None:                                          # 警告する階（召喚できる個体だけ）
            try:
                wf = int(r['warn']); assert wf >= 1 and wf == float(r['warn'])
            except (ValueError, TypeError, AssertionError):
                errs.append(f"{who}：警告する階は、1以上の整数にしてください（いまの値：{r['warn']}）"); wf = None
            if wf and A and (r['code'] or r['hash']): m['warnFloor'] = wf
        mons.append(m)
    ids = [m['id'] for m in mons]
    if len(ids) != len(set(ids)): errs.append(f'番号が重複：{sorted({i for i in ids if ids.count(i) > 1})}')
    allc = [r['code'] for r in master if r['code']]
    if len(allc) != len(set(allc)): errs.append('13桁のコードが、重複しています')
    for i, a in enumerate(allc):
        for b in allc[i + 1:]:
            if re.fullmatch(r'\d{13}', a) and re.fullmatch(r'\d{13}', b) and sum(x != y for x, y in zip(a[:12], b[:12])) < 6:
                errs.append('別々のコードどうしが、似すぎています（12桁のうち、違うのが6桁未満）。打ち間違いで、別のモンスターになるおそれがあります'); break
    if errs: raise SystemExit('\n'.join(dict.fromkeys(errs)))
    json.dump({'version': 3, 'monsters': sorted(mons, key=lambda m: m['id'])}, open(f'{out}/uniques.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print(f"固有モンスター {len(mons)} 体 → {out}/uniques.json（ストーリー用あり：{sum(1 for m in mons if m['story'])} 体／コードあり：{sum(1 for m in mons if m.get('codeHash'))} 体／召喚できる：{sum(1 for m in mons if m.get('codeHash') and m.get('ally'))} 体）")
    if skipped: print('取り込まなかった行：', skipped)

if __name__ == '__main__': main()
