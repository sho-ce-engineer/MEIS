import { formatInTimeZone } from 'date-fns-tz';

const TIME_ZONE = 'Asia/Tokyo';

/** 日本時間の日付（例：2026-10-15） */
export const formatDate = (value: string | null) =>
  value && formatInTimeZone(value, TIME_ZONE, 'yyyy-MM-dd');

/** 時差の付いた日本時間の日時（例：2026-10-15T09:00:00+09:00） */
export const formatDateTime = (value: string | null) =>
  value && formatInTimeZone(value, TIME_ZONE, "yyyy-MM-dd'T'HH:mm:ssXXX");
