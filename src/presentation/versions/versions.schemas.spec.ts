/**
 * Testes dos schemas das rotas de versões.
 *
 * @module versions.schemas.spec
 * @author presencia.com.br
 */
import { versionParamSchema } from '@/presentation/versions/versions.schemas.js';

describe('versionParamSchema', () => {
    it('aceita só algarismos e devolve o número', () => {
        expect(versionParamSchema.parse('0')).toBe(0);
        expect(versionParamSchema.parse('12')).toBe(12);
    });

    it('recusa notação científica, sinal, fração, espaços e número além do inteiro seguro', () => {
        for (const raw of ['1e1', '-1', '+1', '1.5', ' 1', '0x1', '', '9007199254740992']) {
            expect(versionParamSchema.safeParse(raw).success).toBe(false);
        }
    });
});
