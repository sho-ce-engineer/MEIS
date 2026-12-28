import { z } from 'zod';

const equipmentStatusSchema = z.enum(['active', 'inactive']);

export type EquipmentStatus = z.infer<typeof equipmentStatusSchema>;

/** 候補の一覧（院内管理ID・種別・メーカー・型番）に共通の条件 */
export const listCandidatesRequestSchema = z.strictObject({
  // クエリ文字列の値は、1つなら文字列、2つ以上なら配列で届く
  equipmentStatus: z.preprocess(
    (value) => (value === undefined ? undefined : [value].flat()),
    z.array(equipmentStatusSchema).default(['active']),
  ),
});
