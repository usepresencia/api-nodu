/**
 * Guard da restauração: confere o papel pelo assunto da URL antes de validar o pedido.
 *
 * @module restore-access.guard
 * @author presencia.com.br
 */
import {
    VERSIONED_RESOURCES,
    type VersionedResources,
    writersOf,
} from '@/application/versions/versioned-subject.js';
import { subjectWriteForbidden } from '@/domain/versions/version.errors.js';
import type { AuthenticatedRequest } from '@/presentation/auth/auth-request.types.js';
import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';

/** Nega com 403 quem não grava o assunto, sem consultar o banco: a existência dele não vaza. */
@Injectable()
export class RestoreAccessGuard implements CanActivate {
    constructor(@Inject(VERSIONED_RESOURCES) private readonly resources: VersionedResources) {}

    canActivate(context: ExecutionContext): boolean {
        const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
        const roles = writersOf(this.resources, String(request.params.subject));
        if (!request.profile || !roles.some(role => request.profile?.roles.includes(role))) {
            throw subjectWriteForbidden();
        }
        return true;
    }
}
