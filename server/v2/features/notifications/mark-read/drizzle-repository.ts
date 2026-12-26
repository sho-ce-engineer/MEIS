import { and, eq, sql } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { userNotifications } from '~/server/db/schema';

export interface UpdateUserNotificationRowsParams {
  userId: string;
  announcementId: number;
  isViewed: boolean;
}

export const updateUserNotificationRows = ({
  userId,
  announcementId,
  isViewed,
}: UpdateUserNotificationRowsParams) =>
  getDb()
    .update(userNotifications)
    .set({ isViewed, viewedAt: sql`NOW()` })
    .where(
      and(
        eq(userNotifications.userId, userId),
        eq(userNotifications.announcementId, announcementId),
      ),
    )
    .returning({ id: userNotifications.id });

export type InsertUserNotificationRowParams = UpdateUserNotificationRowsParams;

export const insertUserNotificationRow = async ({
  userId,
  announcementId,
  isViewed,
}: InsertUserNotificationRowParams) => {
  await getDb()
    .insert(userNotifications)
    .values({ userId, announcementId, isViewed, viewedAt: sql`NOW()` });
};
