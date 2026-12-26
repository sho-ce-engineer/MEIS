import { AppError } from '~/server/v2/lib/app-error';
import {
  type SelectAnnouncementRowParams,
  selectAnnouncementRow,
} from '../drizzle-shared-repository';
import { formatDateTime } from '../lib/format-date';
import { insertUserNotificationRow } from './drizzle-repository';

export type MarkAnnouncementAsReadParams = SelectAnnouncementRowParams;

const findAnnouncement = async (params: MarkAnnouncementAsReadParams) => {
  const row = await selectAnnouncementRow(params);
  if (!row) throw new AppError({ code: 'NOT_FOUND' });
  return row;
};

export const markAnnouncementAsRead = async (
  params: MarkAnnouncementAsReadParams,
) => {
  await findAnnouncement(params);
  await insertUserNotificationRow(params);

  // 記録がすでにあったときは、前の日時を返す
  const { isViewed, viewedAt } = await findAnnouncement(params);
  return { isViewed, viewedAt: formatDateTime(viewedAt) };
};
