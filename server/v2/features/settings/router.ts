import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { Variables } from '~/server/v2/auth/middleware';
import { requireAdmin } from '~/server/v2/auth/require-admin';
import { zValidator } from '~/server/v2/lib/z-validator';
import { deleteUserRequestSchema } from './delete-user/request-schema';
import { deleteUser } from './delete-user/usecase';
import { inviteUserRequestSchema } from './invite-user/request-schema';
import { inviteUser } from './invite-user/usecase';
import { listUsersRequestSchema } from './list-users/request-schema';
import { listUsers } from './list-users/usecase';
import { updateProfileRequestSchema } from './update-profile/request-schema';
import { updateProfile } from './update-profile/usecase';
import { updateUserRoleRequestSchema } from './update-user-role/request-schema';
import { updateUserRole } from './update-user-role/usecase';

const app = new Hono<{ Variables: Variables }>()
  //admin
  .get(
    '/users',
    requireAdmin,
    zValidator('query', listUsersRequestSchema),
    async (c) =>
      c.json(
        await listUsers({
          facilityCode: c.get('facilityCode'),
          ...c.req.valid('query'),
        }),
      ),
  )
  .put(
    '/users/:userId/role',
    requireAdmin,
    zValidator('json', updateUserRoleRequestSchema),
    async (c) =>
      c.json(
        await updateUserRole({
          facilityCode: c.get('facilityCode'),
          userId: c.req.param('userId'),
          ...c.req.valid('json'),
        }),
      ),
  )
  .delete(
    '/user',
    requireAdmin,
    zValidator('json', deleteUserRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const { targetUserId } = c.req.valid('json');

      let result: Awaited<ReturnType<typeof deleteUser>>;

      try {
        result = await deleteUser({ facilityCode, targetUserId });
      } catch (error) {
        console.error('[settings/delete]Error deleting User:', error);
        throw new HTTPException(500, {
          message: 'サーバーエラーが発生しました。',
        });
      }

      if (!result) {
        throw new HTTPException(404, {
          message: 'Record not found or no changes made',
        });
      }

      return c.json(result);
    },
  )
  .post(
    '/invitations',
    requireAdmin,
    zValidator('json', inviteUserRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const facilityName = c.get('facilityName');
      const invitedByUserId = c.get('userId');

      const { email, userRole } = c.req.valid('json');

      let result: Awaited<ReturnType<typeof inviteUser>>;

      try {
        result = await inviteUser({
          email,
          userRole,
          facilityCode,
          facilityName,
          invitedByUserId,
        });
      } catch (error) {
        console.error('[settings/invite]Error invite User:', error);
        throw new HTTPException(500, {
          message: 'サーバーエラーが発生しました。',
        });
      }

      if (!result.isMailSent) {
        throw new HTTPException(500, {
          message:
            '招待メールの送信に失敗しました。招待情報は保存されています。管理者に連絡してください。',
        });
      }
      return c.body(null, 204);
    },
  )
  //general
  .patch(
    '/profile',
    zValidator('json', updateProfileRequestSchema),
    async (c) =>
      c.json(
        await updateProfile({
          userId: c.get('userId'),
          facilityCode: c.get('facilityCode'),
          ...c.req.valid('json'),
        }),
      ),
  );

export default app;
