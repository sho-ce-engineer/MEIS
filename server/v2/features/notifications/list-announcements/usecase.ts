import { formatDate } from '../lib/format-date';
import {
  countAnnouncementRows,
  type SelectAnnouncementRowsParams,
  selectAnnouncementRows,
} from './drizzle-repository';

export type ListAnnouncementsParams = SelectAnnouncementRowsParams;

export const listAnnouncements = async (params: ListAnnouncementsParams) => {
  const rows = await selectAnnouncementRows(params);
  const total = await countAnnouncementRows();

  const items = rows.map((row) => ({
    ...row,
    createdAt: formatDate(row.createdAt),
  }));

  return { items, total };
};
