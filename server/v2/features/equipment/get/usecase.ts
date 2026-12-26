import { formatInTimeZone } from 'date-fns-tz';
import { AppError } from '~/server/v2/lib/app-error';
import {
  type SelectEquipmentRowParams,
  selectEquipmentRow,
} from './drizzle-repository';

export type GetEquipmentParams = SelectEquipmentRowParams;

export const getEquipment = async (params: GetEquipmentParams) => {
  const row = await selectEquipmentRow(params);
  if (!row) throw new AppError({ code: 'NOT_FOUND' });

  return {
    ...row,
    acquisitionDate:
      row.acquisitionDate &&
      formatInTimeZone(row.acquisitionDate, 'Asia/Tokyo', 'yyyy-MM-dd'),
  };
};
