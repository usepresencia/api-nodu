/**
 * Caso de uso: aplicar na NODU um evento de acesso do login central.
 *
 * @module apply-access-event.service
 * @author presencia.com.br
 */
import { commitProfileChangeIn } from '@/application/profiles/commit-profile-change.js';
import { seedWorkspaceDefaults } from '@/application/workspace/seed-workspace-defaults.js';
import { type AccessEvent, type AccessEventOutcome } from '@/domain/access/access-event.js';
import { relevantAccessEvent } from '@/domain/access/access-event.policy.js';
import { type Role } from '@/domain/access/role.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import { normalizeEmail } from '@/domain/profiles/profile-email.js';
import { displayNameFrom } from '@/domain/profiles/profile-name.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import {
    type IUnitOfWork,
    type TransactionalRepositories,
    UNIT_OF_WORK,
} from '@/domain/repositories/unit-of-work.interface.js';
import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { registerOnce } from './access-event-ledger.js';

/** Aplica o vínculo da integração com idempotência e ordenação por identidade. */
@Injectable()
export class ApplyAccessEventService {
    constructor(
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    async apply(event: AccessEvent): Promise<AccessEventOutcome> {
        const relevant = relevantAccessEvent(event);
        if (!relevant) return 'ignored';
        const { workspaceId, identityId, active } = relevant;
        return this.unitOfWork.run(async repos => {
            const registered = await registerOnce(repos, workspaceId, event, this.clock.now());
            if (registered !== 'new') return registered;
            const profile = await this.profileOf(repos, workspaceId, identityId, event);
            if (!profile) return active ? 'ignored' : 'applied';
            const changed = active
                ? profile.grantPrimaryRole(event.role as Role, this.clock.now())
                : profile.deactivate(this.clock.now());
            if (changed || profile.isNew()) await this.write(repos, workspaceId, profile);
            return 'applied';
        });
    }

    /** Perfil da pessoa; sem perfil, vínculo ativo cria um, a menos que o e-mail já tenha perfil. */
    private async profileOf(
        { profiles }: TransactionalRepositories,
        workspaceId: string,
        identityId: string,
        event: AccessEvent,
    ): Promise<Profile | null> {
        const now = this.clock.now();
        const found = await profiles.findByAuthSub(workspaceId, identityId);
        if (found) return found;
        const email = event.email ? normalizeEmail(event.email) : undefined;
        if (!email) return null;
        if (event.status !== 'active' || (await profiles.findByEmail(workspaceId, email)))
            return null;
        return Profile.create({
            id: randomUUID(),
            workspaceId,
            authSub: identityId,
            email,
            name: displayNameFrom(event.name ?? undefined, email),
            roles: [event.role as Role],
            now,
        });
    }

    private async write(repos: TransactionalRepositories, workspaceId: string, profile: Profile) {
        if (profile.isNew()) {
            await commitProfileChangeIn(repos, workspaceId, profile, null, 'insert', 'integration');
            await seedWorkspaceDefaults(repos, workspaceId);
        } else
            await commitProfileChangeIn(repos, workspaceId, profile, null, 'save', 'integration');
    }
}
