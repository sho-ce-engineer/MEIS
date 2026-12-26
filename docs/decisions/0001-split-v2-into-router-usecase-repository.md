---
status: accepted
date: 2026-12-26
---

# server/v2をrouter・usecase・repositoryに分け、インターフェースは挟まない

## 背景と課題

`router.ts`が業務の手順まで持ち、`service.ts`はDBへの問い合わせだけになっていて、層の名前と役割がずれていた。業務の手順をどこに書き、層の間をどうつなぐか？

## 検討した選択肢

* router・usecase・repositoryに分け、関数を直接読み込む
* 3つに分け、usecaseとrepositoryの間にインターフェースを挟んで外から渡す
* 今の構造（router・service・domain）を続ける

## 決定

採用案：「router・usecase・repositoryに分け、関数を直接読み込む」。理由：業務の手順を、HTTPとSQLのどちらも知らない場所に置ける。DBを差し替える予定が無く、テストは`vi.mock`で差し替えられるため、インターフェースと注入の仕組みを足す得は小さい。

### 影響

* 良い点：招待や新規登録のような、複数の処理を組み立てる手順を1か所で読める
* 良い点：画面のフレームワークを替えても、usecaseより下は変わらない
* 悪い点：手順が無い単純なAPIでも、repositoryを呼ぶだけの`usecase.ts`を置く
* 悪い点：usecaseがDrizzleのrepositoryに直接依存する
