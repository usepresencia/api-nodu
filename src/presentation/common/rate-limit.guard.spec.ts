/**
 * Testes do guard de limite de tentativas.
 *
 * @module rate-limit.guard.spec
 * @author presencia.com.br
 */
import { RateLimitGuard } from '@/presentation/common/rate-limit.guard.js';
import { RateLimitExceededException } from '@/presentation/errors/rate-limit-exceeded.exception.js';
import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';

function contextOf(request: object): ExecutionContext {
    return {
        getHandler: () => undefined,
        getClass: () => undefined,
        switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
}

const authenticated = (sub: string, workspaceId = 'w1') => ({
    profile: { authSub: sub },
    workspace: { id: workspaceId, name: 'W' },
});

function build(isPublic = false) {
    const reflector = { getAllAndOverride: () => isPublic } as unknown as Reflector;
    const clock = { now: () => new Date('2026-12-17T12:00:10.000Z') };
    return new RateLimitGuard(reflector, clock, { limit: 2, windowMs: 60_000 });
}

describe('RateLimitGuard', () => {
    it('lança a exceção com os segundos de espera no estouro', () => {
        const guard = build();
        const ctx = contextOf(authenticated('s1'));
        expect(guard.canActivate(ctx)).toBe(true);
        expect(guard.canActivate(ctx)).toBe(true);
        try {
            guard.canActivate(ctx);
            expect.unreachable();
        } catch (error) {
            expect(error).toBeInstanceOf(RateLimitExceededException);
            expect((error as RateLimitExceededException).retryAfterSeconds).toBe(50);
        }
    });

    it('não conta rota pública nem pedido sem perfil ou empresa', () => {
        const pub = build(true);
        for (let i = 0; i < 5; i += 1) expect(pub.canActivate(contextOf({}))).toBe(true);
        const guard = build();
        for (let i = 0; i < 5; i += 1) expect(guard.canActivate(contextOf({}))).toBe(true);
        const noWorkspace = contextOf({ profile: { authSub: 's' } });
        for (let i = 0; i < 5; i += 1) expect(guard.canActivate(noWorkspace)).toBe(true);
    });

    it('a chave inclui a empresa: o mesmo authSub em duas empresas conta separado', () => {
        const guard = build();
        const a = contextOf(authenticated('s1', 'w1'));
        const b = contextOf(authenticated('s1', 'w2'));
        expect(guard.canActivate(a)).toBe(true);
        expect(guard.canActivate(a)).toBe(true);
        expect(() => guard.canActivate(a)).toThrow(RateLimitExceededException);
        expect(guard.canActivate(b)).toBe(true);
        expect(guard.canActivate(b)).toBe(true);
        expect(() => guard.canActivate(b)).toThrow(RateLimitExceededException);
    });
});
