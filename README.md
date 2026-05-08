# TaxiBoost AI なる専用 / Vercel公開版

## ファイル構成
- `index.html` 画面
- `style.css` デザイン
- `app.js` アプリ動作
- `api/coach.js` Claude APIを安全に呼ぶサーバー側処理
- `manifest.webmanifest` iPhoneホーム画面追加用

## Vercelで公開する手順
1. GitHubで新しいリポジトリを作る
2. このフォルダの中身を全部アップロード
3. VercelでそのGitHubリポジトリをImport
4. Vercelの Project Settings → Environment Variables に追加
   - Name: `ANTHROPIC_API_KEY`
   - Value: 自分のAnthropic APIキー
5. 任意でモデル変更
   - Name: `ANTHROPIC_MODEL`
   - Value: `claude-sonnet-4-5` など
6. Deploy
7. iPhone SafariでURLを開く → 共有 → ホーム画面に追加

## 注意
APIキーは絶対に `index.html` や `app.js` に書かない。
