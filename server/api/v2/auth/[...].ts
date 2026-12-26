import { NuxtAuthHandler } from '#auth';
import { authOptions } from '~/server/v2/auth/auth-options';

export default NuxtAuthHandler(authOptions);
