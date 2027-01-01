import { asc, count, desc, sql } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { announcements, userNotifications } from '~/server/db/schema';
import {
  isPublished,
  isReadStatusOf,
  isViewed,
} from '../drizzle-shared-repository';

/** 重要度の低い順。文字の順では並べられないため、ここで決める */
const IMPORTANCE_LEVELS = ['low', 'normal', 'high'];

const sortColumnMap = {
  createdAt: announcements.createdAt,
  importanceLevel: sql`ARRAY_POSITION(${sql.param(IMPORTANCE_LEVELS)}::text[], ${announcements.importanceLevel}::text)`,
  title: announcements.title,
} as const;

export interface SelectAnnouncementRowsParams {
  page: number;
  itemsPerPage: number;
  sortBy: keyof typeof sortColumnMap;
  sortOrder: 'asc' | 'desc';
  userId: string;
}

export const selectAnnouncementRows = ({
  page,
  itemsPerPage,
  sortBy,
  sortOrder,
  userId,
}: SelectAnnouncementRowsParams) => {
  const orderFn = sortOrder === 'asc' ? asc : desc;

  return (
    getDb()
      .select({
        announcementId: announcements.id,
        title: announcements.title,
        importanceLevel: announcements.importanceLevel,
        createdAt: announcements.createdAt,
        isViewed,
      })
      .from(announcements)
      .leftJoin(userNotifications, isReadStatusOf(userId))
      .where(isPublished())
      // 値が同じときも順番を1つに決め、ページをまたいだ重複や抜けを防ぐ
      .orderBy(orderFn(sortColumnMap[sortBy]), orderFn(announcements.id))
      .limit(itemsPerPage)
      .offset((page - 1) * itemsPerPage)
  );
};

export const countAnnouncementRows = async () => {
  const [row] = await getDb()
    .select({ total: count() })
    .from(announcements)
    .where(isPublished());

  return row?.total ?? 0;
};
