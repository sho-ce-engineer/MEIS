import { addEquipment, addInspectionItem } from '../support/seed';
import { expect, open, test } from './support/test';

test('点検を保存すると、履歴に結果が出る', async ({
  loggedInPage: page,
  db,
  account: { facilityCode, userName },
}) => {
  await addEquipment(db, { equipmentId: 'ME-001', facilityCode });
  await addInspectionItem(db, {
    inspectionItemId: `${facilityCode}-1`,
    facilityCode,
    inspectionItem: '外観に傷がない',
  });
  await addInspectionItem(db, {
    inspectionItemId: `${facilityCode}-2`,
    facilityCode,
    inspectionItem: '流量',
    inspectionItemCategory: '実測点検',
    inspectionComponentType: 'InspectionCustomNumber',
    suffix: 'mL/h',
  });

  await open(page, '/inspection/AddInspection');
  await page
    .getByRole('textbox', { name: '院内IDを入力してください。' })
    .fill('ME-001');
  await page.getByRole('option', { name: 'ME-001' }).click();
  await expect(page.getByText('SN-ME-001')).toBeVisible();
  await page.getByRole('button', { name: '点検を開始する' }).click();
  await page.getByRole('checkbox', { name: '外観に傷がない' }).check();
  await page.getByRole('spinbutton').fill('99.5');
  await page.getByRole('button', { name: '保存する' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: '保存する' })
    .click();
  await expect(
    page.getByText('点検結果が正常に保存されました。'),
  ).toBeVisible();

  await open(page, '/inspection/InspectionHistory');
  const row = page.getByRole('row').filter({ hasText: 'ME-001' });
  await expect(row).toContainText('日常点検');
  await expect(row).toContainText(userName);
  await row.click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '外観に傷がない' }).click();
  await expect(dialog.getByText('点検結果：OK')).toBeVisible();
  await dialog.getByRole('button', { name: '流量' }).click();
  await expect(dialog.getByText('点検結果：99.5')).toBeVisible();
});
