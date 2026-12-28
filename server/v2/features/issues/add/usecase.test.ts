import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getIssue } from '../get/usecase';
import {
  insertIssueRow,
  selectEquipmentRowById,
  selectEquipmentRowsBySerialNumber,
} from './drizzle-repository';
import { addIssue } from './usecase';

vi.mock('../get/usecase');
vi.mock('./drizzle-repository');

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const actor = { facilityCode: 'FAC001', userId: 'user-1', isAdmin: false };
const content = {
  respondedAt: '2026-10-16T14:30:00+09:00',
  location: 'ICU',
  description: '電源が入らない',
};
const params = {
  ...actor,
  ...content,
  equipmentId: 'EQ001',
  equipmentSerialNumber: null,
};
const equipment = {
  equipmentId: 'EQ001',
  equipmentSerialNumber: 'S123',
  isActive: true,
};
const added = { issueId: 'issue-1' } as Awaited<ReturnType<typeof getIssue>>;

const invalidInput = (...fields: object[]) => ({
  apiError: { code: 'INVALID_INPUT', details: { fields } },
});

describe('addIssue', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: new Date('2026-10-16T14:30:00+09:00') });
    vi.mocked(selectEquipmentRowById).mockResolvedValue(equipment);
    vi.mocked(getIssue).mockResolvedValue(added);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('UUIDのIDと本人のユーザーID、台帳の製造番号で保存し、保存した報告を返す', async () => {
    await expect(addIssue(params)).resolves.toBe(added);

    expect(insertIssueRow).toHaveBeenCalledWith({
      ...content,
      issueId: expect.stringMatching(UUID_V4),
      facilityCode: 'FAC001',
      reporterUserId: 'user-1',
      equipmentId: 'EQ001',
      equipmentSerialNumber: 'S123',
    });
    const issueId = vi.mocked(insertIssueRow).mock.lastCall?.[0].issueId;
    expect(getIssue).toHaveBeenCalledWith({ ...actor, issueId });
  });

  it('台帳の製造番号の前後の空白は、食い違いとみなさない', async () => {
    vi.mocked(selectEquipmentRowById).mockResolvedValue({
      ...equipment,
      equipmentSerialNumber: 'S123 ',
    });

    await expect(
      addIssue({ ...params, equipmentSerialNumber: 'S123' }),
    ).resolves.toBe(added);
  });

  it('使用を終了した機器で、製造番号も食い違うときは、両方の誤りを返す', async () => {
    vi.mocked(selectEquipmentRowById).mockResolvedValue({
      ...equipment,
      isActive: false,
    });

    await expect(
      addIssue({ ...params, equipmentSerialNumber: 'S999' }),
    ).rejects.toMatchObject(
      invalidInput(
        { field: 'equipmentId', reason: 'equipment_inactive' },
        { field: 'equipmentSerialNumber', reason: 'serial_number_mismatch' },
      ),
    );
    expect(insertIssueRow).not.toHaveBeenCalled();
  });

  it('台帳に無い製造番号は、院内管理IDを空のまま保存する', async () => {
    vi.mocked(selectEquipmentRowsBySerialNumber).mockResolvedValue([]);

    await addIssue({
      ...params,
      equipmentId: null,
      equipmentSerialNumber: 'S999',
    });

    expect(insertIssueRow).toHaveBeenCalledWith(
      expect.objectContaining({
        equipmentId: null,
        equipmentSerialNumber: 'S999',
      }),
    );
  });

  it('対応日時が今より後なら、保存しない', async () => {
    await expect(
      addIssue({ ...params, respondedAt: '2026-10-16T14:30:01+09:00' }),
    ).rejects.toMatchObject(
      invalidInput({ field: 'respondedAt', reason: 'in_future' }),
    );
    expect(insertIssueRow).not.toHaveBeenCalled();
  });

  it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
    vi.mocked(insertIssueRow).mockRejectedValue(new Error('DB接続エラー'));

    await expect(addIssue(params)).rejects.toThrow('DB接続エラー');
  });
});
