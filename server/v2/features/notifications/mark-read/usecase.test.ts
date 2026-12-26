import { beforeEach, expect, it, vi } from 'vitest';
import {
  insertUserNotificationRow,
  updateUserNotificationRows,
} from './drizzle-repository';
import { markAnnouncementAsRead } from './usecase';

vi.mock('./drizzle-repository');

const baseParams = {
  userId: 'user-1',
  announcementId: 1,
  isViewed: true,
};

beforeEach(() => {
  vi.resetAllMocks();
});

it('UPDATEが1件以上ヒットした場合、INSERTは呼ばれない', async () => {
  vi.mocked(updateUserNotificationRows).mockResolvedValue([{ id: 1 }]);

  await markAnnouncementAsRead(baseParams);

  expect(insertUserNotificationRow).not.toHaveBeenCalled();
});

it('UPDATEが0件だった場合、INSERTが呼ばれる', async () => {
  vi.mocked(updateUserNotificationRows).mockResolvedValue([]);

  await markAnnouncementAsRead(baseParams);

  expect(insertUserNotificationRow).toHaveBeenCalledExactlyOnceWith(baseParams);
});

it('DBクエリが失敗した場合、エラーをそのまま伝播する', async () => {
  vi.mocked(updateUserNotificationRows).mockRejectedValue(
    new Error('DB接続エラー'),
  );

  await expect(markAnnouncementAsRead(baseParams)).rejects.toThrow(
    'DB接続エラー',
  );
});
