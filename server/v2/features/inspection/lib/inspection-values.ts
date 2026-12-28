import type {
  InspectionComponentType,
  InspectionItemCategory,
  InspectionType,
} from '~/types/inspection';

export const INSPECTION_TYPES = [
  'daily',
  'periodic',
] as const satisfies InspectionType[];

/** 一覧は、この順番で並べる */
export const INSPECTION_ITEM_CATEGORIES = [
  'exterior',
  'function',
  'measurement',
  'alarm',
] as const satisfies InspectionItemCategory[];

export const INSPECTION_COMPONENT_TYPES = [
  'check',
  'number',
  'date',
] as const satisfies InspectionComponentType[];
