import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { DatabaseError, DrizzleQueryError } from '~/server/db';
import type { Variables } from '~/server/v2/auth/middleware';
import { requireAdmin } from '~/server/v2/auth/require-admin';
import { zValidator } from '~/server/v2/lib/z-validator';
import { deleteUserRequestSchema } from './delete-user/request-schema';
import { deleteUser } from './delete-user/usecase';
import { inviteUserRequestSchema } from './invite-user/request-schema';
import { inviteUser } from './invite-user/usecase';
import { listUsersRequestSchema } from './list-users/request-schema';
import { listUsers, type SortOrder, type SortRow } from './list-users/usecase';
import { updateProfileRequestSchema } from './update-profile/request-schema';
import { updateProfile } from './update-profile/usecase';
import { updateUserRoleRequestSchema } from './update-user-role/request-schema';
import { updateUserRole } from './update-user-role/usecase';

const ALLOWED_SORT_KEYS: SortRow[] = ['userName', 'userRole'];

const app = new Hono<{ Variables: Variables }>()
  //admin
  .post(
    '/users',
    requireAdmin,
    zValidator('json', listUsersRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const {
        page = 1,
        itemsPerPage = 10,
        sortRow,
        sortOrder,
      } = c.req.valid('json');

      const sortByKey = ALLOWED_SORT_KEYS.includes(sortRow as SortRow)
        ? (sortRow as SortRow)
        : 'userName';
      const sortOrderValue: SortOrder =
        sortOrder === 'asc' || sortOrder === 'desc' ? sortOrder : 'asc';

      try {
        const result = await listUsers({
          facilityCode,
          page,
          itemsPerPage,
          sortRow: sortByKey,
          sortOrder: sortOrderValue,
        });

        return c.json(result);
      } catch (error) {
        console.error('[settings/users]Error executing query:', error);
        throw new HTTPException(500, {
          message: 'データの取得に失敗しました。',
        });
      }
    },
  )
  .put(
    '/role',
    requireAdmin,
    zValidator('json', updateUserRoleRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const { newUserRole, targetUserId } = c.req.valid('json');

      let result: Awaited<ReturnType<typeof updateUserRole>>;

      try {
        result = await updateUserRole({
          facilityCode,
          newUserRole,
          targetUserId,
        });
      } catch (error) {
        console.error(
          '[settings/role]Error occurred while changing User Role:',
          error,
        );
        throw new HTTPException(500, {
          message: 'サーバーエラーが発生しました。',
        });
      }

      if (!result) {
        throw new HTTPException(404, {
          message: 'Record not found or no changes made',
        });
      }

      return c.body(null, 204);
    },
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
    '/user-data',
    zValidator('json', updateProfileRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const userId = c.get('userId');

      const { userName, userEmail, password } = c.req.valid('json');
      let result: Awaited<ReturnType<typeof updateProfile>>;

      try {
        result = await updateProfile({
          userId,
          facilityCode,
          userName,
          userEmail,
          password,
        });
      } catch (error) {
        if (
          error instanceof DrizzleQueryError &&
          error.cause instanceof DatabaseError &&
          error.cause.code === '23505'
        ) {
          throw new HTTPException(409, {
            message: 'そのメールアドレスはすでに登録されています。',
          });
        }

        console.error(
          '[settings/update]Error occurred while updating user data:',
          error,
        );
        throw new HTTPException(500, {
          message: 'サーバーエラーが発生しました。',
        });
      }

      if (!result) {
        throw new HTTPException(404, {
          message: 'Record not found or no changes made',
        });
      }
      return c.body(null, 204);
    },
  );

export default app;
