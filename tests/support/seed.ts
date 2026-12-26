import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import * as schema from '~/server/db/schema';

type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export const addFacility = async (db: Db, facilityCode: string) => {
  await db
    .insert(schema.facilities)
    .values({ facilityCode, facilityName: `${facilityCode}病院` });
};

export const addUser = async (
  db: Db,
  user: Partial<typeof schema.users.$inferInsert> & {
    userId: string;
    facilityCode: string;
  },
) => {
  await db.insert(schema.users).values({
    userName: user.userId,
    userEmail: `${user.userId}@example.com`,
    userRole: 'general',
    password: 'not-a-hash',
    ...user,
  });
};

export const addEquipment = async (
  db: Db,
  equipment: Partial<typeof schema.equipmentLedger.$inferInsert> & {
    equipmentId: string;
    facilityCode: string;
  },
) => {
  await db.insert(schema.equipmentLedger).values({
    equipmentName: '輸液ポンプ',
    equipmentModel: 'TE-171',
    equipmentManufacturer: 'テルモ',
    equipmentSerialNumber: `SN-${equipment.equipmentId}`,
    equipmentType: '輸液ポンプ',
    ...equipment,
  });
};

export const addInspectionItem = async (
  db: Db,
  item: Partial<typeof schema.inspectionItems.$inferInsert> & {
    inspectionItemId: string;
    facilityCode: string;
  },
) => {
  await db.insert(schema.inspectionItems).values({
    equipmentType: '輸液ポンプ',
    equipmentModel: 'TE-171',
    inspectionItem: item.inspectionItemId,
    inspectionComponentType: 'InspectionCustomCheck',
    inspectionSortNumber: 1,
    inspectionItemCategory: '外装点検',
    inspectionType: '日常点検',
    ...item,
  });
};

/** 施設A（管理者・一般）と、混ざってはいけない別の施設Bを用意する */
export const addTwoFacilities = async (db: Db) => {
  await addFacility(db, 'A');
  await addFacility(db, 'B');
  await addUser(db, { userId: 'adminA', facilityCode: 'A', userRole: 'admin' });
  await addUser(db, { userId: 'userA', facilityCode: 'A' });
  await addUser(db, { userId: 'adminB', facilityCode: 'B', userRole: 'admin' });
};
