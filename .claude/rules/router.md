---
paths:
  - "server/v2/**/router.ts"
---

# APIを足す・変えるとき

- 管理者だけが使うAPIかどうかを判断する。わからなければユーザーに聞く
- 管理者用なら、`router.ts`のそのAPIの定義に`requireAdmin`を付ける（例：`.post('/users', requireAdmin, ...)`）。URLのパターンでは付けない。URLを変えたときに、確認が外れるため
- `tests/api/access.test.ts`の一覧に足す。管理者用なら`adminRoutes`、それ以外なら`routes`
