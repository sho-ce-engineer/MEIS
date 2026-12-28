import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { issues, users } from '~/server/db/schema';
import { addEquipment, addTwoFacilities, addUser } from '../support/seed';
import { startApi } from '../support/startApi';

const { db, request } = await startApi();

beforeEach(async () => {
  await addTwoFacilities(db);
  await addUser(db, { userId: 'userA2', facilityCode: 'A' });
  await addEquipment(db, { equipmentId: 'ME-001', facilityCode: 'A' });
  await addEquipment(db, { equipmentId: 'ME-002', facilityCode: 'A' });
  await addEquipment(db, {
    equipmentId: 'ME-OLD',
    facilityCode: 'A',
    equipmentStatus: 'inactive',
  });
  await addEquipment(db, { equipmentId: 'ME-B', facilityCode: 'B' });
});

interface Issue {
  issueId: string;
  description: string;
  deletable: boolean;
}

const addIssue = (overrides: object = {}, as = 'userA') =>
  request('POST', '/issues', {
    as,
    body: {
      equipmentId: 'ME-001',
      respondedAt: '2026-04-01T10:30:00+09:00',
      location: 'ICU',
      description: '電源が入らない',
      ...overrides,
    },
  });

const createIssue = async (overrides: object = {}, as = 'userA') => {
  const { status, body } = await addIssue(overrides, as);
  expect(status).toBe(201);
  return body as Issue;
};

const listIssues = async (query = '', as = 'userA') => {
  const { status, body } = await request('GET', `/issues?${query}`, { as });
  expect(status).toBe(200);
  return body as { items: Issue[]; total: number };
};

const listDescriptions = async (query: Record<string, string> = {}) => {
  const { items, total } = await listIssues(
    new URLSearchParams(query).toString(),
  );
  expect(total).toBe(items.length);
  return items.map(({ description }) => description);
};

const getIssue = (issueId: string, as = 'userA') =>
  request('GET', `/issues/${issueId}`, { as });

const deleteIssue = (issueId: string, as = 'userA') =>
  request('DELETE', `/issues/${issueId}`, { as });

const moveCreatedAt = (issueId: string, createdAt: string | null) =>
  db.update(issues).set({ createdAt }).where(eq(issues.issueId, issueId));

const invalidInput = (...fields: [field: string, reason: string][]) => ({
  status: 400,
  body: {
    code: 'INVALID_INPUT',
    details: { fields: fields.map(([field, reason]) => ({ field, reason })) },
  },
});

