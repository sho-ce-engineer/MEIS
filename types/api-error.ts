/** 画面とサーバーの約束ごと。文面は画面が決めるので、ここには書かない */
export type ApiErrorCode =
  | 'INVALID_INPUT'
  | 'CURRENT_PASSWORD_INCORRECT'
  | 'LAST_ADMIN'
  | 'DELETE_PERIOD_EXPIRED'
  | 'INSPECTION_ITEM_UNAVAILABLE'
  | 'INSPECTION_ITEM_ORDER_MISMATCH'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'EQUIPMENT_ID_ALREADY_USED'
  | 'EMAIL_ALREADY_USED'
  | 'INSPECTION_ITEMS_CHANGED'
  | 'INTERNAL';

export type FieldErrorReason =
  | 'required'
  | 'invalid_type'
  | 'invalid_format'
  | 'invalid_value'
  | 'too_small'
  | 'too_big'
  | 'not_allowed'
  | 'range_reversed'
  | 'in_future'
  | 'not_found'
  | 'equipment_inactive'
  | 'serial_number_mismatch'
  | 'multiple_matches';

export interface FieldError {
  /** 配列を送るAPIで、0から数えた位置 */
  index?: number;
  /** リクエストの項目名 */
  field: string;
  reason: FieldErrorReason;
}

export interface InspectionItemDiff {
  /** 送られたが、今は使えない点検項目 */
  staleInspectionItemIds: string[];
  /** 今あるのに、送られなかった点検項目 */
  missingInspectionItemIds: string[];
}

/** detailsを持つcodeだけを書く。ここに無いcodeはdetailsを付けない */
export interface ApiErrorDetails {
  INVALID_INPUT: { fields: FieldError[] };
  INSPECTION_ITEM_UNAVAILABLE: { inspectionItemIds: string[] };
  INSPECTION_ITEM_ORDER_MISMATCH: InspectionItemDiff;
  INSPECTION_ITEMS_CHANGED: InspectionItemDiff;
}

export type ApiError = {
  [Code in ApiErrorCode]: Code extends keyof ApiErrorDetails
    ? { code: Code; details: ApiErrorDetails[Code] }
    : { code: Code };
}[ApiErrorCode];

/** codeに置き換え終わるまで残す、前のエラーの形 */
export interface LegacyApiError {
  message: string;
}
