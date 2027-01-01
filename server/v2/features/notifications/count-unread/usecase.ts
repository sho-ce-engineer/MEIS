import {
  type CountUnreadAnnouncementRowsParams,
  countUnreadAnnouncementRows,
} from './drizzle-repository';

export type CountUnreadAnnouncementsParams = CountUnreadAnnouncementRowsParams;

export const countUnreadAnnouncements = (
  params: CountUnreadAnnouncementsParams,
) => countUnreadAnnouncementRows(params);
