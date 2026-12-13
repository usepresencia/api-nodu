/**
 * Testes da política de acesso por papel, painel e tela.
 *
 * @module access.policy.spec
 * @author presencia.com.br
 */
import {
    canSeeFinancial,
    meetsLevel,
    normalizeAllowedClients,
    panelLevel,
} from '@/domain/access/access.policy.js';
import type { AccessLevel, Panel } from '@/domain/access/panel.js';
import type { Role } from '@/domain/access/role.js';

describe('panelLevel', () => {
    it.each<[Role, Panel, AccessLevel | null]>([
        ['admin', 'sales', 'full'],
        ['admin', 'operations', 'full'],
        ['admin', 'traffic', 'full'],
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
        expect(panelLevel(['admin'], 'sales', ['sales'])).toBeNull();
        expect(panelLevel(['performance'], 'sales', ['operations'])).toBeNull();
        expect(panelLevel(['admin'], 'traffic', ['sales'])).toBe('full');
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
    it('RN-003: admin, strategy e sales veem o financeiro', () => {
        expect(canSeeFinancial(['admin'], [])).toBe(true);
        expect(canSeeFinancial(['strategy'], [])).toBe(true);
        expect(canSeeFinancial(['sales'], [])).toBe(true);
    });

    it('RN-003: performance nunca vê financeiro', () => {
        expect(canSeeFinancial(['performance'], [])).toBe(false);
        expect(canSeeFinancial([], [])).toBe(false);
    });

    it('RN-004: financeiro oculto esconde até do admin', () => {
        expect(canSeeFinancial(['admin'], ['financial'])).toBe(false);
    });
});

describe('normalizeAllowedClients', () => {
    it('RN-005: sem restrição vê todos', () => {
        expect(normalizeAllowedClients(['strategy'], null)).toBeNull();
    });

    it('RN-005: lista vazia vale todos', () => {
        expect(normalizeAllowedClients(['strategy'], [])).toBeNull();
    });

    it('RN-005: admin ignora a restrição', () => {
        expect(normalizeAllowedClients(['admin', 'strategy'], ['a'])).toBeNull();
    });

    it('RN-005: mantém a lista sem repetidos', () => {
        expect(normalizeAllowedClients(['strategy'], ['a', 'a', 'b'])).toEqual(['a', 'b']);
    });
});
