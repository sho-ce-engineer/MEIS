import { addEquipment } from '../support/seed';
import { expect, open, test } from './support/test';

test('トラブルを報告すると、一覧に出る', async ({
  loggedInPage: page,
  db,
  account: { facilityCode, userName },
}) => {
  await addEquipment(db, { equipmentId: 'ME-001', facilityCode });

  await open(page, '/issues/IssuesReport');
  await page.getByRole('button', { name: '新規報告' }).click();
  const dialog = page.getByRole('dialog').filter({
    hasText: '新規トラブル対応報告',
  });
  await dialog.getByRole('textbox', { name: '院内機器ID' }).fill('ME-001');
  await page.getByRole('option', { name: 'ME-001' }).click();
  await dialog.getByLabel('発生場所').fill('ICU');
  await dialog.getByLabel('不具合トラブル内容').fill('電源が入らない');
  await dialog.getByRole('button', { name: '保存する' }).click();
  await page
    .getByRole('dialog')
    .filter({ hasText: '保存確認' })
    .getByRole('button', { name: '保存する' })
    .click();

  const row = page.getByRole('row').filter({ hasText: '電源が入らない' });
  await expect(row).toContainText('ME-001');
  await expect(row).toContainText('ICU');
  await expect(row).toContainText(userName);
});
