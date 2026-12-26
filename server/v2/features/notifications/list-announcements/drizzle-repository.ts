import { and, asc, count, desc, eq, sql } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { announcements, userNotifications } from '~/server/db/schema';

const sortColumnMap = {
  createdAt: announcements.createdAt,
  importanceLevel: announcements.importanceLevel,
  title: announcements.title,
} as const;

export interface SelectAnnouncementRowsParams {
  page: number;
  itemsPerPage: number;
  sortRow: keyof typeof sortColumnMap;
  sortOrder: 'asc' | 'desc';
  userId: string;
}

export const selectAnnouncementRows = ({
  page,
  itemsPerPage,
  sortRow,
  sortOrder,
  userId,
}: SelectAnnouncementRowsParams) => {
  const orderFn = sortOrder === 'asc' ? asc : desc;

  return getDb()
    .select({
      id: announcements.id,
      title: announcements.title,
      message: announcements.message,
      importanceLevel: announcements.importanceLevel,
      isActive: announcements.isActive,
      createdAt: announcements.createdAt,
      audience: announcements.audience,
      isViewed: sql<boolean>`COALESCE(${userNotifications.isViewed}, FALSE)`,
      viewedAt: userNotifications.viewedAt,
    })
    .from(announcements)
    .leftJoin(
      userNotifications,
      and(
        eq(userNotifications.announcementId, announcements.id),
        eq(userNotifications.userId, userId),
      ),
    )
    .orderBy(orderFn(sortColumnMap[sortRow]))
    .limit(itemsPerPage)
    .offset((page - 1) * itemsPerPage);
};

export const countAnnouncementRows = async () => {
  const [row] = await getDb().select({ total: count() }).from(announcements);

  return row?.total ?? 0;
};
