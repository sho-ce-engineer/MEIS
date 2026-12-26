import { formatInTimeZone } from 'date-fns-tz';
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
    createdAt: row.createdAt
      ? formatInTimeZone(row.createdAt, 'Asia/Tokyo', 'yyyy-MM-dd')
      : row.createdAt,
  }));

  return { items, total };
};
