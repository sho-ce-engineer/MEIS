# server/v2 コーディング規約

決めた理由は [docs/decisions/](../../docs/decisions/README.md) のADRを参照。

> 各機能は、前の構造（`{機能}/{API}/service.ts`・`domain.ts`）から、この規約の構造へ順に移している。まだ移していない機能を直すときは、その機能の今の構造に合わせる。

## 層の役割

| 層 | ファイル | やること | やらないこと |
| --- | --- | --- | --- |
| HTTP | 機能の`router.ts` | URL・メソッド、入力の確認、usecaseを呼ぶ、結果をステータスとJSONにする、管理者用のAPIに`requireAdmin`を付ける | DB・メールに触る。業務の判断 |
| 業務の手順 | 各APIの`usecase.ts` | 1つの業務の手順を組み立て、結果を事実（値・状態）として返す | HTTPを知る。画面の文面を作る。SQLを書く |
| DBへの問い合わせ | 各APIの`drizzle-repository.ts` | Drizzleで問い合わせる。DBのエラーを業務のエラーに変える | 業務の判断。HTTPを知る |
| 入力の形 | 各APIの`request-schema.ts` | Zodで入力の形を定義する | |
| 共有の部品 | `lib/` | 業務の規則などの小さな関数 | |

- 依存の向きは、router → usecase → drizzle-repository。下の層から上の層を読み込まない
- インターフェースや依存性の注入は使わない。usecaseはrepositoryの関数を直接読み込む

## ディレクトリ

```
server/v2/
├── app.ts                          ← APIの組み立て（URL・middleware・各router・エラーの処理）
├── lib/                            ← v2全体で共有する部品
├── auth/                           ← ログインの仕組み
├── accounts/                       ← 新規登録（ログイン前に使う）
└── features/{機能}/
    ├── router.ts                   ← その機能の全APIのHTTPの部分
    ├── drizzle-shared-repository.ts ← 複数のAPIで使う問い合わせ（必要になったら作る）
    ├── lib/                        ← 機能の中で共有する部品（1部品1ファイル）
    └── {API}/                      ← 1エンドポイント1ディレクトリ
        ├── request-schema.ts       ← 入力が無いAPIでは置かない
        ├── usecase.ts
        └── drizzle-repository.ts
```

- APIのディレクトリは、機能の下にそのまま並べる。読み書きや管理者用かどうかで段を増やさない
- `inspection`だけは、中心のテーブルで`items/`・`results/`に分け、それぞれが上の形を持つ
- 機能をまたぐ問い合わせの重複は、まずは許す

## 名前

- ファイル・ディレクトリはケバブケース。型はPascalCase、変数・関数はcamelCase
- APIのディレクトリは、何をするかで付ける。親の機能の名前は繰り返さない（`equipment/list`・`equipment/list-types`）
  - 基本は`list`・`get`・`add`・`update`・`delete`。収まらないものは`copy`・`import`などの動詞
- 関数名は省略しない（`listEquipment`・`addInspectionItem`）。検索やログで、どの機能のものか区別するため
- 引数の型は`関数名 + Params`、入力の形は`動詞 + 対象 + RequestSchema`

## URL

- 対象を表す名詞だけにし、動詞を入れない。動詞の役割はHTTPメソッドが受け持つ
- `/api/v2/auth/*`は`@sidebase/nuxt-auth`が受け持つので、Honoのルートを定義しない

## エラー

- 業務のエラーは`AppError`を投げる（`lib/app-error.ts`）。`code`の一覧は`types/api-error.ts`、ステータスへの変換は`lib/error-handler.ts`の表で行う
- 500に変えるためだけのtry/catchを書かない。予期しないエラーは`error-handler.ts`が記録して返す
- DBの一意制約の違反は、repositoryで`AppError`に変える。エラー番号（`23505`）だけでなく、制約の名前も見る
- 入力の独自の検証は、`ctx.addIssue({ code: 'custom', params: { reason: 'invalid_format' } })`のように理由を渡す
- 画面の文面は返さない。新しい`code`を返すようにしたら、`utils/getApiErrorMessage.ts`に文面を足す

## DB・ID・状態

- DBの接続は、処理の中で`getDb()`から受け取る（`~/server/db`）。`db`を直接読み込まない
- システムが作るIDは`crypto.randomUUID()`
- リクエストをまたぐ状態を、サーバーのメモリにためない。サーバーのファイルも読まない（Cloudflare Workersへ移すため）

## テスト

- 実装と同じ階層に`〇〇.test.ts`を置く
- `router.test.ts`はusecaseを、`usecase.test.ts`はrepositoryを`vi.mock`で差し替える
- 問い合わせの正しさは、実DBを使う [tests/api/](../../tests/README.md) で確かめる
- 管理者用のAPIには、一般のユーザーで403になるテストを書く

## 日付・日時
- DBの日付・日時の列は、すべて`timestamptz`（Drizzleでは`timestamp(…, { withTimezone: true, mode: 'string' })`）とする。`date`型は使わない
- 日付だけの値（購入日など）は、日本時間のその日の0時として保存する
  - 時差の付いた日時（例：`2026-10-14T15:00:00.000Z`）は、その時点のまま保存する
  - 時差の無い日付（例：`2026-10-15`）は、受け取るときに日本時間の0時に直す
- 日付だけを返すときは、`formatInTimeZone(value, 'Asia/Tokyo', 'yyyy-MM-dd')`で日本時間の日付に直して返す
