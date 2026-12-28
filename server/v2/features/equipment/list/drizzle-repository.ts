import { and, asc, count, desc, eq, ilike, type SQL } from 'drizzle-orm';
import { getDb } from '~/server/db';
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
  equipmentMaintenanceContract: equipmentLedger.equipmentMaintenanceContract,
} as const;

// 決まった値から選ぶ項目。部分一致だと、加入で未加入も当てはまってしまう
const EXACT_MATCH_FILTER_KEYS: ReadonlySet<string> = new Set<
  keyof typeof FILTER_COLUMN_MAP
>(['equipmentMaintenanceContract']);

export type FilterCriteria = Partial<
  Record<keyof typeof FILTER_COLUMN_MAP, string | null>
> & { equipmentIsActive?: boolean | null };

export interface SelectEquipmentRowsParams {
  facilityCode: string;
  page: number;
  itemsPerPage: number;
  sortRow: SortRow;
  sortOrder: SortOrder;
  search?: string;
  filterCriteria: FilterCriteria;
}

export type CountEquipmentRowsParams = Pick<
  SelectEquipmentRowsParams,
  'facilityCode' | 'search' | 'filterCriteria'
>;

function buildFilterConditions(
  { equipmentIsActive, ...textCriteria }: FilterCriteria,
  search?: string,
): SQL[] {
  const conditions: SQL[] = [];

  for (const [key, value] of Object.entries(textCriteria)) {
    if (!value) continue;
    const column = FILTER_COLUMN_MAP[key as keyof typeof FILTER_COLUMN_MAP];
    if (!column) continue;
    conditions.push(
      EXACT_MATCH_FILTER_KEYS.has(key)
        ? eq(column, value)
        : ilike(column, `%${value}%`),
    );
  }

  if (typeof equipmentIsActive === 'boolean') {
    conditions.push(eq(equipmentLedger.equipmentIsActive, equipmentIsActive));
  }

  if (search) {
    conditions.push(ilike(equipmentLedger.equipmentName, `%${search}%`));
  }

  return conditions;
}

const buildWhereCondition = ({
  facilityCode,
  search,
  filterCriteria,
}: CountEquipmentRowsParams) =>
  and(
    eq(equipmentLedger.facilityCode, facilityCode),
    ...buildFilterConditions(filterCriteria, search),
  );

export async function selectEquipmentRows({
  facilityCode,
  page,
  itemsPerPage,
  sortRow,
  sortOrder,
  search,
  filterCriteria,
}: SelectEquipmentRowsParams) {
  const orderFn = sortOrder === 'asc' ? asc : desc;

  const rows = await getDb()
    .select({
      equipmentId: equipmentLedger.equipmentId,
      equipmentType: equipmentLedger.equipmentType,
      equipmentManufacturer: equipmentLedger.equipmentManufacturer,
      equipmentName: equipmentLedger.equipmentName,
      equipmentModel: equipmentLedger.equipmentModel,
      equipmentSerialNumber: equipmentLedger.equipmentSerialNumber,
      equipmentIsActive: equipmentLedger.equipmentIsActive,
      acquisitionDate: equipmentLedger.acquisitionDate,
      equipmentMaintenanceContract:
        equipmentLedger.equipmentMaintenanceContract,
    })
    .from(equipmentLedger)
    .where(buildWhereCondition({ facilityCode, search, filterCriteria }))
    .orderBy(orderFn(sortColumnMap[sortRow]))
    .limit(itemsPerPage)
    .offset((page - 1) * itemsPerPage);

  return rows;
}

export async function countEquipmentRows(params: CountEquipmentRowsParams) {
  const [row] = await getDb()
    .select({ total: count() })
    .from(equipmentLedger)
    .where(buildWhereCondition(params));

  return row?.total ?? 0;
}
