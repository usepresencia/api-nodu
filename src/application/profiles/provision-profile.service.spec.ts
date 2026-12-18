/**
 * Testes do provisionamento do perfil no acesso, a partir do vínculo que o login central põe no token.
 *
 * @module provision-profile.service.spec
 * @author presencia.com.br
 */
import { ProvisionProfileService } from '@/application/profiles/provision-profile.service.js';
import type { VerifiedPerson } from '@/domain/auth/access-token.gateway.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import { InMemoryDeadlineRuleRepository } from '@test/support/in-memory-deadline-rule.repository.js';
import { InMemoryProductRepository } from '@test/support/in-memory-product.repository.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';
import { aProfile } from '@test/support/profile-builder.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';
type AuthenticatedIdentity = Omit<VerifiedPerson, 'tenant'>;

const now = new Date('2026-12-14T12:00:00.000Z');
const clock = { now: () => now };

function setup(clk: { now: () => Date } = clock) {
    const repo = new InMemoryProfileRepository();
    const products = new InMemoryProductRepository();
    const deadlineRules = new InMemoryDeadlineRuleRepository();
    const unitOfWork = new InMemoryUnitOfWork(repo, undefined, undefined, {
        products,
        deadlineRules,
    });
    const provisioner = new ProvisionProfileService(repo, unitOfWork, clk);
    const service = {
        execute: (identity: AuthenticatedIdentity) => provisioner.execute(identity, WS),
    };
    return {
        repo,
        service,
        products,
        deadlineRules,
        audit: unitOfWork.audit,
        events: unitOfWork.accessEvents,
    };
}

/** Pessoa com vínculo Comercial na empresa, como o token do login central traz. */
const person = (overrides: Partial<AuthenticatedIdentity> = {}): AuthenticatedIdentity => ({
    sub: 's1',
    email: 'ana@x.com',
    emailVerified: true,
    name: 'Ana',
    memberships: [{ companyId: WS, role: 'sales', name: 'Empresa' }],
    issuedAt: new Date('2026-12-14T11:59:00.000Z'),
    ...overrides,
});

const stored = (overrides: Partial<Parameters<typeof Profile.create>[0]> = {}) =>
    aProfile({
        id: 'p1',
        workspaceId: WS,
        authSub: 's1',
        email: 'a@x.com',
        name: 'Ana',
        roles: [],
        now,
        ...overrides,
    });

