import { describe, expect, it } from 'vitest';
import { useInspectionEntry } from './useInspectionEntry';

// 1台目の機器で点検を始め、結果と備考まで入力した状態を作る
const startInspection = () => {
  const entry = useInspectionEntry();
  entry.inputEquipmentId.value = 'ME-001';
  entry.equipment.value = {
    equipmentType: '輸液ポンプ',
    equipmentName: 'ポンプA',
    equipmentModel: 'MODEL-A',
    equipmentSerialNumber: 'SN-001',
  };
  entry.disabled.value = false;
  entry.inspectionItems.value = [
    {
      inspectionItemId: 'item-a',
      inspectionItem: '外観',
      inspectionItemDescription: '破損がないこと',
      inspectionItemCategory: 'exterior',
      inspectionComponentType: 'check',
      suffix: null,
      min: null,
      max: null,
      lowerLimit: null,
      upperLimit: null,
    },
  ];
  entry.inputResult.value['item-a'] = true;
  entry.inputNotes.value['item-a'] = { notes: '1台目の備考' };
  return entry;
};

const expectCleared = (entry: ReturnType<typeof useInspectionEntry>) => {
  expect(entry.equipment.value).toBeNull();
  expect(entry.inspectionItems.value).toBeNull();
  expect(entry.inputResult.value).toEqual({});
  expect(entry.inputNotes.value).toEqual({});
  expect(entry.disabled.value).toBe(true);
};

describe('useInspectionEntry', () => {
  it('院内IDが別の機器に変わった場合、前の機器の情報・点検項目・結果・備考をすべて消す', () => {
    const entry = startInspection();

    entry.inputEquipmentId.value = 'ME-002';

    expectCleared(entry);
    expect(entry.inputEquipmentId.value).toBe('ME-002');
  });

  it('同じ院内IDが入り直した場合、入力の途中の内容を残す', () => {
    const entry = startInspection();

    entry.inputEquipmentId.value = 'ME-001';

    expect(entry.inspectionItems.value).toHaveLength(1);
    expect(entry.inputResult.value).toEqual({ 'item-a': true });
    expect(entry.inputNotes.value).toEqual({
      'item-a': { notes: '1台目の備考' },
    });
  });

  it('clearEntryを呼んだ場合、備考も含めてすべて消す', () => {
    const entry = startInspection();

    entry.clearEntry();

    expectCleared(entry);
  });

  it('応答を待つ間に院内IDが変わった場合、別の機器になったと判定する', () => {
    const entry = startInspection();
    const isSameEquipment = entry.trackEquipment();
    expect(isSameEquipment()).toBe(true);

    entry.inputEquipmentId.value = 'ME-002';

    expect(isSameEquipment()).toBe(false);
  });
});
