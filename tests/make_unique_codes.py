# 固有モンスターの13桁コードを、乱数でつくって、管理表（Excel）の空欄に入れる。すでに入っているコードは、変えない。
# 使い方：python3 tests/make_unique_codes.py 固有モンスター管理表.xlsx
#   ・「エラーになる番号」＝13桁だが、13桁目（確認用の数字）が合わない番号。ゲームは、これを、ふつうの入力では弾くので、
#     正規の商品のバーコード（13桁目が必ず合う）と、重ならない
#   ・暗号用の乱数（secrets）で、1体ずつ、別々に作る。IDや、ほかのコードとの規則性は、持たせない
#   ・見分けやすい並び（同じ数字が続く・連番・同じ数字が多い）は、使わない。ほかのコードと、10桁中5桁以上は、同じにならないようにする（打ち間違いで、別のコードに当たらない）
#   ・コードをつくるのは、図鑑の本体の行（画像IDとIDが同じ行）。別の姿（915〜917）には、つくらない
import sys, secrets, re, openpyxl
sys_rand = secrets.SystemRandom()

def check_digit(body12):
    return (10 - sum(int(c) * (3 if i % 2 else 1) for i, c in enumerate(body12)) % 10) % 10

def plain(code):
    d = [int(c) for c in code]
    if any(d.count(x) >= 4 for x in range(10)): return False                       # 同じ数字が、4回以上
    for i in range(len(d) - 2):
        if d[i] == d[i + 1] == d[i + 2]: return False                                 # 同じ数字が、3つ続く
    for i in range(len(d) - 3):
        w = d[i:i + 4]
        if all(w[k + 1] - w[k] == 1 for k in range(3)) or all(w[k] - w[k + 1] == 1 for k in range(3)): return False   # 連番
    return d[0] != 0

def new_code(existing):
    while True:
        body = ''.join(str(sys_rand.randrange(10)) for _ in range(12))
        wrong = [x for x in range(10) if x != check_digit(body)]
        code = body + str(sys_rand.choice(wrong))
        if not plain(code) or code in existing: continue
        if any(sum(a != b for a, b in zip(code[:12], o[:12])) < 6 for o in existing): continue   # 12桁のうち、6桁以上は、ちがう
        return code

def main():
    path = sys.argv[1]
    wb = openpyxl.load_workbook(path); ws = wb['固有モンスター']
    H = {c.value: c.column for c in ws[1] if c.value}
    ci, ii, di = H['13桁の固有コード'], H['ID'], H['画像ID（共通）']
    hi = H.get('照合値（自動）')   # 照合値が入っている行（いまのゲームで使っているコード）は、作り直さない
    have = {str(ws.cell(r, ci).value) for r in range(2, ws.max_row + 1) if ws.cell(r, ci).value}
    made = 0
    for r in range(2, ws.max_row + 1):
        if ws.cell(r, ii).value is None or ws.cell(r, ii).value != ws.cell(r, di).value: continue
        if ws.cell(r, ci).value or (hi and ws.cell(r, hi).value): continue
        c = new_code(have); have.add(c); ws.cell(r, ci).value = c; ws.cell(r, ci).number_format = '@'; made += 1
    wb.save(path); print(f'コードを {made} 個つくりました → {path}')

if __name__ == '__main__': main()
