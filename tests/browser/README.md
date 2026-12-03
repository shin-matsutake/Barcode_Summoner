# ブラウザでの確認（本物のChromiumで、画面を動かす）
- 実行の前に：プロジェクトの一番上で `python3 -m http.server 8123` を、**同じコマンドの中で**起動する（別の呼び出しでは、止まる）。
- Playwright は `/opt/npm-tools/node_modules/playwright`、Chromium は `/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`（この開発環境のもの）。
- 画面を直接開く：`import('/js/main.js?v=版')` の `go(画面名, 引数)`。保存データは `import('/js/storage.js?v=版')` の `update`。版は `js/version.js` の BUILD。
- `story_e2e.mjs`：二幕の召喚・三幕の名前入力・プロフィール・模擬戦（負けたとき）。`fix_e2e.mjs`：BGMの切り替え・制限時間・相性図・メッセージの札・ストックの技の表記。`intro_e2e.mjs`：バトル開始演出の効果音の時刻。
- 音・画像のファイルは、開発用zipに入っていない（画像は、色つきの丸と漢字で出る。音は、読み込みの時刻だけ確認できる）。
- 固有コードの試験：`data/uniques.json` を `page.route` で差し替え、1体の `codeHash` を、試験用のコードの sha256（`'barcode-summoner:unique:' + コード`）にする。
