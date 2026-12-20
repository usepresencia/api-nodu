/**
 * Testes do guard de painel e de financeiro.
 *
 * @module panel-access.guard.spec
 * @author presencia.com.br
 */
import type { AccessLevel, Panel } from '@/domain/access/panel.js';
import type { Role } from '@/domain/access/role.js';
import type { Screen } from '@/domain/access/screen.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import { PanelAccessGuard } from '@/presentation/auth/panel-access.guard.js';
import { RequireFinancial } from '@/presentation/auth/require-financial.decorator.js';
import { RequirePanel } from '@/presentation/auth/require-panel.decorator.js';
import { RequireRoles } from '@/presentation/auth/require-roles.decorator.js';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { aProfile } from '@test/support/profile-builder.js';
import { WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-14T12:00:00.000Z');

function profile(roles: Role[], hiddenScreens: Screen[] = []) {
    const base = aProfile({
        id: 'p',
        workspaceId: WS,
        authSub: 's',
        email: 'a@x.com',
        name: 'Ana',
        roles,
        now,
    });
    return Profile.rehydrate({ ...base.toProps(), hiddenScreens });
}

function contextFor(decorate: MethodDecorator | null, current?: Profile): ExecutionContext {
    class Target {
        handler(this: void) {
            return undefined;
        }
    }
    if (decorate) {
        const descriptor = Object.getOwnPropertyDescriptor(Target.prototype, 'handler')!;
        decorate(Target.prototype, 'handler', descriptor);
    }
    return {
        getHandler: () => Target.prototype.handler,
        getClass: () => Target,
        switchToHttp: () => ({ getRequest: () => ({ profile: current }) }),
    } as unknown as ExecutionContext;
}

const guard = new PanelAccessGuard(new Reflector());
const allows = (roles: Role[], panel: Panel, level: AccessLevel, hidden: Screen[] = []) =>
    guard.canActivate(contextFor(RequirePanel(panel, level), profile(roles, hidden)));

describe('PanelAccessGuard', () => {
    it.each<[Role, Panel, AccessLevel]>([
        ['sales', 'sales', 'full'],
        ['strategy', 'sales', 'read'],
        ['strategy', 'operations', 'full'],
        ['performance', 'operations', 'read'],
        ['performance', 'traffic', 'full'],
        ['strategy', 'traffic', 'read'],
        ['owner', 'traffic', 'full'],
    ])('RNF-001: %s é permitido em %s (%s)', (role, panel, level) => {
        expect(allows([role], panel, level)).toBe(true);
    });

    it.each<[Role, Panel, AccessLevel]>([
        ['performance', 'sales', 'read'],
        ['strategy', 'sales', 'full'],
        ['sales', 'operations', 'read'],
        ['performance', 'operations', 'full'],
        ['sales', 'traffic', 'read'],
        ['strategy', 'traffic', 'full'],
    ])('RNF-001: %s é negado em %s (%s)', (role, panel, level) => {
        expect(() => allows([role], panel, level)).toThrow(
            'Você não tem acesso a esta funcionalidade.',
        );
    });

    it('RN-002: strategy lê o Comercial mas não escreve', () => {
        expect(allows(['strategy'], 'sales', 'read')).toBe(true);
        expect(() => allows(['strategy'], 'sales', 'full')).toThrow(
            expect.objectContaining({ code: 'PANEL_FORBIDDEN' }),
        );
    });

    it('RN-004: painel oculto é negado até para o proprietário', () => {
        expect(() => allows(['owner'], 'sales', 'read', ['sales'])).toThrow(
            expect.objectContaining({ code: 'PANEL_FORBIDDEN' }),
        );
    });

    it('RequirePanel sem nível exige leitura', () => {
        expect(guard.canActivate(contextFor(RequirePanel('sales'), profile(['strategy'])))).toBe(
            true,
        );
    });

    it('RN-003: performance é barrado no financeiro e sales passa', () => {
        expect(() =>
            guard.canActivate(contextFor(RequireFinancial(), profile(['performance']))),
        ).toThrow(expect.objectContaining({ code: 'FINANCIAL_FORBIDDEN' }));
        expect(guard.canActivate(contextFor(RequireFinancial(), profile(['sales'])))).toBe(true);
    });

    it('rota sem exigência de painel passa para qualquer perfil autenticado', () => {
        expect(guard.canActivate(contextFor(null, profile([])))).toBe(true);
    });

    it('rota com exigência e sem perfil na requisição é negada', () => {
        expect(() => guard.canActivate(contextFor(RequirePanel('sales'), undefined))).toThrow(
            expect.objectContaining({ code: 'PANEL_FORBIDDEN' }),
        );
    });

    it('RF-023: acessos liberados para proprietário e strategy', () => {
        const decorate = RequireRoles('owner', 'strategy');
        expect(guard.canActivate(contextFor(decorate, profile(['strategy'])))).toBe(true);
        expect(guard.canActivate(contextFor(decorate, profile(['owner'])))).toBe(true);
    });

    it('sales recebe 403 FORBIDDEN', () => {
        expect(() =>
            guard.canActivate(contextFor(RequireRoles('owner', 'strategy'), profile(['sales']))),
        ).toThrow(
            expect.objectContaining({
                code: 'FORBIDDEN',
                message: 'Você não tem acesso a esta funcionalidade.',
            }),
        );
    });

    it('rota com exigência de papel e sem perfil é negada', () => {
        expect(() => guard.canActivate(contextFor(RequireRoles('owner'), undefined))).toThrow(
            expect.objectContaining({ code: 'FORBIDDEN' }),
        );
    });

    it('painel e papel exigidos juntos: os dois precisam passar', () => {
        const both: MethodDecorator = (t, k, d) => {
            RequirePanel('sales', 'read')(t, k, d);
            RequireRoles('owner')(t, k, d);
        };
        expect(guard.canActivate(contextFor(both, profile(['owner'])))).toBe(true);
        expect(() => guard.canActivate(contextFor(both, profile(['strategy'])))).toThrow(
            expect.objectContaining({ code: 'FORBIDDEN' }),
        );
        expect(() => guard.canActivate(contextFor(both, profile(['owner'], ['sales'])))).toThrow(
            expect.objectContaining({ code: 'PANEL_FORBIDDEN' }),
        );
    });
});
