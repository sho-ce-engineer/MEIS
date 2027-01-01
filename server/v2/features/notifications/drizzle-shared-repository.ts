import { and, eq, gt, isNull, lte, or, sql } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { announcements, userNotifications } from '~/server/db/schema';

/** 利用者に出すお知らせの条件。有効で、公開の期間に入っているもの */
export const isPublished = () =>
  and(
    eq(announcements.isActive, true),
    lte(announcements.startsAt, sql`NOW()`),
    or(
      isNull(announcements.expiresAt),
      gt(announcements.expiresAt, sql`NOW()`),
    ),
  );

/** お知らせに、本人の既読の記録を結び付ける条件 */
export const isReadStatusOf = (userId: string) =>
  and(
    eq(userNotifications.announcementId, announcements.id),
    eq(userNotifications.userId, userId),
  );

export const isViewed = sql<boolean>`COALESCE(${userNotifications.isViewed}, FALSE)`;

export interface SelectAnnouncementRowParams {
  userId: string;
  announcementId: number;
}

export const selectAnnouncementRow = async ({
  userId,
  announcementId,
}: SelectAnnouncementRowParams) => {
  const rows = await getDb()
    .select({
      announcementId: announcements.id,
      title: announcements.title,
      message: announcements.message,
      importanceLevel: announcements.importanceLevel,
      createdAt: announcements.createdAt,
      isViewed,
      viewedAt: userNotifications.viewedAt,
    })
    .from(announcements)
    .leftJoin(userNotifications, isReadStatusOf(userId))
    .where(and(eq(announcements.id, announcementId), isPublished()));

  return rows.at(0);
};
