import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { inviteUser } from './usecase';

const {
  selectInviterNameMock,
  insertInvitationRowMock,
  makeInvitationMailTxtMock,
  sendMailMock,
} = vi.hoisted(() => ({
  selectInviterNameMock: vi.fn(),
  insertInvitationRowMock: vi.fn(),
  makeInvitationMailTxtMock: vi.fn(),
  sendMailMock: vi.fn(),
}));

vi.mock('./drizzle-repository', () => ({
  selectInviterName: selectInviterNameMock,
  insertInvitationRow: insertInvitationRowMock,
}));
vi.mock('../lib/generate-invite-code', () => ({
  generateInviteCode: () => 'test-invite-code',
}));
vi.mock('../lib/make-invite-mail-text', () => ({
  makeInvitationMailTxt: makeInvitationMailTxtMock,
}));
vi.mock('~/server/mail/send-mail', () => ({ sendMail: sendMailMock }));

const params = {
  email: 'invitee@example.com',
  userRole: 'general',
  facilityCode: 'FAC001',
  facilityName: 'FAC001施設',
  invitedByUserId: 'user-1',
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  selectInviterNameMock.mockResolvedValue('山田太郎');
  makeInvitationMailTxtMock.mockReturnValue({ text: 'text', html: 'html' });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('inviteUser', () => {
  it('招待を保存してから、同じ招待コードのメールを送る', async () => {
    expect(await inviteUser(params)).toEqual({ isMailSent: true });

    expect(insertInvitationRowMock).toHaveBeenCalledWith({
      email: 'invitee@example.com',
      facilityCode: 'FAC001',
      userRole: 'general',
      invitedByUserId: 'user-1',
      inviteCode: 'test-invite-code',
    });
    expect(makeInvitationMailTxtMock).toHaveBeenCalledWith({
      facilityName: 'FAC001施設',
      invitedByUserName: '山田太郎',
      inviteCode: 'test-invite-code',
    });
    expect(sendMailMock).toHaveBeenCalledWith(
      'invitee@example.com',
      expect.any(String),
      'text',
      'html',
    );
    expect(insertInvitationRowMock).toHaveBeenCalledBefore(sendMailMock);
  });

  it('招待者が見つからない場合、保存もメールの送信もせずに失敗する', async () => {
    selectInviterNameMock.mockResolvedValue(undefined);

    await expect(inviteUser(params)).rejects.toThrow('Inviter not found');
    expect(insertInvitationRowMock).not.toHaveBeenCalled();
    expect(sendMailMock).not.toHaveBeenCalled();
  });

  it('招待の保存に失敗した場合、メールを送らずに失敗する', async () => {
    insertInvitationRowMock.mockRejectedValue(new Error('DB接続エラー'));

    await expect(inviteUser(params)).rejects.toThrow('DB接続エラー');
    expect(sendMailMock).not.toHaveBeenCalled();
  });

  it('メールの送信に失敗した場合、保存は済んでいるので、送れなかったことを返す', async () => {
    sendMailMock.mockRejectedValue(new Error('メール送信エラー'));

    expect(await inviteUser(params)).toEqual({ isMailSent: false });
    expect(insertInvitationRowMock).toHaveBeenCalledOnce();
  });
});
