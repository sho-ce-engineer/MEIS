import { selectUnreadAnnouncementRows } from './drizzle-repository';

export interface CountUnreadAnnouncementsParams {
  userId: string;
}

export const countUnreadAnnouncements = async ({
  userId,
}: CountUnreadAnnouncementsParams) => {
  const unreadRows = await selectUnreadAnnouncementRows({ userId });

  return unreadRows.length;
};
