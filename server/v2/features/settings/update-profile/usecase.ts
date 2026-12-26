import bcrypt from 'bcryptjs';
import { updateProfileRow } from './drizzle-repository';

export interface UpdateProfileParams {
  userId: string;
  facilityCode: string;
  userName: string;
  userEmail: string;
  password?: string;
}

export const updateProfile = async ({
  password,
  ...profile
}: UpdateProfileParams) => {
  const hashedPassword = password ? await bcrypt.hash(password, 10) : undefined;

  return await updateProfileRow({ ...profile, hashedPassword });
};
