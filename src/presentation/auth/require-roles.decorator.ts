/**
 * Exigência de papel para acessar a rota.
 *
 * @module require-roles.decorator
 * @author presencia.com.br
 */
import type { Role } from '@/domain/access/role.js';
import { type CustomDecorator, SetMetadata } from '@nestjs/common';

/** Chave de metadado da exigência de papel. */
export const REQUIRED_ROLES_KEY = 'requiredRoles';

/** Exige que a pessoa tenha pelo menos um dos papéis informados. */
export const RequireRoles = (...roles: Role[]): CustomDecorator<string> =>
    SetMetadata(REQUIRED_ROLES_KEY, roles);
