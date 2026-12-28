import { AppError } from '~/server/v2/lib/app-error';
import {
  type ReorderInspectionItemRowsParams,
  reorderInspectionItemRows,
} from './drizzle-repository';

export type ReorderInspectionItemsParams = Omit<
  ReorderInspectionItemRowsParams,
  'assertUnchanged'
>;

export const reorderInspectionItems = async (
  params: ReorderInspectionItemsParams,
) => ({
  items: await reorderInspectionItemRows({
    ...params,
    assertUnchanged: (currentIds) => {
      const sentIds = params.inspectionItemIds;
      const details = {
        staleInspectionItemIds: sentIds.filter(
          (id) => !currentIds.includes(id),
        ),
        missingInspectionItemIds: currentIds.filter(
          (id) => !sentIds.includes(id),
        ),
      };
      if (Object.values(details).every((ids) => ids.length === 0)) return;
      throw new AppError({ code: 'INSPECTION_ITEMS_CHANGED', details });
    },
  }),
});
