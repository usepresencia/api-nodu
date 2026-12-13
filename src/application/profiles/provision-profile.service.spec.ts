/**
 * Testes do provisionamento do perfil no primeiro acesso.
 *
 * @module provision-profile.service.spec
 * @author presencia.com.br
 */
import { ProvisionProfileService } from '@/application/profiles/provision-profile.service.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';

const now = new Date('2026-12-14T12:00:00.000Z');
const clock = { now: () => now };

function setup(initialAdmins = '') {
    const repo = new InMemoryProfileRepository();
    const service = new ProvisionProfileService(repo, clock, initialAdmins);
    return { repo, service };
}

describe('ProvisionProfileService', () => {
    it('RF-007: cria o perfil no primeiro acesso com o nome do token', async () => {
        const { repo, service } = setup();
        const profile = await service.execute({
            sub: 's1',
            email: 'ana@x.com',
            emailVerified: true,
            name: 'Ana',
        });
        expect(profile.toProps()).toMatchObject({ authSub: 's1', email: 'ana@x.com', name: 'Ana' });
        expect(repo.rows.size).toBe(1);
    });

    it('RF-007: devolve o perfil existente sem criar outro', async () => {
        const { repo, service } = setup();
        const first = await service.execute({ sub: 's1', email: 'ana@x.com', emailVerified: true });
        const again = await service.execute({ sub: 's1', email: 'ana@x.com', emailVerified: true });
        expect(again.id).toBe(first.id);
        expect(repo.rows.size).toBe(1);
    });

    it('RN-008: perfil novo nasce sem papéis', async () => {
        const { service } = setup();
        const profile = await service.execute({
            sub: 's',
            email: 'ana@x.com',
            emailVerified: true,
        });
        expect(profile.roles).toEqual([]);
    });

    it('primeiro admin: e-mail verificado da lista nasce admin', async () => {
        const { service } = setup('Lucas@Presencia.com.br');
        const profile = await service.execute({
            sub: 's',
            email: 'lucas@presencia.com.br',
            emailVerified: true,
        });
        expect(profile.roles).toEqual(['admin']);
    });

    it('primeiro admin: e-mail não verificado nunca vira admin', async () => {
        const { service } = setup('lucas@presencia.com.br');
        const profile = await service.execute({
            sub: 's',
            email: 'lucas@presencia.com.br',
            emailVerified: false,
        });
        expect(profile.roles).toEqual([]);
    });

    it('recusa identidade sem e-mail', async () => {
        const { service } = setup();
        await expect(service.execute({ sub: 's', emailVerified: true })).rejects.toMatchObject({
            code: 'UNAUTHORIZED',
            message: 'Sua conta não informou um e-mail.',
        });
    });
});
