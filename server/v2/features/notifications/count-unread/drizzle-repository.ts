import { and, count, eq } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { announcements, userNotifications } from '~/server/db/schema';
import {
  isPublished,
  isReadStatusOf,
  isViewed,
} from '../drizzle-shared-repository';

export interface CountUnreadAnnouncementRowsParams {
  userId: string;
}

export const countUnreadAnnouncementRows = async ({
  userId,
}: CountUnreadAnnouncementRowsParams) => {
  const [row] = await getDb()
    .select({ total: count() })
    .from(announcements)
    .leftJoin(userNotifications, isReadStatusOf(userId))
    .where(and(isPublished(), eq(isViewed, false)));

  return row?.total ?? 0;
};
