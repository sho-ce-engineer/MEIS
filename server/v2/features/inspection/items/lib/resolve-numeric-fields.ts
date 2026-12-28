import { AppError } from '~/server/v2/lib/app-error';
import type { FieldError } from '~/types/api-error';
import type { InspectionComponentType } from '~/types/inspection';

const NUMERIC_FIELDS = [
  'suffix',
  'min',
  'max',
  'lowerLimit',
  'upperLimit',
] as const;

const RANGES = [
  ['min', 'max'],
  ['lowerLimit', 'upperLimit'],
] as const;

export interface NumericFields {
  suffix: string | null;
  min: number | null;
  max: number | null;
  lowerLimit: number | null;
  upperLimit: number | null;
}

const EMPTY: NumericFields = {
  suffix: null,
  min: null,
  max: null,
  lowerLimit: null,
  upperLimit: null,
};

const findErrors = (
  isNumber: boolean,
  input: Partial<NumericFields>,
  resolved: NumericFields,
): FieldError[] => {
  if (!isNumber) {
    return NUMERIC_FIELDS.filter(
      (field) => (input[field] ?? null) !== null,
    ).map((field) => ({ field, reason: 'not_allowed' }));
  }

  return RANGES.filter(([lower, upper]) => {
    // 送られていない組は見ない。前からの値の誤りで、ほかの項目の更新を止めないため
    const isSent = input[lower] !== undefined || input[upper] !== undefined;
    const from = resolved[lower];
    const to = resolved[upper];
    return isSent && from !== null && to !== null && from > to;
  })
    .flat()
    .map((field) => ({ field, reason: 'range_reversed' }));
};

export interface ResolveNumericFieldsParams {
  /** 保存したあとの入力の形 */
  inspectionComponentType: InspectionComponentType | null;
  input: Partial<NumericFields>;
  /** 更新のときの、今の値 */
  current?: NumericFields;
}

/** 入力の形が数値のときだけ使う5項目について、保存する値を決める */
export const resolveNumericFields = ({
  inspectionComponentType,
  input,
  current = EMPTY,
}: ResolveNumericFieldsParams): NumericFields => {
  const { suffix, min, max, lowerLimit, upperLimit } = { ...current, ...input };
  const resolved = { suffix, min, max, lowerLimit, upperLimit };
  const isNumber = inspectionComponentType === 'number';

  const fields = findErrors(isNumber, input, resolved);
  if (fields.length > 0) {
    throw new AppError({ code: 'INVALID_INPUT', details: { fields } });
  }
  return isNumber ? resolved : EMPTY;
};
