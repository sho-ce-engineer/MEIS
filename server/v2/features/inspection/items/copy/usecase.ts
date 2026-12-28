import { AppError } from '~/server/v2/lib/app-error';
import {
  type CopyInspectionItemRowsParams,
  copyInspectionItemRows,
} from './drizzle-repository';

export type CopyInspectionItemsParams = Omit<
  CopyInspectionItemRowsParams,
  'assertCopyable'
>;

export const copyInspectionItems = async (
  params: CopyInspectionItemsParams,
) => ({
  items: await copyInspectionItemRows({
    ...params,
    assertCopyable: (foundIds) => {
      const inspectionItemIds = params.inspectionItemIds.filter(
        (id) => !foundIds.includes(id),
      );
      if (inspectionItemIds.length === 0) return;
      throw new AppError({
        code: 'INSPECTION_ITEM_UNAVAILABLE',
        details: { inspectionItemIds },
      });
    },
  }),
});
