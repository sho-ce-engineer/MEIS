import { formatInTimeZone } from 'date-fns-tz';
import { expect, open, test } from './support/test';

const LEDGER = '/equipment/EquipmentLedger';

test('機器を登録すると、台帳に出る', async ({ loggedInPage: page }) => {
  await open(page, LEDGER);
  await page.getByRole('button', { name: '新規機器追加' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('院内管理ID').fill('ME-001');
  await dialog.getByLabel('機器種別').fill('輸液ポンプ');
  await dialog.getByLabel('メーカー').fill('テルモ');
  await dialog.getByLabel('機器名称').fill('テルフュージョン');
  await dialog.getByLabel('型番').fill('TE-171');
  await dialog.getByLabel('シリアル番号').fill('SN-001');
  await dialog.getByRole('textbox', { name: '購入日' }).click();
  await page.getByRole('button', { name: '15', exact: true }).click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await dialog.getByRole('button', { name: '保存する' }).click();

  const row = page.getByRole('row').filter({ hasText: 'ME-001' });
  await expect(row).toContainText('テルフュージョン');
  // カレンダーは今月が開く。選んだ日が、日本時間のままずれずに出る
  await expect(row).toContainText(
    `${formatInTimeZone(new Date(), 'Asia/Tokyo', 'yyyy-MM')}-15`,
  );
});

test('Excelを取り込むと、台帳に出る', async ({ loggedInPage: page }) => {
  await open(page, '/equipment/EquipmentImportXlsx');
  await page
    .locator('input[type="file"]')
    .setInputFiles('tests/e2e/fixtures/ledger.xlsx');
  await page
    .getByRole('button', { name: 'データを承認してアップロード' })
    .click();
  await expect(
    page.getByText('データが正常にアップロードされました。'),
  ).toBeVisible();

  await open(page, LEDGER);
  const rows = page.getByRole('row');
  await expect(rows.filter({ hasText: 'XL-001' })).toContainText('2024-04-01');
  await expect(rows.filter({ hasText: 'XL-002' })).toContainText('PB980');
});
