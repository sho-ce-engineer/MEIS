import { and, eq, sql } from 'drizzle-orm';
import { getDb } from '~/server/db';
import { equipmentLedger, issues } from '~/server/db/schema';

const equipmentColumns = {
  equipmentId: equipmentLedger.equipmentId,
  equipmentSerialNumber: equipmentLedger.equipmentSerialNumber,
  // 稼働状況が空の機器は、稼働中として扱う
  isActive: sql<boolean>`coalesce(nullif(${equipmentLedger.equipmentStatus}, ''), 'active') = 'active'`,
};

export const selectEquipmentRowById = async ({
  facilityCode,
  equipmentId,
}: {
  facilityCode: string;
  equipmentId: string;
}) => {
  const rows = await getDb()
    .select(equipmentColumns)
    .from(equipmentLedger)
    .where(
      and(
        eq(equipmentLedger.facilityCode, facilityCode),
        eq(equipmentLedger.equipmentId, equipmentId),
      ),
    );

  return rows.at(0);
};

export const selectEquipmentRowsBySerialNumber = async ({
  facilityCode,
  equipmentSerialNumber,
}: {
  facilityCode: string;
  equipmentSerialNumber: string;
}) =>
  await getDb()
    .select(equipmentColumns)
    .from(equipmentLedger)
    .where(
      and(
        eq(equipmentLedger.facilityCode, facilityCode),
        eq(
          sql`btrim(${equipmentLedger.equipmentSerialNumber})`,
          equipmentSerialNumber,
        ),
      ),
    );

export const insertIssueRow = async (params: typeof issues.$inferInsert) => {
  await getDb().insert(issues).values(params);
};
