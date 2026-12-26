import { and, asc, count, desc, eq, ilike, type SQL, sql } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { issues } from '~/server/db/schema';

const sortColumnMap = {
  reportedDate: issues.reportedDate,
  reporter: issues.reporter,
  equipmentId: issues.equipmentId,
  location: issues.location,
  description: issues.description,
} as const;

export type SortRow = keyof typeof sortColumnMap;
export type SortOrder = 'asc' | 'desc';

export interface FilterCriteria {
  reportedDate?: string;
  equipmentId?: string;
  location?: string;
}

export interface SelectIssueRowsParams {
  page: number;
  itemsPerPage: number;
  sortRow: SortRow;
  sortOrder: SortOrder;
  filterCriteria: FilterCriteria;
  facilityCode: string;
}

const buildFilterConditions = (filterCriteria: FilterCriteria): SQL[] => {
  const conditions: SQL[] = [];

  if (filterCriteria.reportedDate) {
    conditions.push(
      sql`(${issues.reportedDate} AT TIME ZONE 'Asia/Tokyo')::date = ${filterCriteria.reportedDate}`,
    );
  }
  if (filterCriteria.equipmentId) {
    conditions.push(
      ilike(issues.equipmentId, `%${filterCriteria.equipmentId}%`),
    );
  }
  if (filterCriteria.location) {
    conditions.push(ilike(issues.location, `%${filterCriteria.location}%`));
  }

  return conditions;
};

type CountIssueRowsParams = Pick<
  SelectIssueRowsParams,
  'facilityCode' | 'filterCriteria'
>;

const buildWhereCondition = ({
  facilityCode,
  filterCriteria,
}: CountIssueRowsParams) =>
  and(
    eq(issues.facilityCode, facilityCode),
    ...buildFilterConditions(filterCriteria),
  );

export const selectIssueRows = async ({
  page,
  itemsPerPage,
  sortRow,
  sortOrder,
  filterCriteria,
  facilityCode,
}: SelectIssueRowsParams) => {
  const orderFn = sortOrder === 'asc' ? asc : desc;

  return getDb()
    .select({
      issueId: issues.issueId,
      reportedDate: issues.reportedDate,
      reporter: issues.reporter,
      equipmentId: issues.equipmentId,
      location: issues.location,
      description: issues.description,
    })
    .from(issues)
    .where(buildWhereCondition({ facilityCode, filterCriteria }))
    .orderBy(orderFn(sortColumnMap[sortRow]))
    .limit(itemsPerPage)
    .offset((page - 1) * itemsPerPage);
};

export const countIssueRows = async (params: CountIssueRowsParams) => {
  const [countRow] = await getDb()
    .select({ total: count() })
    .from(issues)
    .where(buildWhereCondition(params));

  return countRow?.total ?? 0;
};
