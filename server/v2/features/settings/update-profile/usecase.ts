import bcrypt from 'bcryptjs';
import { AppError } from '~/server/v2/lib/app-error';
import { selectPasswordHash, updateProfileRow } from './drizzle-repository';

export interface UpdateProfileParams {
  userId: string;
  facilityCode: string;
  currentPassword: string;
  /** 以下は、渡したものだけを変える */
  userName?: string;
  userEmail?: string;
  password?: string;
}

export const updateProfile = async ({
  userId,
  facilityCode,
  currentPassword,
  userName,
  userEmail,
  password,
}: UpdateProfileParams) => {
  const currentHash = await selectPasswordHash({ userId, facilityCode });
  if (currentHash === undefined) {
    throw new AppError({ code: 'NOT_FOUND' });
  }
  if (!(await bcrypt.compare(currentPassword, currentHash))) {
    throw new AppError({ code: 'CURRENT_PASSWORD_INCORRECT' });
  }

  const profile = await updateProfileRow({
    userId,
    facilityCode,
    userName,
    userEmail,
    hashedPassword:
      password === undefined ? undefined : await bcrypt.hash(password, 10),
  });
  if (!profile) {
    throw new AppError({ code: 'NOT_FOUND' });
  }

  return profile;
};
