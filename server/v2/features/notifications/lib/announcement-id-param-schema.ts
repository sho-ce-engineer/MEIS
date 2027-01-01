import { z } from 'zod';

/** URLの:announcementId。DBのinteger型に入る範囲だけを受け付ける */
export const announcementIdParamSchema = z.object({
  announcementId: z.coerce.number().pipe(z.int32().positive()),
});
