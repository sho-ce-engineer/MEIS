import { formatInTimeZone } from 'date-fns-tz';
import {
  countEquipmentRows,
  type SelectEquipmentRowsParams,
  selectEquipmentRows,
} from './drizzle-repository';

export type { FilterCriteria, SortOrder, SortRow } from './drizzle-repository';

export type ListEquipmentParams = SelectEquipmentRowsParams;

export const listEquipment = async (params: ListEquipmentParams) => {
  const { facilityCode, search, filterCriteria } = params;

  const rows = await selectEquipmentRows(params);
  const total = await countEquipmentRows({
    facilityCode,
    search,
    filterCriteria,
  });

  const items = rows.map((row) => ({
    ...row,
    acquisitionDate: row.acquisitionDate
      ? formatInTimeZone(row.acquisitionDate, 'Asia/Tokyo', 'yyyy-MM-dd')
      : row.acquisitionDate,
  }));

  return { items, total };
};
