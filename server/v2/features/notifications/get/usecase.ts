import { AppError } from '~/server/v2/lib/app-error';
import {
  type SelectAnnouncementRowParams,
  selectAnnouncementRow,
} from '../drizzle-shared-repository';
import { formatDate, formatDateTime } from '../lib/format-date';

export type GetAnnouncementParams = SelectAnnouncementRowParams;

export const getAnnouncement = async (params: GetAnnouncementParams) => {
  const row = await selectAnnouncementRow(params);
  if (!row) throw new AppError({ code: 'NOT_FOUND' });

  return {
    ...row,
    createdAt: formatDate(row.createdAt),
    viewedAt: formatDateTime(row.viewedAt),
  };
};
