/**
 * Testes do guard global de autenticação.
 *
 * @module authentication.guard.spec
 * @author presencia.com.br
 */
import { Profile } from '@/domain/profiles/profile.entity.js';
import { AuthenticationGuard } from '@/infrastructure/auth/authentication.guard.js';
import { IS_PUBLIC_KEY } from '@/infrastructure/auth/public.decorator.js';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

const now = new Date('2026-12-14T12:00:00.000Z');
const person = {
    sub: 's1',
    firebaseUid: 'fb-1',
    email: 'ana@x.com',
    emailVerified: true,
    name: 'Ana',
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
        guard: new AuthenticationGuard(new Reflector(), { verify } as never, { execute } as never),
    };
}

const active = Profile.create({
    id: 'p1',
    authSub: 's1',
    firebaseUid: null,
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
        expect(execute).toHaveBeenCalledWith(person);
        expect(request.profile).toBe(active);
    });

    it('RF-006: perfil bloqueado recebe 403 ACCESS_NOT_GRANTED', async () => {
        const blocked = Profile.restore({ ...active.toProps(), active: false });
        const { guard: g } = guard(blocked);
        await expect(
            g.canActivate(context({ authorization: 'Bearer tok' }).ctx),
        ).rejects.toMatchObject({
            code: 'ACCESS_NOT_GRANTED',
            message: 'Seu acesso ainda não foi liberado. Fale com o administrador.',
        });
    });

    it('sem token responde 401', async () => {
        const { guard: g } = guard(active);
        await expect(g.canActivate(context({}).ctx)).rejects.toMatchObject({ status: 401 });
    });
});
