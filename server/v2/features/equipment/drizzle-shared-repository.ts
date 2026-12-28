import { and, asc, eq, inArray, ne, sql } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { equipmentLedger } from '~/server/db/schema';
import type { EquipmentStatus } from './lib/list-candidates-request-schema';

export interface SelectCandidateValuesParams {
  facilityCode: string;
  equipmentStatus: EquipmentStatus[];
  column:
    | 'equipmentId'
    | 'equipmentType'
    | 'equipmentManufacturer'
    | 'equipmentModel';
  equipmentType?: string;
}

/** 台帳の1つの列から、重複と空を除いた値を昇順で取り出す */
export const selectCandidateValues = async ({
  facilityCode,
  equipmentStatus,
  column,
  equipmentType,
}: SelectCandidateValuesParams) => {
  const valueColumn = equipmentLedger[column];

  const rows = await getDb()
    .selectDistinct({ value: sql<string>`${valueColumn}` })
    .from(equipmentLedger)
    .where(
      and(
        eq(equipmentLedger.facilityCode, facilityCode),
        // 稼働状況が空の機器は、activeとして扱う
        inArray(
          sql`coalesce(nullif(${equipmentLedger.equipmentStatus}, ''), 'active')`,
          equipmentStatus,
        ),
        // nullとの比較は真にならないので、nullも除かれる
        ne(valueColumn, ''),
        equipmentType === undefined
          ? undefined
          : eq(equipmentLedger.equipmentType, equipmentType),
      ),
    )
    .orderBy(asc(valueColumn));

  return rows.map(({ value }) => value);
};
