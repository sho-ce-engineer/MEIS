# 変更の図の描き方

目的は、レビューする人が差分を読む前に、何がどう変わるかをつかめること。Mermaidで書くと、GitHubがPRの本文で図として表示する。

## 図を描くか

動き・構造・データの形のどれかが変わるPRでは描く。次のようなPRでは省く。

- 文言・見た目・設定値だけの変更
- 文書だけの変更、依存パッケージの更新、整形
- 1か所の条件を直すだけなど、文章1〜2行のほうが早く伝わる変更

**未修正の脆弱性に関わる仕組みは図にしない。** 公開リポジトリなので、攻撃の経路や、守られていない箇所が読み取れる図は、修正のPRでも載せない。迷ったら載せず、理由も本文に詳しく書かない。

## どの図を選ぶか

| 変わったこと | 図 | Mermaid |
| --- | --- | --- |
| 画面・API・DB・外部サービスのやり取りの順番 | シーケンス図 | `sequenceDiagram` |
| 条件分岐、処理の流れ | アクティビティ図 | `flowchart` |
| テーブル、列、関連 | ER図 | `erDiagram` |
| 状態と、状態が変わる条件 | 状態遷移図 | `stateDiagram-v2` |
| ファイルや層の分け方、依存の向き | コンポーネント図 | `flowchart` |
| 型やクラスの関係 | クラス図 | `classDiagram` |

- 図は1つを基本にし、多くても2つまで。変更の中心を1つ選ぶ
- 変わった箇所と、それを理解するのに要る周りだけを描く。目安は、登場するものが7つ、矢印が12本まで
- コードを読んで描く。確かめていない動きを描かない

## 変わった箇所の示し方

色だけに頼らず、必ず文字でも【追加】【変更】【削除】と書く。図の上には、図からわかることを1文で書く。

前と後を比べないと伝わらないときだけ、「変更前」「変更後」の2つに分ける。変更後だけで伝わるなら、変更後だけを描く。

### シーケンス図

変わった部分を`rect`で囲む。半透明の色にすると、明るい画面でも暗い画面でも読める。

```mermaid
sequenceDiagram
  participant V as 画面
  participant A as API
  participant D as DB
  V->>A: 点検結果を保存
  rect rgba(255, 165, 0, 0.25)
    Note over A,D: 【変更】1つのトランザクションに<br/>まとめる
    A->>D: 点検結果を追加
    A->>D: 次回の点検日を更新
  end
  A-->>V: 保存した結果
```

### アクティビティ図・コンポーネント図

次の`classDef`を使う。文字の色も決めておくと、暗い画面でも読める。

```mermaid
flowchart TD
  A[機器を選ぶ] --> B{入力の途中か}
  B -->|いいえ| D[点検項目を読み込む]
  B -->|はい| C[【追加】入力を空に戻す]
  C --> D
  D -.-> E[【削除】前の機器の備考を残す]
  classDef added fill:#d1f0d9,stroke:#1a7f37,color:#0b3d1a
  classDef changed fill:#ffe8b3,stroke:#9a6700,color:#4d3300
  classDef removed fill:#ffd7d5,stroke:#cf222e,color:#5c0a12,stroke-dasharray:4 3
  class C added
  class E removed
```

### ER図

変わったテーブルと、直接つながるテーブルだけを描く。列は、キーと変わった列だけにする。印は列のコメントに書く。

```mermaid
erDiagram
  equipment_ledger ||--o{ equipment_loans : "貸し出す"
  equipment_ledger {
    varchar equipment_id PK
    varchar facility_code PK
  }
  equipment_loans {
    serial id PK
    varchar equipment_id FK
    timestamptz due_date "【追加】返却の予定日"
  }
```

### 状態遷移図

```mermaid
stateDiagram-v2
  state "貸出中" as loaned
  state "返却済み" as returned
  [*] --> loaned: 貸し出す
  loaned --> returned: 返却する
  returned --> loaned: 【追加】返却を取り消す
```

## 出す前に確かめる

- PRを作ったら、本文の図がGitHubで表示されていることを確かめる。構文に誤りがあると、図の代わりにエラーが出る
  - GitHubの画面を開けない環境では、`mermaid`のパッケージを作業用のフォルダに入れて描画し、GitHubでの表示は「確かめていないこと」に書く
- 記号（`()`、`:`、`;`、`#`など）を含むラベルは`"..."`で囲む
- シーケンス図の`Note`は長いと枠からはみ出すので、`<br/>`で改行する
- `%%{init: ...}%%`でテーマを変えない。GitHubが、見る人の設定に合わせて明るい・暗いを切り替えるため
