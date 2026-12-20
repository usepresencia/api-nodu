/**
 * Testes da descrição do aparelho e do IP truncado.
 *
 * @module access-environment.spec
 * @author presencia.com.br
 */
import { describeDevice, truncateIp } from '@/domain/access-log/access-environment.js';

describe('describeDevice', () => {
    it('RN-037: celular iPhone no Safari', () => {
        expect(
            describeDevice(
                'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit Version/17.0 Mobile Safari/604.1',
            ),
        ).toBe('Celular · Safari · iPhone/iPad');
    });

    it('RN-037: computador Windows no Chrome', () => {
        expect(
            describeDevice(
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit Chrome/120.0 Safari/537.36',
            ),
        ).toBe('Computador · Chrome · Windows');
    });

    it('RN-037: tablet, Edge e Android', () => {
        expect(describeDevice('Mozilla/5.0 (iPad) Edg/120')).toBe('Tablet · Edge · iPhone/iPad');
        expect(describeDevice('Mozilla/5.0 (Linux; Android 14) Mobile Firefox/120.0')).toBe(
            'Celular · Firefox · Android',
        );
    });

    it('RN-037: texto vazio vira Computador · Navegador', () => {
        expect(describeDevice('')).toBe('Computador · Navegador');
    });
});

describe('truncateIp', () => {
    it('RN-037: trunca o IP', () => {
        expect(truncateIp('177.10.20.30')).toBe('177.10.20.x');
        expect(truncateIp('2804:14c:5b80:1234::1')).toBe('2804:14c:5b80::x');
        expect(truncateIp('')).toBeNull();
    });

    it('RN-037: IPv6 comprimido ganha os zeros que faltam no prefixo', () => {
        expect(truncateIp('2804:14c::1')).toBe('2804:14c:0::x');
        expect(truncateIp('2804::1')).toBe('2804:0:0::x');
    });

    it('RN-037: IPv4 mapeado em IPv6 é truncado como IPv4', () => {
        expect(truncateIp('::ffff:177.10.20.30')).toBe('177.10.20.x');
    });

    it('RN-037: IP malformado ou curto vira nulo', () => {
        expect(truncateIp('abc')).toBeNull();
        expect(truncateIp('1.2.3')).toBeNull();
        expect(truncateIp('::1')).toBeNull();
        expect(truncateIp('1:2:3:4:5:6:7:8:9')).toBeNull();
        expect(truncateIp('zz:1:2:3')).toBeNull();
    });
});
