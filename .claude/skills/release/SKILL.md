---
name: release
description: MEISを本番に出すときの手順。releaseブランチを進めるとき、本番のデプロイやマイグレーションの適用、本番を前の版に戻すときに使う。
---

# 本番に出す手順

- `main`：レビュー済みの変更が入る。マージしても本番は変わらない
- `release`：本番に出す版。Renderはこのブランチをデプロイする

`release`には直接コミットせず、`main`にある版まで進めるだけにする。

## 1. 出す前に確かめる

- [ ] 出す内容：`git fetch origin && git log --oneline origin/release..origin/main`
- [ ] 適用されるマイグレーション：`git diff --stat origin/release origin/main -- drizzle/`
- [ ] マイグレーションがあるなら、PRの本文に書いた「適用の前に確かめること」を済ませた
- [ ] マイグレーションがあるなら、NeonでDBのバックアップ（ブランチ）を作った

## 2. 本番に出す

出すタイミングはユーザーが決め、ユーザーが操作する。AIは、頼まれない限りこのworkflowを動かさない。

GitHubの[Actions → Release](https://github.com/sho-ce-engineer/MEIS/actions/workflows/release.yml)で「Run workflow」を押す。マイグレーションがあるときは、バックアップのチェックを付ける（付けないと、何もせずに止まる）。

- `.github/workflows/release.yml`が`release`を`main`の最新まで早送りし、Renderの自動デプロイが動く
- `release`へのPRは作らない。squashでマージすると`main`と履歴が分かれ、次から進められなくなる
- 「mainに無いコミットがある」と出て止まったら、force pushをせず、原因を確かめる

## 3. デプロイの中で起きること

Renderの設定は次のとおり。

| 項目 | 値 |
| --- | --- |
| Branch | `release` |
| Build Command | `npm install && npm run build && npm run db:migrate` |
| Auto-Deploy | On Commit |

- `db:migrate`（`scripts/migrate.mjs`）は、未適用のマイグレーションをまとめて1つのトランザクションで適用する。失敗したら全部取り消され、デプロイも失敗して、前の版が動き続ける
- 適用の記録が無い既存のDBでは、`0000`を適用済みと記録してから、`0001`以降を適用する
- 適用のあと、新しい版に切り替わるまでの間は、前の版が新しい形のDBで動く

## 4. 出したあとに確かめる

- [ ] ビルドのログに、`[migrate] N件のマイグレーションを適用しました`が出ている（Nは1で見た数）
- [ ] ログイン、機器台帳、点検履歴を開ける

## 5. 戻す

- 画面やAPIの不具合：Renderの画面で、前のデプロイにRollbackする。DBは戻らないので、前の版が新しい形のDBでも動くかを先に確かめる
- DBの不具合：1で作ったバックアップから戻す