describe('報告の追加', () => {
  it('報告者はログイン中の本人になり、機器の名前と製造番号は台帳から写す', async () => {
    const issue = await createIssue();

    expect(issue).toEqual({
      issueId: expect.any(String),
      respondedAt: '2026-04-01T10:30:00+09:00',
      reporterName: 'userA',
      equipmentId: 'ME-001',
      equipmentName: '輸液ポンプ',
      equipmentSerialNumber: 'SN-ME-001',
      location: 'ICU',
      description: '電源が入らない',
      createdAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT[\d:]{8}\+09:00$/),
      deletable: true,
    });
    expect((await getIssue(issue.issueId)).body).toEqual(issue);
  });

  it('報告者を送ると400', async () => {
    expect(await addIssue({ reporter: 'adminA' })).toEqual(
      invalidInput(['reporter', 'not_allowed']),
    );
  });

  it('製造番号だけでも、台帳の機器と結び付く', async () => {
    expect(
      await createIssue({
        equipmentId: '',
        equipmentSerialNumber: ' SN-ME-002 ',
      }),
    ).toMatchObject({
      equipmentId: 'ME-002',
      equipmentSerialNumber: 'SN-ME-002',
    });
  });

  it('台帳に無い製造番号は、院内管理IDを空のまま記録する', async () => {
    // SN-ME-B は、ほかの施設の台帳にだけある
    const issue = await createIssue({
      equipmentId: null,
      equipmentSerialNumber: 'SN-ME-B',
    });

    const expected = {
      equipmentId: null,
      equipmentSerialNumber: 'SN-ME-B',
    };
    expect(issue).toMatchObject({ ...expected, equipmentName: null });
    expect((await listIssues()).items).toMatchObject([expected]);
  });

  it('対象の機器に誤りがあると、項目と理由を返し、記録しない', async () => {
    await addEquipment(db, {
      equipmentId: 'ME-003',
      facilityCode: 'A',
      equipmentSerialNumber: 'SN-ME-002',
    });

    expect(await addIssue({ equipmentId: null })).toEqual(
      invalidInput(
        ['equipmentId', 'required'],
        ['equipmentSerialNumber', 'required'],
      ),
    );
    expect(await addIssue({ equipmentId: 'ME-B' })).toEqual(
      invalidInput(['equipmentId', 'not_found']),
    );
    expect(await addIssue({ equipmentId: 'ME-OLD' })).toEqual(
      invalidInput(['equipmentId', 'equipment_inactive']),
    );
    expect(await addIssue({ equipmentSerialNumber: 'SN-ME-002' })).toEqual(
      invalidInput(['equipmentSerialNumber', 'serial_number_mismatch']),
    );
    expect(
      await addIssue({ equipmentId: null, equipmentSerialNumber: 'SN-ME-OLD' }),
    ).toEqual(invalidInput(['equipmentSerialNumber', 'equipment_inactive']));
    expect(
      await addIssue({ equipmentId: null, equipmentSerialNumber: 'SN-ME-002' }),
    ).toEqual(invalidInput(['equipmentSerialNumber', 'multiple_matches']));
    expect((await listIssues()).total).toBe(0);
  });

  it('対応日時が未来か、時差が付いていなければ400', async () => {
    const future = new Date(Date.now() + 60_000).toISOString();

    expect(await addIssue({ respondedAt: future })).toEqual(
      invalidInput(['respondedAt', 'in_future']),
    );
    expect(await addIssue({ respondedAt: '2026-04-01T10:30:00' })).toEqual(
      invalidInput(['respondedAt', 'invalid_format']),
    );
  });
});

describe('一覧', () => {
  it('表に出す列だけを、自分の施設の分だけ返す', async () => {
    const { issueId } = await createIssue();

    expect(await listIssues()).toEqual({
      items: [
        {
          issueId,
          respondedAt: '2026-04-01T10:30:00+09:00',
          reporterName: 'userA',
          equipmentId: 'ME-001',
          equipmentSerialNumber: 'SN-ME-001',
          location: 'ICU',
          description: '電源が入らない',
        },
      ],
      total: 1,
    });
    expect(await listIssues('', 'adminB')).toEqual({ items: [], total: 0 });
  });

  it('報告者の名前は、今の名前を返す', async () => {
    const { issueId } = await createIssue();
    await db
      .update(users)
      .set({ userName: '新しい名前' })
      .where(eq(users.userId, 'userA'));

    const expected = { reporterName: '新しい名前' };
    expect((await listIssues()).items).toMatchObject([expected]);
    expect((await getIssue(issueId)).body).toMatchObject(expected);
  });

  it('日本時間の対応日・機器・製造番号・場所で絞り込め、新しい順に並ぶ', async () => {
    // 日本時間では4月1日の23:59と、4月2日の0:00
    await createIssue({
      description: '1日',
      respondedAt: '2026-04-01T14:59:00Z',
    });
    await createIssue({
      description: '2日',
      respondedAt: '2026-04-01T15:00:00Z',
      equipmentId: 'ME-002',
      location: '3階病棟',
    });

    expect(await listDescriptions()).toEqual(['2日', '1日']);
    expect(await listDescriptions({ respondedDate: '2026-04-01' })).toEqual([
      '1日',
    ]);
    expect(await listDescriptions({ equipmentId: 'me-002' })).toEqual(['2日']);
    expect(await listDescriptions({ equipmentSerialNumber: 'ME-001' })).toEqual(
      ['1日'],
    );
    expect(await listDescriptions({ location: '病棟' })).toEqual(['2日']);
  });

  it('報告者の名前の順に並べ替えられる', async () => {
    await createIssue({ description: '一般' }, 'userA');
    await createIssue({ description: '管理者' }, 'adminA');

    expect(
      await listDescriptions({ sortBy: 'reporterName', sortOrder: 'asc' }),
    ).toEqual(['管理者', '一般']);
  });

  it('並べ替えの値が同じでも、全ページをたどるとすべての報告が1回ずつ出る', async () => {
    const issueIds = Array.from(
      { length: 40 },
      (_, index) => `issue-${String(index).padStart(2, '0')}`,
    );
    await db.insert(issues).values(
      // IDの順と違う順番で追加する
      issueIds.toReversed().map((issueId) => ({
        issueId,
        facilityCode: 'A',
        reporterUserId: 'userA',
        respondedAt: '2026-04-01T00:00:00Z',
        location: 'ICU',
        description: issueId,
      })),
    );

    const seen: string[] = [];
    for (let page = 1; page <= 4; page++) {
      const { items } = await listIssues(`sortBy=location&page=${page}`);
      seen.push(...items.map(({ issueId }) => issueId));
    }

    expect(seen).toEqual(issueIds);
  });

  it.each([
    ['sortBy=description', 'sortBy', 'invalid_value'],
    ['itemsPerPage=1000000', 'itemsPerPage', 'too_big'],
    ['respondedDate=2026-4-1', 'respondedDate', 'invalid_format'],
    ['sortRow=location', 'sortRow', 'not_allowed'],
  ])('決めていない条件（%s）は400', async (query, field, reason) => {
    expect(await request('GET', `/issues?${query}`, { as: 'userA' })).toEqual(
      invalidInput([field, reason]),
    );
  });
});

