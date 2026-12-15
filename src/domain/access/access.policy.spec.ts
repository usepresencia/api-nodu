/**
 * Testes da política de acesso por papel, painel e tela.
 *
 * @module access.policy.spec
 * @author presencia.com.br
 */
import { canSeeFinancial, meetsLevel, panelLevel } from '@/domain/access/access.policy.js';
import type { AccessLevel, Panel } from '@/domain/access/panel.js';
import type { Role } from '@/domain/access/role.js';

describe('panelLevel', () => {
    it.each<[Role, Panel, AccessLevel | null]>([
        ['owner', 'sales', 'full'],
        ['owner', 'operations', 'full'],
        ['owner', 'traffic', 'full'],
        ['sales', 'sales', 'full'],
        ['sales', 'operations', null],
        ['sales', 'traffic', null],
        ['strategy', 'sales', 'read'],
        ['strategy', 'operations', 'full'],
        ['strategy', 'traffic', 'read'],
        ['performance', 'sales', null],
        ['performance', 'operations', 'read'],
        ['performance', 'traffic', 'full'],
    ])('RN-002: %s no painel %s tem nível %s', (role, panel, level) => {
        expect(panelLevel([role], panel, [])).toBe(level);
    });

    it('RN-001: vale o melhor nível entre os papéis', () => {
        expect(panelLevel(['performance', 'strategy'], 'traffic', [])).toBe('full');
        expect(panelLevel(['strategy', 'performance'], 'operations', [])).toBe('full');
    });

    it('RN-004: tela oculta só esconde, nunca libera', () => {
        expect(panelLevel(['owner'], 'sales', ['sales'])).toBeNull();
        expect(panelLevel(['performance'], 'sales', ['operations'])).toBeNull();
        expect(panelLevel(['owner'], 'traffic', ['sales'])).toBe('full');
    });

    it('RN-008: sem papéis não há acesso a nenhum painel', () => {
        expect(panelLevel([], 'sales', [])).toBeNull();
        expect(panelLevel([], 'operations', [])).toBeNull();
        expect(panelLevel([], 'traffic', [])).toBeNull();
    });
});

describe('meetsLevel', () => {
    it('completo atende leitura e leitura não atende completo', () => {
        expect(meetsLevel('full', 'read')).toBe(true);
        expect(meetsLevel('full', 'full')).toBe(true);
        expect(meetsLevel('read', 'read')).toBe(true);
        expect(meetsLevel('read', 'full')).toBe(false);
        expect(meetsLevel(null, 'read')).toBe(false);
    });
});

describe('canSeeFinancial', () => {
    it('RN-003: proprietário, strategy e sales veem o financeiro', () => {
        expect(canSeeFinancial(['owner'], [])).toBe(true);
        expect(canSeeFinancial(['strategy'], [])).toBe(true);
        expect(canSeeFinancial(['sales'], [])).toBe(true);
    });

    it('RN-003: performance nunca vê financeiro', () => {
        expect(canSeeFinancial(['performance'], [])).toBe(false);
        expect(canSeeFinancial([], [])).toBe(false);
    });

    it('RN-004: financeiro oculto esconde até do proprietário', () => {
        expect(canSeeFinancial(['owner'], ['financial'])).toBe(false);
    });
});
