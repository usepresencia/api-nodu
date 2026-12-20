/**
 * Testes do guard global de autenticação.
 *
 * @module authentication.guard.spec
 * @author presencia.com.br
 */
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import { AuthenticationGuard } from '@/presentation/auth/authentication.guard.js';
import { IS_PUBLIC_KEY } from '@/presentation/auth/public.decorator.js';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { aProfile } from '@test/support/profile-builder.js';
import { WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-14T12:00:00.000Z');
const person = {
    sub: 's1',
    email: 'ana@x.com',
    emailVerified: true,
    name: 'Ana',
    tenant: { id: '5b0c1f4e-6a53-4f0b-9d0e-3c2a7e8d1a01', name: 'Agência' },
    memberships: [
        { companyId: '5b0c1f4e-6a53-4f0b-9d0e-3c2a7e8d1a01', role: 'sales', name: 'Agência' },
    ],
};

function context(headers: Record<string, string>, isPublic = false) {
    const request: Record<string, unknown> = { headers };
    const handler = () => undefined;
    if (isPublic) Reflect.defineMetadata(IS_PUBLIC_KEY, true, handler);
    const ctx = {
        getHandler: () => handler,
        getClass: () => class {},
        switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { ctx, request };
}

function guard(profile: Profile) {
    const verify = vi.fn().mockResolvedValue(person);
    const execute = vi.fn().mockResolvedValue(profile);
    return {
        verify,
        execute,
        guard: new AuthenticationGuard(new Reflector(), { verify }, { execute } as never),
    };
}

const active = aProfile({
    id: 'p1',
    workspaceId: WS,
    authSub: 's1',
    email: 'ana@x.com',
    name: 'Ana',
    roles: [],
    now,
});

describe('AuthenticationGuard', () => {
    it('rota pública passa sem token', async () => {
        const { guard: g, verify } = guard(active);
        await expect(g.canActivate(context({}, true).ctx)).resolves.toBe(true);
        expect(verify).not.toHaveBeenCalled();
    });

    it('RF-007: valida o token, provisiona e grava o perfil na requisição', async () => {
        const { guard: g, verify, execute } = guard(active);
        const { ctx, request } = context({ authorization: 'Bearer tok' });
        await expect(g.canActivate(ctx)).resolves.toBe(true);
        expect(verify).toHaveBeenCalledWith('tok');
        expect(execute).toHaveBeenCalledWith(
            expect.objectContaining({ sub: 's1' }),
            person.tenant.id,
        );
        expect(request.workspace).toEqual(person.tenant);
        expect(request.profile).toBe(active);
    });

    it('RF-006: perfil bloqueado recebe 403 ACCESS_NOT_GRANTED', async () => {
        const blocked = Profile.rehydrate({ ...active.toProps(), active: false });
        const { guard: g, execute } = guard(blocked);
        execute.mockRejectedValue(
            new DomainError(
                ErrorCode.ACCESS_NOT_GRANTED,
                'Seu acesso ainda não foi liberado. Fale com o responsável pelo acesso.',
            ),
        );
        await expect(
            g.canActivate(context({ authorization: 'Bearer tok' }).ctx),
        ).rejects.toMatchObject({
            code: 'ACCESS_NOT_GRANTED',
            message: 'Seu acesso ainda não foi liberado. Fale com o responsável pelo acesso.',
        });
    });

    it('token sem tenant responde 401 e não provisiona', async () => {
        const { guard: g, verify, execute } = guard(active);
        verify.mockResolvedValue({ ...person, tenant: null });
        await expect(
            g.canActivate(context({ authorization: 'Bearer tok' }).ctx),
        ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
        expect(execute).not.toHaveBeenCalled();
    });

    it('sem token responde 401', async () => {
        const { guard: g } = guard(active);
        await expect(g.canActivate(context({}).ctx)).rejects.toMatchObject({
            code: 'UNAUTHORIZED',
        });
    });
});
