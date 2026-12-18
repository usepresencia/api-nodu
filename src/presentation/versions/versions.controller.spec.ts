/**
 * Testes das exigências de papel nas rotas de versões.
 *
 * @module versions.controller.spec
 * @author presencia.com.br
 */
import { REQUIRED_ROLES_KEY } from '@/presentation/auth/require-roles.decorator.js';
import { VersionsController } from '@/presentation/versions/versions.controller.js';
import { Reflector } from '@nestjs/core';

describe('VersionsController', () => {
    const reflector = new Reflector();
    const rolesOf = (method: 'list' | 'restore'): unknown =>
        reflector.get(
            REQUIRED_ROLES_KEY,
            Object.getOwnPropertyDescriptor(VersionsController.prototype, method)
                ?.value as () => unknown,
        );

    it('o histórico usa os escritores do assunto', () => {
        expect(rolesOf('list')).toBeUndefined();
    });

    it('a restauração não fixa papel na rota: vale quem grava o assunto', () => {
        expect(reflector.get(REQUIRED_ROLES_KEY, VersionsController)).toBeUndefined();
        expect(rolesOf('restore')).toBeUndefined();
    });
});
