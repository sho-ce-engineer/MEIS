// routerか権限のテストを書き換えたあとに、requireAdminを付けたAPIと403のテストがそろっているかを確かめる。
// そろっていなければ、終了コード2でClaudeに知らせる。
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { text } from 'node:stream/consumers';

const TEST_FILE = 'tests/api/access.test.ts';
const TARGET =
  /^(.*)\/(?:server\/v2\/(?:.+\/)?(?:router|app|require-admin)\.ts|tests\/api\/access\.test\.ts)$/;

const { tool_input: toolInput } = JSON.parse(await text(process.stdin));
const root = toolInput?.file_path?.replaceAll('\\', '/').match(TARGET)?.[1];
if (!root) process.exit(0);

const vitest = `${root}/node_modules/vitest/vitest.mjs`;
if (!existsSync(vitest)) {
  console.error('npm installがまだのため、管理者用のAPIの確認を飛ばしました。');
  process.exit(1);
}

const { status, stdout, stderr } = spawnSync(
  process.execPath,
  [vitest, 'run', TEST_FILE, '--reporter=dot'],
  { cwd: root, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } },
);
if (status === 0) process.exit(0);

console.error(
  [
    `${TEST_FILE}が失敗しました。書き換えの途中なら、終わったあとに通ることを確かめてください。`,
    '管理者用のAPIには、router.tsでrequireAdminを付け、このテストのadminRoutesに足します。',
    `${stdout}\n${stderr}`.slice(-3000),
  ].join('\n'),
);
process.exit(2);
