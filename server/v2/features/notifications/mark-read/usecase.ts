import {
  insertUserNotificationRow,
  type UpdateUserNotificationRowsParams,
  updateUserNotificationRows,
} from './drizzle-repository';

export type MarkAnnouncementAsReadParams = UpdateUserNotificationRowsParams;

export const markAnnouncementAsRead = async (
  params: MarkAnnouncementAsReadParams,
) => {
  const updated = await updateUserNotificationRows(params);

  if (updated.length === 0) {
    await insertUserNotificationRow(params);
  }
};
