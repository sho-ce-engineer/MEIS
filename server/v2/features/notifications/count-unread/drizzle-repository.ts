import { and, eq, isNull, or } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { announcements, userNotifications } from '~/server/db/schema';

export interface SelectUnreadAnnouncementRowsParams {
  userId: string;
}

export const selectUnreadAnnouncementRows = ({
  userId,
}: SelectUnreadAnnouncementRowsParams) =>
  getDb()
    .select({ id: announcements.id })
    .from(announcements)
    .leftJoin(
      userNotifications,
      and(
        eq(userNotifications.announcementId, announcements.id),
        eq(userNotifications.userId, userId),
      ),
    )
    .where(
      or(eq(userNotifications.isViewed, false), isNull(userNotifications.id)),
    );
