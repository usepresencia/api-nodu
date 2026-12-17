/**
 * Testes da resposta das rotas de versões.
 *
 * @module versions.mapper.spec
 * @author presencia.com.br
 */
import { toVersionResponse } from '@/presentation/versions/versions.mapper.js';

describe('toVersionResponse', () => {
    it('escreve a data em ISO e mantém valor, origem e autor', () => {
        expect(
            toVersionResponse({
                version: 2,
                value: { agency: 'Aurora' },
                restoredFrom: 1,
                createdAt: new Date('2026-12-17T13:00:00Z'),
                authorName: 'Ana',
            }),
        ).toEqual({
            version: 2,
            value: { agency: 'Aurora' },
            restoredFrom: 1,
            createdAt: '2026-12-17T13:00:00.000Z',
            authorName: 'Ana',
        });
    });

    it('a versão 0 sai sem data nem autor', () => {
        expect(
            toVersionResponse({
                version: 0,
                value: null,
                restoredFrom: null,
                createdAt: null,
                authorName: null,
            }),
        ).toEqual({
            version: 0,
            value: null,
            restoredFrom: null,
            createdAt: null,
            authorName: null,
        });
    });
});
