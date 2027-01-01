export interface DeletionTarget {
  reporterUserId: string;
  isReportedToday: boolean;
}

export interface DeletionActor {
  userId: string;
  isAdmin: boolean;
}

/** 削除できるのは、報告者本人か管理者が、報告した当日だけ */
export const judgeDeletion = (
  target: DeletionTarget,
  { userId, isAdmin }: DeletionActor,
) => {
  if (!isAdmin && target.reporterUserId !== userId) return 'forbidden';
  if (!target.isReportedToday) return 'expired';
  return 'deletable';
};
