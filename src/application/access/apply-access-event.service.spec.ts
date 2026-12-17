/**
 * Testes da aplicação dos eventos de acesso do login central.
 *
 * @module apply-access-event.service.spec
 * @author presencia.com.br
 */
import { ApplyAccessEventService } from '@/application/access/apply-access-event.service.js';
import type { AccessEvent } from '@/domain/access/access-event.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import { InMemoryProductRepository } from '@test/support/in-memory-product.repository.js';
import { InMemoryProfileRepository } from '@test/support/in-memory-profile.repository.js';
import { InMemoryUnitOfWork } from '@test/support/in-memory-unit-of-work.js';
import { OTHER_WS, WS } from '@test/support/workspaces.js';

const now = new Date('2026-12-15T12:00:00.000Z');
let sequence = 0;

const event = (overrides: Partial<AccessEvent> = {}): AccessEvent => ({
    id: `00000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`,
    type: 'access.granted',
    occurredAt: new Date('2026-12-15T11:00:00.000Z'),
    productId: 'nodu',
    workspaceId: WS,
    identityId: 'identity-1',
    firebaseUid: 'fb-1',
    email: 'Nova@Nodu.test',
    name: 'Nova Pessoa',
    role: 'sales',
    status: 'active',
    ...overrides,
});

function setup() {
    const repo = new InMemoryProfileRepository();
    const products = new InMemoryProductRepository();
    const deadlineRules = { seedDefaults: vi.fn(() => Promise.resolve()) };
    const unitOfWork = new InMemoryUnitOfWork(repo, undefined, undefined, {
        products,
        deadlineRules,
    } as never);
    const service = new ApplyAccessEventService(repo, unitOfWork, { now: () => now });
    const profile = async () => repo.findByAuthSub(WS, 'identity-1');
    return { repo, service, products, deadlineRules, unitOfWork, audit: unitOfWork.audit, profile };
}

