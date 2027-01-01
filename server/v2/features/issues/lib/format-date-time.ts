import { formatInTimeZone } from 'date-fns-tz';

/** 時差の付いた日本時間の日時（例：2026-10-16T14:30:00+09:00） */
export const formatDateTime = (value: string) =>
  formatInTimeZone(value, 'Asia/Tokyo', "yyyy-MM-dd'T'HH:mm:ssXXX");
