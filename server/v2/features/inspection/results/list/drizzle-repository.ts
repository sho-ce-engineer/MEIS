import { and, asc, desc, eq, ilike, type SQL, sql } from 'drizzle-orm';
import { getDb } from '~/server/db';
import {
  equipmentLedger,
  inspectionItems,
  inspectionResults,
  users,
} from '~/server/db/schema';
import type { InspectionType } from '~/types/inspection';

const sortColumnMap = {
  inspectionDate: inspectionResults.inspectionDate,
  inspectionType: inspectionItems.inspectionType,
  userId: inspectionResults.userId,
  equipmentId: inspectionResults.equipmentId,
  equipmentName: equipmentLedger.equipmentName,
  equipmentModel: equipmentLedger.equipmentModel,
} as const;

export type SortRow = keyof typeof sortColumnMap;
export type SortOrder = 'asc' | 'desc';

export interface FilterCriteria {
  equipmentId?: string;
  equipmentType?: string;
  equipmentName?: string;
  equipmentModel?: string;
  equipmentSerialNumber?: string;
}

export interface SelectInspectionResultRowsParams {
  facilityCode: string;
  page: number;
  itemsPerPage: number;
  sortRow: SortRow;
  sortOrder: SortOrder;
  inspectionType?: InspectionType;
  filterCriteria: FilterCriteria;
}

const buildFilterConditions = (filterCriteria: FilterCriteria): SQL[] => {
  const conditions: SQL[] = [];

  if (filterCriteria.equipmentId) {
    conditions.push(
      ilike(equipmentLedger.equipmentId, `%${filterCriteria.equipmentId}%`),
    );
  }
  if (filterCriteria.equipmentType) {
    conditions.push(
      ilike(equipmentLedger.equipmentType, `%${filterCriteria.equipmentType}%`),
    );
  }
  if (filterCriteria.equipmentName) {
    conditions.push(
      ilike(equipmentLedger.equipmentName, `%${filterCriteria.equipmentName}%`),
    );
  }
  if (filterCriteria.equipmentModel) {
    conditions.push(
      ilike(
        equipmentLedger.equipmentModel,
        `%${filterCriteria.equipmentModel}%`,
      ),
    );
  }
  if (filterCriteria.equipmentSerialNumber) {
    conditions.push(
      ilike(
        inspectionResults.equipmentSerialNumber,
        `%${filterCriteria.equipmentSerialNumber}%`,
      ),
    );
  }

  return conditions;
};

type CountInspectionResultRowsParams = Pick<
  SelectInspectionResultRowsParams,
  'facilityCode' | 'inspectionType' | 'filterCriteria'
>;

const buildWhereCondition = ({
  facilityCode,
  inspectionType,
  filterCriteria,
}: CountInspectionResultRowsParams) =>
  and(
    eq(inspectionResults.facilityCode, facilityCode),
    ...buildFilterConditions(filterCriteria),
    ...(inspectionType
      ? [eq(inspectionItems.inspectionType, inspectionType)]
      : []),
  );

export const selectInspectionResultRows = async ({
  facilityCode,
  page,
  itemsPerPage,
  sortRow,
  sortOrder,
  inspectionType,
  filterCriteria,
}: SelectInspectionResultRowsParams) => {
  const orderFn = sortOrder === 'asc' ? asc : desc;

  return getDb()
    .select({
      equipmentId: inspectionResults.equipmentId,
      equipmentSerialNumber: inspectionResults.equipmentSerialNumber,
      equipmentName: equipmentLedger.equipmentName,
      equipmentModel: equipmentLedger.equipmentModel,
      equipmentManufacturer: equipmentLedger.equipmentManufacturer,
      inspectionDate: inspectionResults.inspectionDate,
      userId: inspectionResults.userId,
      userName: users.userName,
      inspectionType: inspectionItems.inspectionType,
      inspectionResults: sql<
        Record<
          string,
          { resultId: string; result: string; notes: string | null }
        >
      >`jsonb_object_agg(
        ${inspectionResults.inspectionItemId},
        jsonb_build_object(
          'resultId', ${inspectionResults.resultId},
          'result', ${inspectionResults.result},
          'notes', ${inspectionResults.resultNotes}
        )
      )`,
    })
    .from(inspectionResults)
    .innerJoin(
      inspectionItems,
      and(
        eq(
          inspectionResults.inspectionItemId,
          inspectionItems.inspectionItemId,
        ),
        eq(inspectionResults.facilityCode, inspectionItems.facilityCode),
      ),
    )
    .innerJoin(
      equipmentLedger,
      and(
        eq(inspectionResults.equipmentId, equipmentLedger.equipmentId),
        eq(inspectionResults.facilityCode, equipmentLedger.facilityCode),
      ),
    )
    .innerJoin(
      users,
      and(
        eq(inspectionResults.userId, users.userId),
        eq(inspectionResults.facilityCode, users.facilityCode),
      ),
    )
    .where(
      buildWhereCondition({ facilityCode, inspectionType, filterCriteria }),
    )
    .groupBy(
      inspectionResults.equipmentId,
      inspectionResults.equipmentSerialNumber,
      equipmentLedger.equipmentName,
      equipmentLedger.equipmentModel,
      equipmentLedger.equipmentManufacturer,
      inspectionResults.inspectionDate,
      inspectionResults.userId,
      users.userName,
      inspectionItems.inspectionType,
    )
    .orderBy(orderFn(sortColumnMap[sortRow]))
    .limit(itemsPerPage)
    .offset((page - 1) * itemsPerPage);
};

export const countInspectionResultRows = async (
  params: CountInspectionResultRowsParams,
) => {
  const [countRow] = await getDb()
    .select({
      total: sql<string>`COUNT(DISTINCT (${inspectionResults.equipmentId}, ${inspectionResults.equipmentSerialNumber}, ${inspectionResults.inspectionDate}, ${inspectionResults.userId}))`,
    })
    .from(inspectionResults)
    .innerJoin(
      inspectionItems,
      and(
        eq(
          inspectionResults.inspectionItemId,
          inspectionItems.inspectionItemId,
        ),
        eq(inspectionResults.facilityCode, inspectionItems.facilityCode),
      ),
    )
    .innerJoin(
      equipmentLedger,
      and(
        eq(inspectionResults.equipmentId, equipmentLedger.equipmentId),
        eq(inspectionResults.facilityCode, equipmentLedger.facilityCode),
      ),
    )
    .where(buildWhereCondition(params));

  return Number(countRow?.total ?? 0);
};
