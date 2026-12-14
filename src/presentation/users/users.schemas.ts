/**
 * Schemas de entrada das rotas de usuários.
 *
 * @module users.schemas
 * @author presencia.com.br
 */
import { ROLES } from '@/domain/access/role.js';
import { SCREENS } from '@/domain/access/screen.js';
import { z } from 'zod';

/** Query de `GET /users`: `archived` aceita só `true` ou `false` e vale `false` se ausente. */
export const listUsersQuerySchema = z
    .object({
        archived: z
            .enum(['true', 'false'])
            .default('false')
            .transform(value => value === 'true'),
    })
    .strict();

/** Query validada de `GET /users`. */
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;

/** Corpo de `POST /users`. */
export const registerUserSchema = z
    .object({ name: z.string(), email: z.email(), roles: z.array(z.enum(ROLES)) })
    .strict();

/** Corpo validado de `POST /users`. */
export type RegisterUserInput = z.infer<typeof registerUserSchema>;

/** Corpo de `PATCH /users/:id`. */
export const updateUserAccessSchema = z
    .object({
        roles: z.array(z.enum(ROLES)),
        active: z.boolean(),
        hiddenScreens: z.array(z.enum(SCREENS)),
    })
    .strict();

/** Corpo validado de `PATCH /users/:id`. */
export type UpdateUserAccessInput = z.infer<typeof updateUserAccessSchema>;

/** Parâmetro `:id` das rotas de usuário. */
export const userIdSchema = z.uuid();