describe('ApplyAccessEventService', () => {
    it('perfil inserido semeia produtos e regras de prazo; perfil já existente não', async () => {
        const { service, products, deadlineRules } = setup();
        await service.apply(event());
        expect(await products.list(WS)).toHaveLength(9);
        expect(deadlineRules.seedDefaults).toHaveBeenCalledTimes(1);
        await service.apply(event({ role: 'owner' }));
        expect(deadlineRules.seedDefaults).toHaveBeenCalledTimes(1);
    });

    it('granted cria o perfil com o papel principal e audita insert', async () => {
        const { service, audit, profile } = setup();
        expect(await service.apply(event())).toBe('applied');
        expect((await profile())?.toProps()).toMatchObject({
            authSub: 'identity-1',
            firebaseUid: 'fb-1',
            email: 'nova@nodu.test',
            name: 'Nova Pessoa',
            roles: ['sales'],
            active: true,
        });
        expect(audit.entries).toEqual([
            expect.objectContaining({
                action: 'insert',
                origin: 'integration',
                actorId: null,
                entity: 'profiles',
            }),
        ]);
    });

    it('granted repetido é duplicate e não audita', async () => {
        const { service, audit } = setup();
        const granted = event();
        await service.apply(granted);
        expect(await service.apply(granted)).toBe('duplicate');
        expect(audit.entries).toHaveLength(1);
    });

    it('granted de perfil inativo reativa e alinha o papel principal', async () => {
        const { service, profile } = setup();
        await service.apply(event({ role: 'owner' }));
        await service.apply(event({ type: 'access.revoked', status: null, role: null }));
        expect((await profile())?.active).toBe(false);
        await service.apply(event({ status: 'active', role: 'sales' }));
        expect((await profile())?.toProps()).toMatchObject({ active: true, roles: ['sales'] });
    });

    it('o webhook não liga por e-mail: o perfil sem login espera o login com e-mail verificado', async () => {
        const { repo, service } = setup();
        await repo.insert(
            WS,
            Profile.preRegister({
                id: 'pre-1',
                workspaceId: WS,
                email: 'nova@nodu.test',
                name: 'Pré Cadastro',
                roles: ['strategy'],
                firebaseUid: 'fb-antigo',
                now,
            }),
        );
        const before = (await repo.findById(WS, 'pre-1'))?.toProps();
        for (const delivered of [
            event(),
            event({ type: 'access.revoked', status: null, role: null }),
        ]) {
            expect(await service.apply(delivered)).not.toBe('stale');
        }
        expect(repo.rows.size).toBe(1);
        expect((await repo.findById(WS, 'pre-1'))?.toProps()).toEqual(before);
    });

    it('papel novo acima do principal mantém os cargos extras abaixo dele', async () => {
        const { service, repo, profile } = setup();
        await service.apply(event({ role: 'sales' }));
        const current = (await profile())!;
        current.updateAccess(
            { roles: ['sales', 'performance'], active: true, hiddenScreens: [] },
            now,
        );
        await repo.save(WS, current);
        await service.apply(event({ type: 'access.changed', role: 'strategy' }));
        expect((await profile())?.roles).toEqual(['strategy', 'sales', 'performance']);
    });

    it('rebaixamento no auth tira os cargos acima do novo papel e mantém os de baixo', async () => {
        const { service, repo, profile } = setup();
        await service.apply(event({ role: 'strategy' }));
        const current = (await profile())!;
        current.updateAccess(
            { roles: ['strategy', 'sales', 'performance'], active: true, hiddenScreens: [] },
            now,
        );
        await repo.save(WS, current);
        await service.apply(event({ type: 'access.changed', role: 'sales' }));
        expect((await profile())?.roles).toEqual(['sales', 'performance']);
    });

    it('changed com role diferente do principal troca a lista por [role]', async () => {
        const { service, repo, profile } = setup();
        await service.apply(event({ role: 'strategy' }));
        const current = (await profile())!;
        current.updateAccess(
            { roles: ['strategy', 'sales'], active: true, hiddenScreens: [] },
            now,
        );
        await repo.save(WS, current);
        await service.apply(event({ type: 'access.changed', role: 'performance' }));
        expect((await profile())?.roles).toEqual(['performance']);
    });

    it('changed igual ao principal mantém cargos extras', async () => {
        const { service, repo, profile } = setup();
        await service.apply(event({ role: 'strategy' }));
        const current = (await profile())!;
        current.updateAccess(
            { roles: ['strategy', 'sales'], active: true, hiddenScreens: ['financial'] },
            now,
        );
        await repo.save(WS, current);
        expect(await service.apply(event({ type: 'access.changed', role: 'strategy' }))).toBe(
            'applied',
        );
        expect((await profile())?.toProps()).toMatchObject({
            roles: ['strategy', 'sales'],
            hiddenScreens: ['financial'],
        });
    });

    it('revoked desativa', async () => {
        const { service, profile, audit } = setup();
        await service.apply(event());
        await service.apply(event({ type: 'access.revoked', status: 'disabled' }));
        expect((await profile())?.active).toBe(false);
        expect(audit.entries.at(-1)).toMatchObject({ action: 'update', origin: 'integration' });
    });

    it('evento entregue com o vínculo já desativado desativa, qualquer que seja o tipo', async () => {
        const { service, profile } = setup();
        await service.apply(event());
        await service.apply(event({ type: 'access.changed', status: 'disabled' }));
        expect((await profile())?.active).toBe(false);
    });

    it('evento mais antigo que o último aplicado é stale', async () => {
        const { service, profile } = setup();
        await service.apply(event());
        await service.apply(
            event({
                type: 'access.revoked',
                status: 'disabled',
                occurredAt: new Date('2026-12-15T11:30:00.000Z'),
            }),
        );
        const older = event({
            type: 'access.changed',
            status: 'active',
            occurredAt: new Date('2026-12-15T11:10:00.000Z'),
        });
        expect(await service.apply(older)).toBe('stale');
        expect((await profile())?.active).toBe(false);
        expect(await service.apply(older)).toBe('duplicate');
    });

    it('evento de outro produto é ignored sem gravar', async () => {
        const { service, repo, audit } = setup();
        expect(await service.apply(event({ productId: 'kontal' }))).toBe('ignored');
        expect(repo.rows.size).toBe(0);
        expect(audit.entries).toHaveLength(0);
    });

    it('invited, papel fora da NODU ou vínculo ativo sem perfil e sem e-mail são ignored', async () => {
        const { service, repo } = setup();
        expect(await service.apply(event({ type: 'access.invited', identityId: null }))).toBe(
            'ignored',
        );
        expect(await service.apply(event({ role: 'client_owner' }))).toBe('ignored');
        expect(await service.apply(event({ email: null, name: null }))).toBe('ignored');
        expect(repo.rows.size).toBe(0);
    });

    it('tipo de evento que a NODU não conhece é ignored, mesmo com vínculo ativo', async () => {
        const { service, repo, audit } = setup();
        expect(await service.apply(event({ type: 'access.client_added' }))).toBe('ignored');
        expect(repo.rows.size).toBe(0);
        expect(audit.entries).toHaveLength(0);
    });

    it('vínculo desativado sem perfil na NODU não cria nada', async () => {
        const { service, repo } = setup();
        expect(await service.apply(event({ type: 'access.revoked', status: 'disabled' }))).toBe(
            'applied',
        );
        expect(repo.rows.size).toBe(0);
    });

    it('evento que não muda o perfil não grava auditoria', async () => {
        const { service, audit } = setup();
        await service.apply(event());
        expect(await service.apply(event({ type: 'access.changed' }))).toBe('applied');
        expect(audit.entries).toHaveLength(1);
    });

    it('evento de outra empresa NODU cria o perfil nela', async () => {
        const { service, repo } = setup();
        expect(await service.apply(event({ workspaceId: OTHER_WS }))).toBe('applied');
        expect(await repo.findByAuthSub(OTHER_WS, 'identity-1')).not.toBeNull();
        expect(await repo.findByAuthSub(WS, 'identity-1')).toBeNull();
    });

    it('workspaceId em maiúsculas cai na mesma empresa', async () => {
        const { service, repo } = setup();
        await service.apply(event({ workspaceId: OTHER_WS.toUpperCase() }));
        expect(await repo.findByAuthSub(OTHER_WS, 'identity-1')).not.toBeNull();
    });

    it('evento da empresa B não altera o perfil da mesma pessoa na empresa A', async () => {
        const { service, repo, profile } = setup();
        await service.apply(event());
        await service.apply(event({ workspaceId: OTHER_WS, role: 'owner' }));
        await service.apply(
            event({ workspaceId: OTHER_WS, type: 'access.changed', role: 'admin' }),
        );
        await service.apply(
            event({ workspaceId: OTHER_WS, type: 'access.revoked', status: 'disabled' }),
        );
        expect((await profile())?.toProps()).toMatchObject({ roles: ['sales'], active: true });
        expect((await repo.findByAuthSub(OTHER_WS, 'identity-1'))?.active).toBe(false);
    });

    it('evento mais antigo e já visto valem por empresa e pessoa', async () => {
        const { service, repo } = setup();
        await service.apply(
            event({
                type: 'access.revoked',
                status: 'disabled',
                occurredAt: new Date('2026-12-15T11:30:00.000Z'),
            }),
        );
        const older = event({
            workspaceId: OTHER_WS,
            occurredAt: new Date('2026-12-15T11:10:00.000Z'),
        });
        expect(await service.apply(older)).toBe('applied');
        expect((await repo.findByAuthSub(OTHER_WS, 'identity-1'))?.active).toBe(true);
        expect(await service.apply(older)).toBe('duplicate');
    });

    it('apaga os eventos antigos de todas as empresas, não só da empresa do evento que chega', async () => {
        const { service, unitOfWork } = setup();
        const { rows } = unitOfWork.accessEvents;
        const row = (occurredAt: string) => ({
            workspaceId: OTHER_WS,
            identityId: 'identity-2',
            occurredAt: new Date(occurredAt),
        });
        rows.set('old', row('2026-10-01T08:00:00.000Z'));
        rows.set('latest', row('2026-10-01T09:00:00.000Z'));
        await service.apply(event());
        expect([...rows.keys()]).toEqual(['latest', expect.any(String)]);
    });

    it('no mesmo instante, a limpeza mantém o evento de maior id, como o SQL', async () => {
        const { service, unitOfWork } = setup();
        const { rows } = unitOfWork.accessEvents;
        const row = {
            workspaceId: OTHER_WS,
            identityId: 'identity-2',
            occurredAt: new Date('2026-10-01T08:00:00.000Z'),
        };
        rows.set('a', row);
        rows.set('b', { ...row });
        await service.apply(event());
        expect([...rows.keys()]).toEqual(['b', expect.any(String)]);
    });
});
