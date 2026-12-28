import { describe, expect, it } from 'vitest';
import { judgeDeletion } from './judge-deletion';

const reporter = { userId: 'reporter', isAdmin: false };
const admin = { userId: 'admin', isAdmin: true };
const other = { userId: 'other', isAdmin: false };

describe('judgeDeletion', () => {
  it.each([
    [reporter, true, 'deletable'],
    [admin, true, 'deletable'],
    [other, true, 'forbidden'],
    [reporter, false, 'expired'],
    [admin, false, 'expired'],
    [other, false, 'forbidden'],
  ])('%oが、当日かどうか=%sの報告を消すときは%s', (actor, isReportedToday, expected) => {
    expect(
      judgeDeletion({ reporterUserId: 'reporter', isReportedToday }, actor),
    ).toBe(expected);
  });
});
