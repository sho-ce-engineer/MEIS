## プロジェクト概要 / Overview
本PJは、病院やクリニックで臨床工学技士（もしくは医療スタッフ）が医療機器の管理およびその点検記録管理をペーパーレスで完遂できるようにするWEBアプリケーションです。
- **フレームワーク**: Nuxt3 モノリス
- **データベース**: PostgreSQL(Neon)
- **主要ライブラリ**: vuetify、nuxt-security、@sidebase/nuxt-auth、jsonwebtoken、date-fns、resend、wanakana、xlsx
- **環境設定**: 環境変数は `.env` ファイルで管理（機密情報はコードに直書きしない）

## 開発環境セットアップ / Development Setup
1. 依存関係のインストール
   ```bash
   npm install --legacy-peer-deps
   ```
   `--legacy-peer-deps`が必要な理由：`@sidebase/nuxt-auth`→`next-auth`のpeer依存や、`drizzle-orm`のoptional peer（react-native向けSQLiteドライバ）が、本PJでは使わないパッケージと衝突するため。実害はない。
2. `.env`ファイルをプロジェクトルートに作成し、以下の環境変数を設定する
   - `DATABASE_URL` / `PGHOST` / `PGPORT` / `PGDATABASE` / `PGUSER` / `PGPASSWORD`：Neon PostgreSQLの接続情報
   - `SECRET_KEY`：JWT署名用の秘密鍵
   - `NUXT_PUBLIC_RECAPTCHA_SITEKEY` / `RECAPTCHA_SECRET_KEY`：reCAPTCHA
   - `RESEND_API_KEY` / `EMAIL_SERVICE_USER` / `EMAIL_SERVICE_OWNER`：メール送信（Resend）
   - `FRONTEND_URL` / `NODE_ENV`
     - `FRONTEND_URL`は認証（`auth.baseURL`）にも使う。ビルド時に値が埋め込まれるため、本番ではビルド環境にも設定する
3. 開発サーバー起動
   ```bash
   npm run dev
   ```
   `http://localhost:3000`で起動する。

## テストの実行方法 / Testing
サーバーサイド（Hono middleware等）のテストにはVitestを使用する。
```bash
npm run test
```
Vue側（frontend）のテストは現時点で未整備。

## テストユーザー
| 項目           | メールアドレス   |パスワード|
| -------        | ------------ |------|
| generalユーザー | test@test.jp  | test123  |
| adminユーザー   | test@test.com | password |

## 設計方針
下記を"基本"設計方針とする。ただし、事例によってその境界は都度判断するものとする
- バックエンドの設計は、Clean Architecture
- バックエンドとフロントエンドの責務の分担は、Container/Presentationalパターンの考え方に倣う
  - バックエンドは処理を行い、結果を事実（状態・値）として返す
  - 画面に出す文面や表示方法は、フロントエンドで決める

### 設計判断の記録（ADR）
- PJ全体に長く効く設計判断は、ADRとして`docs/decisions/`に記録する
- 書く基準・フォーマット・運用ルールは [docs/decisions/README.md](docs/decisions/README.md) を参照
- 設計・アーキテクチャに関わる変更の前に、`accepted`のADRを確認すること

## コードスタイル / Code Style
- フォーマッター、リンター: **Biome** を使用（`npx biome check --write .` でソースコードを整形・import整理）
- ブランチ名は <type>/<内容をkebab-case> とし、typeはConventional Commitsのtype語彙（feat/fix/chore/refactor/docsなど）から選ぶ。
    -  例: feat/add-login-form
- `server/v2/`配下のコーディング規約は [server/v2/AGENTS.md](server/v2/AGENTS.md) を参照


## セキュリティ方針 / Security
- **秘密情報は厳重に管理**: APIキーやパスワードなど秘密情報は`.env`や環境変数から読み込み、絶対にGitに含めない
- **ローカル開発でのメール送信（Resend）**:開発時に招待メール等の送信を動作確認する際は、実在アドレス宛に送らず、必ず`to`をResend予約のテストアドレス（例: `delivered@resend.dev`）に差し替えて実行する

## 進め方 / Workflow
- 順番は、Hono移行（v1の削除と、v2の仕上げ）を先に完了し、そのあとフロントをNextへ移す
- **判断が要らない作業は、issueを作り、PRを出すところまで指示を待たずに進めてよい**。承認は、PRのレビューとマージで行う
  - 例：決まっている設計への変更、再現できた不具合の修正、テストの追加、互換範囲の依存の更新、文書の食い違いの修正
- **次のものは、進める前にユーザーに確認する**
  - 決まっている設計を変えること、業務の規則が決まっていない動き、機能の追加・廃止
  - 依存のメジャー更新や入れ替え
  - 本番の環境やDBへの接続・変更、既存データの書き換え方
  - PRのマージ、リポジトリの設定の変更
- 後から戻せる判断で迷ったら、よいと思う案で進め、PRの本文に、選んだ案・理由・別の案を書く
- 担当外の問題を見つけたら、そのPRでは直さず、issueにする

### 並行して作業するとき
- 始める前に、開いているPRが触るファイルを確認する。同じファイルを触る作業は、先のPRのマージを待つ
- `server/db/schema.ts`を変えるPRが重なったら、先にマージされたほうを正とする。後のPRはmainを取り込み、自分のマイグレーションを消して`npx drizzle-kit generate`で作り直す

### 公開リポジトリに書かないもの
コード・issue・PRのどれにも、秘密情報、個人のパス、実在の施設のデータ、未修正の脆弱性の手順や影響を書かない

## Commit & PR
- mainに直接Commitしない。ブランチを作り、PRを出す
- 基本的に、1 PR = 1 issue とする
- 実装とテストは別Commitとする
- Commit時のタイトルは、Conventional Commitsに準拠する
    - 例）<type>(対象レイヤー、apiやwebなど): < 日本語で一行で完結にまとめる >
    - 例）大きなPJのissueの場合は、「<type>(対象レイヤー/PJの略):~」
- 詳細な内容は箇条書きで、日本語で簡潔にまとめる。AIのシグネチャは含まない
- コミットメッセージは"何をしたか"だけ書く。"なぜそう設計したか"はPR descriptionで説明する（PJ全体に効く判断はADRに記録し、PRからリンクする）
- PRを出す前に`npm run lint`・`npm run typecheck`・`npm run typecheck:server`・`npx vitest run`を通す
- PRの本文には、確かめたことと、**確かめていないこと**を書く
  - DBへの問い合わせを変えたら、実際のPostgreSQL（PGliteを含む）で動かして確かめる。今のテストはDBをモックにしているため、結合や絞り込みの誤りを見つけられない
  - 画面、または画面が呼ぶAPIを変えたら、ブラウザで操作して確かめる
  - スキーマを変えたら、適用の前に確認する項目と、適用の順番を書く

## 参考文献
FWもしくはライブラリについて調べる際は、以下のような公式ソースをベースに検討すること。
- Nuxt:https://nuxt.com/docs/3.x/getting-started/introduction
- Hono:https://hono.dev/docs/
- drizzle ORM:https://orm.drizzle.team/docs/overview
- zod:https://zod.dev/
- nuxt-security:https://nuxt-security.vercel.app/getting-started/installation