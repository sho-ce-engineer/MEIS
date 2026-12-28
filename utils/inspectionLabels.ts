import type {
  InspectionComponentType,
  InspectionItemCategory,
  InspectionType,
} from '~/types/inspection';

export const INSPECTION_TYPE_LABELS: Record<InspectionType, string> = {
  daily: '日常点検',
  periodic: '定期点検',
};

/** 画面では、この順番で並べる */
export const INSPECTION_ITEM_CATEGORY_LABELS: Record<
  InspectionItemCategory,
  string
> = {
  exterior: '外装点検',
  function: '機能点検',
  measurement: '実測点検',
  alarm: '警報点検',
};

export const INSPECTION_COMPONENT_TYPE_LABELS: Record<
  InspectionComponentType,
  string
> = {
  check: 'OK/NG',
  number: '数値入力',
  date: '日付入力',
};

/** v-selectのitemsに渡す形にする */
export const toSelectItems = <Value extends string>(
  labels: Record<Value, string>,
  values = Object.keys(labels) as Value[],
) => values.map((value) => ({ title: labels[value], value }));
