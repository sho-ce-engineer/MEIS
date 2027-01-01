import { sql } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { userNotifications } from '~/server/db/schema';

export interface InsertUserNotificationRowParams {
  userId: string;
  announcementId: number;
}

/** すでに記録があれば何もしない。既読にした日時は、最初のものを残す */
export const insertUserNotificationRow = async ({
  userId,
  announcementId,
}: InsertUserNotificationRowParams) => {
  await getDb()
    .insert(userNotifications)
    .values({ userId, announcementId, isViewed: true, viewedAt: sql`NOW()` })
    .onConflictDoNothing({
      target: [userNotifications.userId, userNotifications.announcementId],
    });
};
