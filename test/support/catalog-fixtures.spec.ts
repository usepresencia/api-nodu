/**
 * Testes do catálogo de domínio.
 *
 * @module catalog-fixtures.spec
 * @author presencia.com.br
 */
import { PRODUCT_CATALOG } from '@test/support/catalog-fixtures.js';
import { describe, expect, it } from 'vitest';

describe('PRODUCT_CATALOG', () => {
    it('traz os 9 produtos do legado (0012) na ordem', () => {
        expect(PRODUCT_CATALOG).toEqual([
            { code: 'visao', name: 'Visão', method: 'pulso', kind: 'monthly', sortOrder: 10 },
            { code: 'tracao', name: 'Tração', method: 'pulso', kind: 'monthly', sortOrder: 20 },
            { code: 'escala', name: 'Escala', method: 'pulso', kind: 'monthly', sortOrder: 30 },
            {
                code: 'landing',
                name: 'Landing Page',
                method: 'avulso',
                kind: 'one_time',
                sortOrder: 40,
            },
            { code: 'site', name: 'Site', method: 'avulso', kind: 'one_time', sortOrder: 50 },
            {
                code: 'prova_diagnostico',
                name: 'Diagnóstico',
                method: 'prova',
                kind: 'one_time',
                sortOrder: 60,
            },
            {
                code: 'prova_sprint',
                name: 'Sprint de Oferta e VSL',
                method: 'prova',
                kind: 'one_time',
                sortOrder: 70,
            },
            {
                code: 'prova_gestao',
                name: 'Gestão e Escala',
                method: 'prova',
                kind: 'monthly',
                sortOrder: 80,
            },
            {
                code: 'prova_criacao',
                name: 'Criação do produto',
                method: 'prova',
                kind: 'one_time',
                sortOrder: 90,
            },
        ]);
    });
});
