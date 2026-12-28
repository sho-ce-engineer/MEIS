/** 画面とサーバーで共通の、点検の値。画面に出す文面は utils/inspectionLabels.ts が決める */
export type InspectionType = 'daily' | 'periodic';

export type InspectionItemCategory =
  | 'exterior'
  | 'function'
  | 'measurement'
  | 'alarm';

/** 答え方。どの部品で出すかは画面が決める */
export type InspectionComponentType = 'check' | 'number' | 'date';
