import { sendMail } from '~/server/mail/send-mail';
import { generateInviteCode } from '../lib/generate-invite-code';
import { makeInvitationMailTxt } from '../lib/make-invite-mail-text';
import { insertInvitationRow, selectInviterName } from './drizzle-repository';

export interface InviteUserParams {
  email: string;
  userRole: string;
  facilityCode: string;
  facilityName: string;
  invitedByUserId: string;
}

/** 招待を保存してから、メールを送る。メールを送れなくても、招待は残す */
export const inviteUser = async ({
  email,
  userRole,
  facilityCode,
  facilityName,
  invitedByUserId,
}: InviteUserParams) => {
  const invitedByUserName = await selectInviterName({
    userId: invitedByUserId,
    facilityCode,
  });

  if (!invitedByUserName) {
    throw new Error(`Inviter not found for user_id: ${invitedByUserId}`);
  }

  const inviteCode = generateInviteCode();

  await insertInvitationRow({
    email,
    facilityCode,
    userRole,
    invitedByUserId,
    inviteCode,
  });

  const { text, html } = makeInvitationMailTxt({
    facilityName,
    invitedByUserName,
    inviteCode,
  });

  try {
    await sendMail(
      email,
      'クラウド医療機器管理M.E.I.S｜施設から招待状が届きました！',
      text,
      html,
    );
  } catch (error) {
    console.error('[settings/sendMail]Error send invite mail to User:', error);
    return { isMailSent: false };
  }

  return { isMailSent: true };
};
