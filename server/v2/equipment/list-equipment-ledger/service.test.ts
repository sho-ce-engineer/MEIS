import type { Query, SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { describe, expect, it, vi } from 'vitest';
import type { ListEquipmentLedgerParams } from './service';

const selectMock = vi.fn();

vi.mock('~/server/db', () => ({
  db: {
    select: (...args: unknown[]) => selectMock(...args),
  },
}));

const baseParams = {
  facilityCode: 'FAC001',
  page: 1,
  itemsPerPage: 10,
  sortRow: 'equipmentId' as const,
  sortOrder: 'asc' as const,
  filterCriteria: {},
};

function mockListQuery(rows: unknown[]) {
  const offsetMock = vi.fn().mockResolvedValue(rows);
  const limitMock = vi.fn().mockReturnValue({ offset: offsetMock });
  const orderByMock = vi.fn().mockReturnValue({ limit: limitMock });
  const whereMock = vi.fn().mockReturnValue({ orderBy: orderByMock });
  const fromMock = vi.fn().mockReturnValue({ where: whereMock });
  return fromMock;
}

describe('listEquipmentLedger', () => {
  it('DBから取得した行をitemsとして返し、購入日を日本時間のyyyy-MM-ddにし、totalを数値で返す', async () => {
    const listFromMock = mockListQuery([
      {
        equipmentId: 'EQ001',
        equipmentType: 'Diagnostic',
        equipmentManufacturer: 'MedTech',
        equipmentName: '人工呼吸器A',
        equipmentModel: 'VT100',
        equipmentSerialNumber: 'SN001',
        equipmentStatus: 'active',
        acquisitionDate: '2024-11-08 15:00:00+00',
        equipmentMaintenanceContract: null,
      },
    ]);
    const totalWhereMock = vi.fn().mockResolvedValue([{ total: 1 }]);
    const totalFromMock = vi.fn().mockReturnValue({ where: totalWhereMock });

    selectMock
      .mockReturnValueOnce({ from: listFromMock })
      .mockReturnValueOnce({ from: totalFromMock });

    const { listEquipmentLedger } = await import('./service');
    const result = await listEquipmentLedger(baseParams);

    expect(result.total).toBe(1);
    expect(result.items[0]).toEqual({
      equipmentId: 'EQ001',
      equipmentType: 'Diagnostic',
      equipmentManufacturer: 'MedTech',
      equipmentName: '人工呼吸器A',
      equipmentModel: 'VT100',
      equipmentSerialNumber: 'SN001',
      equipmentStatus: 'active',
      acquisitionDate: '2024-11-09',
      equipmentMaintenanceContract: null,
    });
  });

  it('購入日がnullの場合、nullのまま返す', async () => {
    const listFromMock = mockListQuery([
      { equipmentId: 'EQ001', acquisitionDate: null },
    ]);
    const totalWhereMock = vi.fn().mockResolvedValue([{ total: 1 }]);
    const totalFromMock = vi.fn().mockReturnValue({ where: totalWhereMock });

    selectMock
      .mockReturnValueOnce({ from: listFromMock })
      .mockReturnValueOnce({ from: totalFromMock });

    const { listEquipmentLedger } = await import('./service');
    const result = await listEquipmentLedger(baseParams);

    expect(result.items[0]?.acquisitionDate).toBeNull();
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    const offsetMock = vi.fn().mockRejectedValue(new Error('DB接続エラー'));
    const limitMock = vi.fn().mockReturnValue({ offset: offsetMock });
    const orderByMock = vi.fn().mockReturnValue({ limit: limitMock });
    const whereMock = vi.fn().mockReturnValue({ orderBy: orderByMock });
    const fromMock = vi.fn().mockReturnValue({ where: whereMock });
    selectMock.mockReturnValue({ from: fromMock });

    const { listEquipmentLedger } = await import('./service');

    await expect(listEquipmentLedger(baseParams)).rejects.toThrow(
      'DB接続エラー',
    );
  });

  describe('絞り込み', () => {
    // 一覧と件数の両方のクエリに渡されたWHERE句を、実際のSQLに変換して返す
    async function captureWhere(
      params: Partial<ListEquipmentLedgerParams>,
    ): Promise<{ list: Query; total: Query }> {
      const listFromMock = mockListQuery([]);
      const totalWhereMock = vi.fn().mockResolvedValue([{ total: 0 }]);
      const totalFromMock = vi.fn().mockReturnValue({ where: totalWhereMock });
      selectMock
        .mockReturnValueOnce({ from: listFromMock })
        .mockReturnValueOnce({ from: totalFromMock });

      const { listEquipmentLedger } = await import('./service');
      await listEquipmentLedger({ ...baseParams, ...params });

      const dialect = new PgDialect();
      const listWhereMock = listFromMock.mock.results[0]?.value.where;
      return {
        list: dialect.sqlToQuery(listWhereMock.mock.calls[0][0] as SQL),
        total: dialect.sqlToQuery(totalWhereMock.mock.calls[0]?.[0] as SQL),
      };
    }

    it.each([
      ['equipmentStatus', 'equipment_status', 'active'],
      [
        'equipmentMaintenanceContract',
        'equipment_maintenance_contract',
        '加入',
      ],
    ])('%sは完全一致で絞り込む', async (key, column, value) => {
      const { list, total } = await captureWhere({
        filterCriteria: { [key]: value },
      });

      expect(list.sql).toContain(`"equipment_ledger"."${column}" = $2`);
      expect(list.params).toEqual(['FAC001', value]);
      expect(total).toEqual(list);
    });

    it.each([
      ['equipmentId', 'equipment_id'],
      ['equipmentType', 'equipment_type'],
      ['equipmentManufacturer', 'equipment_manufacturer'],
      ['equipmentName', 'equipment_name'],
      ['equipmentModel', 'equipment_model'],
      ['equipmentSerialNumber', 'equipment_serial_number'],
    ])('%sは部分一致で絞り込む', async (key, column) => {
      const { list, total } = await captureWhere({
        filterCriteria: { [key]: 'abc' },
      });

      expect(list.sql).toContain(`"equipment_ledger"."${column}" ilike $2`);
      expect(list.params).toEqual(['FAC001', '%abc%']);
      expect(total).toEqual(list);
    });

    it('searchは機器名称の部分一致で絞り込む', async () => {
      const { list } = await captureWhere({ search: 'ポンプ' });

      expect(list.sql).toContain(
        '"equipment_ledger"."equipment_name" ilike $2',
      );
      expect(list.params).toEqual(['FAC001', '%ポンプ%']);
    });

    it('空の値は条件に含めない', async () => {
      const { list } = await captureWhere({
        filterCriteria: {
          equipmentStatus: '',
          equipmentMaintenanceContract: null,
        },
      });

      expect(list.params).toEqual(['FAC001']);
    });
  });
});