describe('ProvisionProfileService', () => {
    it('normaliza espaços e caixa no e-mail do primeiro login', async () => {
        const { service } = setup();
        expect((await service.execute(person({ email: '  ANA@X.COM  ' }))).email).toBe('ana@x.com');
    });
    it.each([{ active: false }, { archivedAt: now }])(
        'recusa perfil bloqueado em todos os retornos (%j)',
        async overrides => {
            const { repo, service } = setup();
            await repo.save(
                WS,
                aProfile({ ...stored({ email: 'ana@x.com' }).toProps(), ...overrides }),
            );
            await expect(service.execute(person())).rejects.toMatchObject({
                code: 'ACCESS_NOT_GRANTED',
            });
        },
    );
    it('recusa vencedor bloqueado na corrida de criação', async () => {
        const { repo, service } = setup();
        vi.spyOn(repo, 'createIfAbsent').mockResolvedValue(aProfile({ active: false }));
        await expect(service.execute(person())).rejects.toMatchObject({
            code: 'ACCESS_NOT_GRANTED',
        });
    });

    it('primeiro login com vínculo nas claims cria o perfil com o papel das claims', async () => {
        const { repo, service } = setup();
        const profile = await service.execute(
            person({ memberships: [{ companyId: WS, role: 'strategy', name: 'Empresa' }] }),
        );
        expect(profile.toProps()).toMatchObject({
            authSub: 's1',
            email: 'ana@x.com',
            name: 'Ana',
            roles: ['strategy'],
            active: true,
        });
        expect(repo.rows.size).toBe(1);
    });

    it('perfil novo mantém produtos e regras vazios', async () => {
        const { service, products, deadlineRules } = setup();
        await service.execute(person());
        expect(await products.list(WS)).toHaveLength(0);
        expect(await deadlineRules.list(WS, { archived: false })).toEqual([]);
    });

    it('login de perfil existente mantém regras vazias', async () => {
        const { repo, service, deadlineRules } = setup();
        await repo.createIfAbsent(WS, stored());
        await service.execute(person());
        expect(await deadlineRules.list(WS, { archived: false })).toEqual([]);
    });

    it.each([
        ['sem vínculos', []],
        ['vínculo de outro workspace', [{ companyId: OTHER_WS, role: 'owner', name: 'Outra' }]],
        ['papel que não é da NODU', [{ companyId: WS, role: 'client_owner', name: 'Empresa' }]],
    ])(
        'login sem vínculo da NODU nas claims responde ACCESS_NOT_GRANTED (%s)',
        async (_n, memberships) => {
            const { repo, service } = setup();
            await expect(service.execute(person({ memberships }))).rejects.toMatchObject({
                code: 'ACCESS_NOT_GRANTED',
                message: 'Você não tem acesso à NODU. Fale com o responsável pelo acesso.',
            });
            expect(repo.rows.size).toBe(0);
        },
    );

    it('o papel vem do vínculo da empresa informada, entre vários', async () => {
        const { repo, service } = setup();
        await service.execute(
            person({
                memberships: [
                    { companyId: OTHER_WS, role: 'owner', name: 'Outra' },
                    { companyId: WS, role: 'strategy', name: 'Empresa' },
                ],
            }),
        );
        expect((await repo.findByAuthSub(WS, 's1'))?.roles).toEqual(['strategy']);
    });

    it('token emitido antes de um evento de acesso da pessoa não cria o perfil', async () => {
        const { repo, service, events } = setup();
        await events.record(WS, {
            id: 'e-revogado',
            identityId: 's1',
            occurredAt: new Date('2026-12-14T11:59:05.000Z'),
        });
        await expect(service.execute(person())).rejects.toMatchObject({
            code: 'ACCESS_NOT_GRANTED',
            message: 'Seu acesso mudou depois deste login. Saia e entre de novo.',
        });
        expect(await repo.findByAuthSub(WS, 's1')).toBeNull();
    });

    it('evento no mesmo segundo do token não barra (o iat é truncado no segundo)', async () => {
        const { repo, service, events } = setup();
        await events.record(WS, {
            id: 'e-aceite',
            identityId: 's1',
            occurredAt: new Date('2026-12-14T11:59:00.900Z'),
        });
        await service.execute(person());
        expect(await repo.findByAuthSub(WS, 's1')).not.toBeNull();
    });

    it('token sem iat não é comparado com os eventos', async () => {
        const { repo, service, events } = setup();
        await events.record(WS, { id: 'e1', identityId: 's1', occurredAt: now });
        await service.execute(person({ issuedAt: null }));
        expect(await repo.findByAuthSub(WS, 's1')).not.toBeNull();
    });

    it('perfil existente sem vínculo nas claims também é recusado', async () => {
        const { repo, service } = setup();
        await repo.save(WS, stored({ email: 'ana@x.com', roles: ['owner'] }));
        await expect(service.execute(person({ memberships: [] }))).rejects.toMatchObject({
            code: 'ACCESS_NOT_GRANTED',
        });
    });

    it('perfil existente não tem os cargos trocados pelas claims', async () => {
        const { repo, service } = setup();
        await repo.save(WS, stored({ email: 'ana@x.com', roles: ['strategy', 'sales'] }));
        const profile = await service.execute(person());
        expect(profile.roles).toEqual(['strategy', 'sales']);
    });

    it('perfil sem login com o mesmo e-mail é ligado à conta em vez de criar outro', async () => {
        const { repo, service } = setup();
        await repo.insert(
            WS,
            aProfile({
                authSub: null,
                id: 'pre-1',
                workspaceId: WS,
                email: 'ana@x.com',
                name: 'Pré',
                roles: ['performance'],
                now,
            }),
        );
        const profile = await service.execute(person());
        expect(repo.rows.size).toBe(1);
        expect(profile.toProps()).toMatchObject({
            id: 'pre-1',
            authSub: 's1',
            roles: ['performance'],
        });
    });

    it('perfil criado por um acesso paralelo da mesma conta entre as duas buscas é devolvido, sem 403', async () => {
        const { repo, service } = setup();
        await repo.insert(WS, stored({ email: 'ana@x.com', roles: ['sales'] }));
        // A busca pela conta roda antes do outro acesso gravar; a busca pelo e-mail, depois.
        vi.spyOn(repo, 'findByAuthSub').mockResolvedValueOnce(null);
        const profile = await service.execute(person());
        expect(profile.id).toBe('p1');
        expect(repo.rows.size).toBe(1);
    });

    it('ADR 0007: e-mail não verificado não toma o perfil sem login com o mesmo e-mail', async () => {
        const { repo, service } = setup();
        await repo.insert(
            WS,
            aProfile({
                authSub: null,
                id: 'pre-1',
                workspaceId: WS,
                email: 'ana@x.com',
                name: 'Pré',
                roles: ['owner'],
                now,
            }),
        );
        await expect(service.execute(person({ emailVerified: false }))).rejects.toMatchObject({
            code: 'CONFLICT',
            message: 'Já existe um perfil com este e-mail. Fale com o responsável pelo acesso.',
        });
        expect(repo.rows.size).toBe(1);
        expect((await repo.findById(WS, 'pre-1'))?.authSub).toBeNull();
    });

    it('RF-022: criar o perfil no primeiro acesso grava insert em profiles com a própria pessoa como autor', async () => {
        const { service, audit } = setup();
        const profile = await service.execute(person());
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
        await service.execute(person());
        await service.execute(person());
        expect(audit.entries).toHaveLength(1);
    });

    it('perfil antigo sem Firebase não gera escrita nem auditoria ao entrar', async () => {
        const { repo, service, audit } = setup();
        await repo.save(WS, stored({ email: 'ana@x.com' }));
        const save = vi.spyOn(repo, 'save');
        await service.execute(person());
        expect(save).not.toHaveBeenCalled();
        expect(audit.entries).toHaveLength(0);
    });

    it('RF-007: devolve o perfil existente sem criar outro', async () => {
        const { repo, service } = setup();
        const first = await service.execute(person());
        const again = await service.execute(person());
        expect(again.id).toBe(first.id);
        expect(repo.rows.size).toBe(1);
    });

    it('grava o e-mail em minúsculas', async () => {
        const { service } = setup();
        const profile = await service.execute(person({ email: 'Ana@X.com' }));
        expect(profile.email).toBe('ana@x.com');
    });

    it('atualiza o e-mail verificado que mudou no login central', async () => {
        const { service } = setup();
        await service.execute(person());
        const updated = await service.execute(person({ email: 'ana@novo.com' }));
        expect(updated.email).toBe('ana@novo.com');
    });

    it('não troca para e-mail não verificado nem para e-mail de outra pessoa', async () => {
        const { service } = setup();
        await service.execute(person());
        await service.execute(person({ sub: 's2', email: 'bia@x.com' }));
        const unverified = await service.execute(
            person({ email: 'ana@y.com', emailVerified: false }),
        );
        expect(unverified.email).toBe('ana@x.com');
        const taken = await service.execute(person({ email: 'bia@x.com' }));
        expect(taken.email).toBe('ana@x.com');
    });

    it('perfil gravado por outro acesso entre a leitura e a gravação não responde CONFLICT', async () => {
        const { repo, service } = setup();
        await repo.save(WS, stored());
        const save = repo.save.bind(repo);
        vi.spyOn(repo, 'save').mockImplementationOnce(async (_ws, profile) => {
            const concurrent = await repo.findByAuthSub(WS, 's1');
            concurrent!.rename('Nome concorrente', new Date(now.getTime() + 1000));
            await save(WS, concurrent!);
            return save(WS, profile);
        });
        const profile = await service.execute(person({ email: 'novo@x.com' }));
        expect(profile.name).toBe('Nome concorrente');
    });

    it('recusa identidade sem e-mail', async () => {
        const { service } = setup();
        await expect(service.execute(person({ email: undefined }))).rejects.toMatchObject({
            code: 'ACCESS_NOT_GRANTED',
            message: 'Sua conta não informou um e-mail. Fale com o responsável pelo acesso.',
        });
    });

    it('troca de e-mail gera uma única auditoria com o estado anterior', async () => {
        let tick = 0;
        const { repo, service, audit } = setup({
            now: () => new Date(now.getTime() + tick++ * 1000),
        });
        await repo.save(WS, stored());

        const profile = await service.execute(person({ email: 'b@x.com' }));
        expect(profile.email).toBe('b@x.com');
        const saved = (await repo.findByAuthSub(WS, 's1'))!;
        expect(saved.email).toBe('b@x.com');
        expect(audit.entries).toHaveLength(1);
        expect(audit.entries[0]).toMatchObject({
            before: { email: 'a@x.com' },
            after: { email: 'b@x.com' },
        });
    });
});
