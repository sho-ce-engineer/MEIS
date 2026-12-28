import { describe, expect, it } from 'vitest';
import { resolveNumericFields } from './resolve-numeric-fields';

const current = {
  suffix: 'mL/h',
  min: 0,
  max: 200,
  lowerLimit: 90,
  upperLimit: 110,
};
const empty = {
  suffix: null,
  min: null,
  max: null,
  lowerLimit: null,
  upperLimit: null,
};

const getFields = (params: Parameters<typeof resolveNumericFields>[0]) => {
  try {
    resolveNumericFields(params);
  } catch (error) {
    return (error as { apiError: { details: { fields: unknown } } }).apiError
      .details.fields;
  }
};

describe('resolveNumericFields', () => {
  it('数値なら、送った項目だけを今の値から変える', () => {
    expect(
      resolveNumericFields({
        inspectionComponentType: 'number',
        input: { min: 10, suffix: null },
        current,
      }),
    ).toEqual({ ...current, min: 10, suffix: null });
  });

  it('数値以外なら、今の値によらず空にする。nullは送ってもよい', () => {
    expect(
      resolveNumericFields({
        inspectionComponentType: 'check',
        input: empty,
        current,
      }),
    ).toEqual(empty);
  });

  it('数値以外で値を送ると、0でもnot_allowed', () => {
    expect(
      getFields({
        inspectionComponentType: 'check',
        input: { ...empty, min: 0 },
      }),
    ).toEqual([{ field: 'min', reason: 'not_allowed' }]);
  });

  it('片方だけを送ったときも、今のもう片方との大小を確かめる', () => {
    expect(
      getFields({
        inspectionComponentType: 'number',
        input: { upperLimit: 89 },
        current,
      }),
    ).toEqual([
      { field: 'lowerLimit', reason: 'range_reversed' },
      { field: 'upperLimit', reason: 'range_reversed' },
    ]);
  });

  it('送っていない組が前から逆でも、ほかの項目は更新できる', () => {
    const reversed = { ...current, min: 300 };

    expect(
      resolveNumericFields({
        inspectionComponentType: 'number',
        input: { suffix: 'L/h' },
        current: reversed,
      }),
    ).toEqual({ ...reversed, suffix: 'L/h' });
  });
});
