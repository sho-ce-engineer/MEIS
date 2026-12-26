import { formatInTimeZone } from 'date-fns-tz';
import { and, asc, count, desc, eq, ilike, type SQL } from 'drizzle-orm';
import { db } from '~/server/db';
import { equipmentLedger } from '~/server/db/schema';

const sortColumnMap = {
  equipmentId: equipmentLedger.equipmentId,
  equipmentType: equipmentLedger.equipmentType,
  equipmentManufacturer: equipmentLedger.equipmentManufacturer,
  equipmentName: equipmentLedger.equipmentName,
  equipmentModel: equipmentLedger.equipmentModel,
  equipmentSerialNumber: equipmentLedger.equipmentSerialNumber,
  acquisitionDate: equipmentLedger.acquisitionDate,
} as const;

export type SortRow = keyof typeof sortColumnMap;
export type SortOrder = 'asc' | 'desc';

const FILTER_COLUMN_MAP = {
  equipmentId: equipmentLedger.equipmentId,
  equipmentType: equipmentLedger.equipmentType,
  equipmentManufacturer: equipmentLedger.equipmentManufacturer,
  equipmentName: equipmentLedger.equipmentName,
  equipmentModel: equipmentLedger.equipmentModel,
  equipmentSerialNumber: equipmentLedger.equipmentSerialNumber,
  equipmentStatus: equipmentLedger.equipmentStatus,
  equipmentMaintenanceContract: equipmentLedger.equipmentMaintenanceContract,
} as const;

// 決まった値から選ぶ項目。部分一致だと、activeでinactiveも、加入で未加入も当てはまってしまう
const EXACT_MATCH_FILTER_KEYS: ReadonlySet<string> = new Set<
  keyof typeof FILTER_COLUMN_MAP
>(['equipmentStatus', 'equipmentMaintenanceContract']);

export type FilterCriteria = Partial<
  Record<keyof typeof FILTER_COLUMN_MAP, string | null>
>;

export interface ListEquipmentLedgerParams {
  facilityCode: string;
  page: number;
  itemsPerPage: number;
  sortRow: SortRow;
  sortOrder: SortOrder;
  search?: string;
  filterCriteria: FilterCriteria;
}

function buildFilterConditions(
  filterCriteria: FilterCriteria,
  search?: string,
): SQL[] {
  const conditions: SQL[] = [];

  for (const [key, value] of Object.entries(filterCriteria)) {
    if (!value) continue;
    const column = FILTER_COLUMN_MAP[key as keyof typeof FILTER_COLUMN_MAP];
    if (!column) continue;
    conditions.push(
      EXACT_MATCH_FILTER_KEYS.has(key)
        ? eq(column, value)
        : ilike(column, `%${value}%`),
    );
  }

  if (search) {
    conditions.push(ilike(equipmentLedger.equipmentName, `%${search}%`));
  }

  return conditions;
}

export async function listEquipmentLedger({
  facilityCode,
  page,
  itemsPerPage,
  sortRow,
  sortOrder,
  search,
  filterCriteria,
}: ListEquipmentLedgerParams) {
  const orderFn = sortOrder === 'asc' ? asc : desc;
  const whereCondition = and(
    eq(equipmentLedger.facilityCode, facilityCode),
    ...buildFilterConditions(filterCriteria, search),
  );

  const rows = await db
    .select({
      equipmentId: equipmentLedger.equipmentId,
      equipmentType: equipmentLedger.equipmentType,
      equipmentManufacturer: equipmentLedger.equipmentManufacturer,
      equipmentName: equipmentLedger.equipmentName,
      equipmentModel: equipmentLedger.equipmentModel,
      equipmentSerialNumber: equipmentLedger.equipmentSerialNumber,
      equipmentStatus: equipmentLedger.equipmentStatus,
      acquisitionDate: equipmentLedger.acquisitionDate,
      equipmentMaintenanceContract:
        equipmentLedger.equipmentMaintenanceContract,
    })
    .from(equipmentLedger)
    .where(whereCondition)
    .orderBy(orderFn(sortColumnMap[sortRow]))
    .limit(itemsPerPage)
    .offset((page - 1) * itemsPerPage);

  const formattedRows = rows.map((row) => ({
    ...row,
    acquisitionDate: row.acquisitionDate
      ? formatInTimeZone(row.acquisitionDate, 'Asia/Tokyo', 'yyyy-MM-dd')
      : row.acquisitionDate,
  }));

  const [countRow] = await db
    .select({ total: count() })
    .from(equipmentLedger)
    .where(whereCondition);
  const total = countRow?.total ?? 0;

  return { items: formattedRows, total };
}
