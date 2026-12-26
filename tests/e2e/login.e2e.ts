import { expect, login, test } from './support/test';

test('ログインすると、ダッシュボードが開く', async ({ page, account }) => {
  await login(page, account.email);

  await expect(
    page.getByRole('heading', { name: 'ダッシュボード' }),
  ).toBeVisible();
});

test('パスワードが違うと、ログインできない', async ({ page, account }) => {
  await login(page, account.email, 'wrong-password');

  await expect(
    page.getByText('メールアドレスまたはパスワードが正しくありません'),
  ).toBeVisible();
  await page.goto('/equipment/EquipmentLedger');
  await expect(page).toHaveURL((url) => url.pathname === '/');
});
