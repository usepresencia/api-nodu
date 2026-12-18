/**
 * Guard de escrita e histórico: confere os escritores do assunto antes de validar a entrada.
 *
 * @module versioned-access.guard
 * @author presencia.com.br
 */
import { assertCanWrite, OWNER_ONLY } from '@/application/versions/assert-can-write.js';
import {
    parseSubject,
    resourceFor,
    VERSIONED_RESOURCES,
    type VersionedResources,
} from '@/application/versions/versioned-subject.js';
import type { AuthenticatedRequest } from '@/presentation/auth/auth-request.types.js';
import {
    VERSIONED_SUBJECT,
    type SubjectRoute,
} from '@/presentation/versions/versioned-access.decorator.js';
import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

/** Nega com 403 quem não grava o assunto, sem consultar o banco: a existência dele não vaza. */
@Injectable()
export class VersionedAccessGuard implements CanActivate {
    constructor(
        @Inject(VERSIONED_RESOURCES) private readonly resources: VersionedResources,
        private readonly reflector: Reflector,
    ) {}

    canActivate(context: ExecutionContext): boolean {
        const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
        const route = this.reflector.get<SubjectRoute>(VERSIONED_SUBJECT, context.getHandler()) ?? {
            raw: true,
        };
        const raw =
            'fixed' in route
                ? route.fixed
                : 'raw' in route
                  ? String(request.params.subject)
                  : `${route.kind}:${String(request.params[route.parameter])}`;
        const subject = parseSubject(raw);
        const resource = subject && resourceFor(this.resources, subject);
        assertCanWrite(
            request.profile,
            subject && resource ? resource.writers(subject) : OWNER_ONLY,
        );
        return true;
    }
}