it('当日の件数は、自分の施設の今日対応した報告だけを数える', async () => {
  await createIssue({ respondedAt: new Date().toISOString() });
  await createIssue();

  const own = await request('GET', '/issues/count', { as: 'userA' });
  const other = await request('GET', '/issues/count', { as: 'adminB' });

  expect(own.body).toEqual({ count: 1 });
  expect(other.body).toEqual({ count: 0 });
});

describe('削除', () => {
  it.each([
    'userA',
    'adminA',
  ])('当日の報告は、報告者本人と管理者（%s）が削除できる', async (as) => {
    const { issueId } = await createIssue();

    expect((await getIssue(issueId, as)).body).toMatchObject({
      deletable: true,
    });
    expect((await deleteIssue(issueId, as)).status).toBe(204);
    expect((await listIssues()).total).toBe(0);
  });

  it('ほかの一般のユーザーは403', async () => {
    const { issueId } = await createIssue();

    expect((await getIssue(issueId, 'userA2')).body).toMatchObject({
      deletable: false,
    });
    expect(await deleteIssue(issueId, 'userA2')).toEqual({
      status: 403,
      body: { code: 'FORBIDDEN' },
    });
    expect((await listIssues()).total).toBe(1);
  });

  it.each([
    ['前の日に報告した', new Date(Date.now() - 86_400_000).toISOString()],
    ['報告した日時が無い', null],
  ])('%sものは、管理者でも400', async (_, createdAt) => {
    // 対応日時が今日でも、報告した日で決まる
    const { issueId } = await createIssue({
      respondedAt: new Date().toISOString(),
    });
    await moveCreatedAt(issueId, createdAt);

    expect((await getIssue(issueId, 'adminA')).body).toMatchObject({
      deletable: false,
    });
    expect(await deleteIssue(issueId, 'adminA')).toEqual({
      status: 400,
      body: { code: 'DELETE_PERIOD_EXPIRED' },
    });
    expect((await listIssues()).total).toBe(1);
  });

  it('無い報告と、ほかの施設の報告は、取得も削除も404', async () => {
    const { issueId } = await createIssue();
    const notFound = { status: 404, body: { code: 'NOT_FOUND' } };

    expect(await getIssue('unknown')).toEqual(notFound);
    expect(await deleteIssue('unknown')).toEqual(notFound);
    expect(await getIssue(issueId, 'adminB')).toEqual(notFound);
    expect(await deleteIssue(issueId, 'adminB')).toEqual(notFound);
    expect((await listIssues()).total).toBe(1);
  });
});
