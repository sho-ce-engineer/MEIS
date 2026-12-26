import type { Page } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { inspectionResults } from '~/server/db/schema';
import { addEquipment, addInspectionItem } from '../support/seed';
import { expect, open, test } from './support/test';

const selectEquipment = async (page: Page, equipmentId: string) => {
  await page
    .getByRole('textbox', { name: '院内IDを入力してください。' })
    .fill(equipmentId);
  await page.getByRole('option', { name: equipmentId }).click();
  await expect(page.getByText(`SN-${equipmentId}`)).toBeVisible();
};

const saveInspection = async (page: Page) => {
  const saved = page.waitForResponse('**/api/v2/inspection/results');
  await page.getByRole('button', { name: '保存する' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: '保存する' })
    .click();
  expect((await saved).ok()).toBe(true);
};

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

test('機器を切り替えると、前の機器の点検項目と備考が残らない', async ({
  loggedInPage: page,
  db,
  account: { facilityCode },
}) => {
  await addEquipment(db, { equipmentId: 'ME-001', facilityCode });
  await addEquipment(db, { equipmentId: 'ME-002', facilityCode });
  await addEquipment(db, {
    equipmentId: 'ME-003',
    facilityCode,
    equipmentModel: 'TEC-5600',
  });
  await addInspectionItem(db, {
    inspectionItemId: `${facilityCode}-1`,
    facilityCode,
    inspectionItem: '外観に傷がない',
  });
  await addInspectionItem(db, {
    inspectionItemId: `${facilityCode}-2`,
    facilityCode,
    equipmentModel: 'TEC-5600',
    inspectionItem: '充電できる',
  });
  const startButton = page.getByRole('button', { name: '点検を開始する' });
  const item = page.getByRole('checkbox', { name: '外観に傷がない' });
  const otherModelItem = page.getByRole('checkbox', { name: '充電できる' });

  await open(page, '/inspection/AddInspection');

  // 点検の途中で、別の型番の機器に切り替える
  await selectEquipment(page, 'ME-003');
  await startButton.click();
  await otherModelItem.check();
  await selectEquipment(page, 'ME-001');
  await expect(otherModelItem).toBeHidden();

  // 備考つきで保存したあと、同じ型番の機器を続けて点検する
  await startButton.click();
  await item.check();
  await page.getByRole('button', { name: /外観に傷がない/ }).click();
  await page.getByRole('textbox', { name: '備考' }).fill('1台目の備考');
  await saveInspection(page);
  await selectEquipment(page, 'ME-002');
  await startButton.click();
  await expect(item).not.toBeChecked();
  await item.check();
  await saveInspection(page);

  const saved = await db
    .select({
      equipmentId: inspectionResults.equipmentId,
      inspectionItemId: inspectionResults.inspectionItemId,
      notes: inspectionResults.resultNotes,
    })
    .from(inspectionResults)
    .where(eq(inspectionResults.facilityCode, facilityCode))
    .orderBy(inspectionResults.equipmentId);
  expect(saved).toEqual([
    {
      equipmentId: 'ME-001',
      inspectionItemId: `${facilityCode}-1`,
      notes: '1台目の備考',
    },
    {
      equipmentId: 'ME-002',
      inspectionItemId: `${facilityCode}-1`,
      notes: '',
    },
  ]);
});
