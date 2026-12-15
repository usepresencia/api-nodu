/**
 * Testes do provisionamento do perfil no primeiro acesso.
 *
 * @module provision-profile.service.spec
 * @author presencia.com.br
 */
import { ProvisionProfileService } from '@/application/profiles/provision-profile.service.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';

const now = new Date('2026-12-14T12:00:00.000Z');
const clock = { now: () => now };

function setup(initialOwners = '', clk: { now: () => Date } = clock) {
    const repo = new InMemoryProfileRepository();
    const membership = { sync: vi.fn().mockResolvedValue(undefined) };
    const unitOfWork = new InMemoryUnitOfWork(repo);
    const service = new ProvisionProfileService(repo, unitOfWork, clk, membership, initialOwners);
    return { repo, service, membership, audit: unitOfWork.audit };
}

describe('ProvisionProfileService', () => {
    it('RF-007: cria o perfil no primeiro acesso com o nome do token', async () => {
        const { repo, service } = setup();
        const profile = await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'ana@x.com',
            emailVerified: true,
            name: 'Ana',
        });
        expect(profile.toProps()).toMatchObject({
            authSub: 's1',
            firebaseUid: 'fb-s1',
            email: 'ana@x.com',
            name: 'Ana',
        });
        expect(repo.rows.size).toBe(1);
    });

    it('RF-022: criar o perfil no primeiro acesso grava insert em profiles com a própria pessoa como autor', async () => {
        const { service, audit } = setup();
        const profile = await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'ana@x.com',
            emailVerified: true,
            name: 'Ana',
        });
        expect(audit.entries).toHaveLength(1);
        expect(audit.entries[0]).toMatchObject({
            actorId: profile.id,
            origin: 'user',
            entity: 'profiles',
            entityId: profile.id,
            action: 'insert',
            before: null,
            after: { name: 'Ana', email: 'ana@x.com', authSub: 's1' },
        });
    });

    it('RF-022: acesso que não muda nada não grava auditoria', async () => {
        const { service, audit } = setup();
        const identity = {
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'ana@x.com',
            emailVerified: true,
        };
        await service.execute(identity);
        await service.execute(identity);
        expect(audit.entries).toHaveLength(1);
    });

    it('RF-022: vínculo por e-mail grava update com a conta antiga e a nova', async () => {
        const { service, audit } = setup();
        const first = await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'a@x.com',
            emailVerified: true,
        });
        await service.execute({
            sub: 's2',
            firebaseUid: 'fb-s2',
            email: 'a@x.com',
            emailVerified: true,
        });
        expect(audit.entries).toHaveLength(2);
        expect(audit.entries[1]).toMatchObject({
            actorId: first.id,
            action: 'update',
            before: { authSub: 's1' },
            after: { authSub: 's2' },
        });
    });

    it('RF-022: atribuir o uid do Firebase a um perfil que não o tinha grava update', async () => {
        const { repo, service, audit } = setup();
        await repo.save(
            Profile.create({
                id: 'p1',
                authSub: 's1',
                firebaseUid: null,
                email: 'a@x.com',
                name: 'Ana',
                roles: [],
                now,
            }),
        );
        await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'a@x.com',
            emailVerified: true,
        });
        expect(audit.entries).toHaveLength(1);
        expect(audit.entries[0]).toMatchObject({
            actorId: 'p1',
            action: 'update',
            before: { firebaseUid: null },
            after: { firebaseUid: 'fb-s1' },
        });
    });

    it('RF-007: devolve o perfil existente sem criar outro', async () => {
        const { repo, service } = setup();
        const first = await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'ana@x.com',
            emailVerified: true,
        });
        const again = await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'ana@x.com',
            emailVerified: true,
        });
        expect(again.id).toBe(first.id);
        expect(repo.rows.size).toBe(1);
    });

    it('RN-008: perfil novo nasce sem papéis', async () => {
        const { service } = setup();
        const profile = await service.execute({
            sub: 's',
            firebaseUid: 'fb-s',
            email: 'ana@x.com',
            emailVerified: true,
        });
        expect(profile.roles).toEqual([]);
    });

    it('primeiro proprietário: e-mail verificado da lista nasce proprietário', async () => {
        const { service } = setup('Lucas@Presencia.com.br');
        const profile = await service.execute({
            sub: 's',
            firebaseUid: 'fb-s',
            email: 'lucas@presencia.com.br',
            emailVerified: true,
        });
        expect(profile.roles).toEqual(['owner']);
    });

    it('primeiro proprietário: e-mail não verificado nunca vira proprietário', async () => {
        const { service } = setup('lucas@presencia.com.br');
        const profile = await service.execute({
            sub: 's',
            firebaseUid: 'fb-s',
            email: 'lucas@presencia.com.br',
            emailVerified: false,
        });
        expect(profile.roles).toEqual([]);
    });

    it('grava o e-mail em minúsculas', async () => {
        const { service } = setup();
        const profile = await service.execute({
            sub: 's',
            firebaseUid: 'fb-s',
            email: 'Ana@X.com',
            emailVerified: true,
        });
        expect(profile.email).toBe('ana@x.com');
    });

    it('conta nova com o mesmo e-mail verificado é vinculada ao perfil existente', async () => {
        const { repo, service } = setup();
        const first = await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'ana@x.com',
            emailVerified: true,
        });
        const linked = await service.execute({
            sub: 's2',
            firebaseUid: 'fb-s2',
            email: 'ANA@x.com',
            emailVerified: true,
        });
        expect(linked.id).toBe(first.id);
        expect(linked.authSub).toBe('s2');
        expect(repo.rows.size).toBe(1);
    });

    it('conta nova com e-mail já usado e não verificado responde EMAIL_NOT_VERIFIED', async () => {
        const { service } = setup();
        await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'ana@x.com',
            emailVerified: true,
        });
        await expect(
            service.execute({
                sub: 's2',
                firebaseUid: 'fb-s2',
                email: 'ana@x.com',
                emailVerified: false,
            }),
        ).rejects.toMatchObject({
            code: 'EMAIL_NOT_VERIFIED',
            message:
                'Confirme seu e-mail para entrar: use “Esqueci minha senha” no login para confirmar o e-mail e definir a senha.',
        });
    });

    it('atualiza o e-mail verificado que mudou no login central', async () => {
        const { service } = setup();
        await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'ana@x.com',
            emailVerified: true,
        });
        const updated = await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'ana@novo.com',
            emailVerified: true,
        });
        expect(updated.email).toBe('ana@novo.com');
    });

    it('não troca para e-mail não verificado nem para e-mail de outra pessoa', async () => {
        const { service } = setup();
        await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'ana@x.com',
            emailVerified: true,
        });
        await service.execute({
            sub: 's2',
            firebaseUid: 'fb-s2',
            email: 'bia@x.com',
            emailVerified: true,
        });
        const unverified = await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'ana@y.com',
            emailVerified: false,
        });
        expect(unverified.email).toBe('ana@x.com');
        const taken = await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'bia@x.com',
            emailVerified: true,
        });
        expect(taken.email).toBe('ana@x.com');
    });

    it('grava a pessoa nova com papel como membro do produto NODU', async () => {
        const { service, membership } = setup('lucas@presencia.com.br');
        await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'lucas@presencia.com.br',
            emailVerified: true,
        });
        expect(membership.sync).toHaveBeenCalledWith('fb-s1', 'owner');
    });

    it('pessoa nova sem papel sai da lista de membros', async () => {
        const { service, membership } = setup();
        await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'a@x.com',
            emailVerified: true,
        });
        expect(membership.sync).toHaveBeenCalledWith('fb-s1', null);
    });

    it('perfil já conhecido não regrava o membro a cada acesso', async () => {
        const { service, membership } = setup();
        await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'a@x.com',
            emailVerified: true,
        });
        membership.sync.mockClear();
        await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'a@x.com',
            emailVerified: true,
        });
        expect(membership.sync).not.toHaveBeenCalled();
    });

    it('vínculo por e-mail grava o membro com o uid da conta nova', async () => {
        const { service, membership } = setup();
        await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'a@x.com',
            emailVerified: true,
        });
        const linked = await service.execute({
            sub: 's2',
            firebaseUid: 'fb-s2',
            email: 'a@x.com',
            emailVerified: true,
        });
        expect(linked.firebaseUid).toBe('fb-s2');
        expect(membership.sync).toHaveBeenLastCalledWith('fb-s2', null);
    });

    it('vínculo por e-mail tira o uid antigo da lista de membros', async () => {
        const { repo, service, membership } = setup();
        await repo.save(
            Profile.create({
                id: 'p1',
                authSub: 's1',
                firebaseUid: 'fb-s1',
                email: 'a@x.com',
                name: 'Ana',
                roles: ['strategy'],
                now,
            }),
        );
        await service.execute({
            sub: 's2',
            firebaseUid: 'fb-s2',
            email: 'a@x.com',
            emailVerified: true,
        });
        expect(membership.sync).toHaveBeenCalledWith('fb-s1', null);
        expect(membership.sync).toHaveBeenLastCalledWith('fb-s2', 'strategy');
    });

    it('perfil carregado sem uid do Firebase recebe o uid e é gravado como membro', async () => {
        const { repo, service, membership } = setup();
        await repo.save(
            Profile.create({
                id: 'p1',
                authSub: 's1',
                firebaseUid: null,
                email: 'a@x.com',
                name: 'Ana',
                roles: ['strategy'],
                now,
            }),
        );
        const profile = await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'a@x.com',
            emailVerified: true,
        });
        expect(profile.firebaseUid).toBe('fb-s1');
        expect(membership.sync).toHaveBeenCalledWith('fb-s1', 'strategy');
    });

    it('perfil gravado por outro acesso entre a leitura e a gravação não responde CONFLICT', async () => {
        const { repo, service } = setup();
        await repo.save(
            Profile.create({
                id: 'p1',
                authSub: 's1',
                firebaseUid: null,
                email: 'a@x.com',
                name: 'Ana',
                roles: [],
                now,
            }),
        );
        const save = repo.save.bind(repo);
        vi.spyOn(repo, 'save').mockImplementationOnce(async profile => {
            const concurrent = await repo.findByAuthSub('s1');
            concurrent!.attachFirebaseUid('fb-s1', new Date(now.getTime() + 1000));
            await save(concurrent!);
            return save(profile);
        });
        const profile = await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'a@x.com',
            emailVerified: true,
        });
        expect(profile.firebaseUid).toBe('fb-s1');
    });

    it('recusa identidade sem e-mail', async () => {
        const { service } = setup();
        await expect(
            service.execute({ sub: 's', firebaseUid: 'fb-s', emailVerified: true }),
        ).rejects.toMatchObject({
            code: 'ACCESS_NOT_GRANTED',
            message: 'Sua conta não informou um e-mail. Fale com o responsável pelo acesso.',
        });
    });

    it('troca de e-mail e uid do Firebase no mesmo acesso gravam os dois, cada um com o antes certo', async () => {
        let tick = 0;
        const { repo, service, audit } = setup('', {
            now: () => new Date(now.getTime() + tick++ * 1000),
        });
        await repo.save(
            Profile.create({
                id: 'p1',
                authSub: 's1',
                firebaseUid: null,
                email: 'a@x.com',
                name: 'Ana',
                roles: [],
                now,
            }),
        );

        const profile = await service.execute({
            sub: 's1',
            firebaseUid: 'fb-s1',
            email: 'b@x.com',
            emailVerified: true,
        });
        expect(profile.email).toBe('b@x.com');
        expect(profile.firebaseUid).toBe('fb-s1');
        const stored = (await repo.findByAuthSub('s1'))!;
        expect(stored.email).toBe('b@x.com');
        expect(stored.firebaseUid).toBe('fb-s1');
        expect(audit.entries).toHaveLength(2);
        expect(audit.entries[0]).toMatchObject({
            before: { email: 'a@x.com' },
            after: { email: 'b@x.com' },
        });
        expect(audit.entries[1]).toMatchObject({
            before: { email: 'b@x.com', firebaseUid: null },
            after: { email: 'b@x.com', firebaseUid: 'fb-s1' },
        });
    });
});
