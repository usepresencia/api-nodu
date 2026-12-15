/**
 * Caso de uso: aplicar na NODU um evento de acesso do login central.
 *
 * @module apply-access-event.service
 * @author presencia.com.br
 */
import { NODU_PRODUCT_ID, NODU_WORKSPACE } from '@/application/access/nodu-product.js';
import { profileAudit } from '@/application/profiles/profile-audit.js';
import {
    type AccessEvent,
    type AccessEventOutcome,
    isKnownEventType,
} from '@/domain/access/access-event.js';
import { productRole } from '@/domain/access/product-role.policy.js';
import { ROLES, type Role } from '@/domain/access/role.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import { displayNameFrom } from '@/domain/profiles/profile-name.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import {
    type IProfileRepository,
    PROFILE_REPOSITORY,
} from '@/domain/repositories/profile.repository.interface.js';
import {
    type IUnitOfWork,
    type TransactionalRepositories,
    UNIT_OF_WORK,
} from '@/domain/repositories/unit-of-work.interface.js';
import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

const isRole = (value: string | null): value is Role =>
    value !== null && (ROLES as readonly string[]).includes(value);

/**
 * Por quanto tempo guardar os eventos aplicados. O auth tenta de novo por cerca de 14 h e guarda os
 * abandonados por 30 dias; depois disso nenhuma entrega repetida chega.
 */
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Aplica o estado do vínculo que o evento traz: ativo cria ou reativa o perfil e alinha o papel
 * principal; desativado ou inexistente desativa. Cada evento é aplicado uma vez, e um evento mais
 * antigo que o último aplicado da mesma pessoa não desfaz o mais novo. O arquivo e os detalhes da
 * NODU (cargos extras, telas ocultas) não mudam.
 */
@Injectable()
export class ApplyAccessEventService {
    constructor(
        @Inject(PROFILE_REPOSITORY) private readonly profiles: IProfileRepository,
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(CLOCK) private readonly clock: IClock,
        @Inject(NODU_WORKSPACE) private readonly workspaceId: string,
    ) {}

    async apply(event: AccessEvent): Promise<AccessEventOutcome> {
        const identityId = event.identityId;
        if (
            event.productId !== NODU_PRODUCT_ID ||
            event.workspaceId !== this.workspaceId ||
            !isKnownEventType(event.type) ||
            event.type === 'access.invited' ||
            !identityId
        ) {
            return 'ignored';
        }
        const active = event.status === 'active';
        if (active && !isRole(event.role)) return 'ignored';

        return this.unitOfWork.run(async repos => {
            const { accessEvents } = repos;
            if (
                !(await accessEvents.record({
                    id: event.id,
                    identityId,
                    occurredAt: event.occurredAt,
                }))
            ) {
                return 'duplicate';
            }
            await accessEvents.prune(new Date(this.clock.now().getTime() - RETENTION_MS));
            const latest = await accessEvents.latestOccurredAt(identityId, event.id);
            if (latest && latest > event.occurredAt) return 'stale';
            const profile = await this.profileOf(repos, identityId, event);
            if (!profile) return active ? 'ignored' : 'applied';
            const changed = active ? this.grant(profile, event.role as Role) : this.revoke(profile);
            if (changed || profile.persistedProps() === null) await this.write(repos, profile);
            return 'applied';
        });
    }

    /** Perfil da pessoa; o do mesmo e-mail sem login é ligado a ela; vínculo ativo cria um novo. */
    private async profileOf(
        { profiles }: TransactionalRepositories,
        identityId: string,
        event: AccessEvent,
    ): Promise<Profile | null> {
        const now = this.clock.now();
        const found = await profiles.findByAuthSub(identityId);
        if (found) return found;
        const email = event.email?.trim().toLowerCase();
        if (!email) return null;
        const sameEmail = await profiles.findByEmail(email);
        if (sameEmail && sameEmail.authSub === null) {
            sameEmail.relink(identityId, event.firebaseUid, now);
            return sameEmail;
        }
        if (sameEmail || event.status !== 'active') return null;
        return Profile.create({
            id: randomUUID(),
            authSub: identityId,
            firebaseUid: event.firebaseUid,
            email,
            name: displayNameFrom(event.name ?? undefined, email),
            roles: [event.role as Role],
            now,
        });
    }

    /** Ativa e alinha o papel principal; devolve se mudou algo. */
    private grant(profile: Profile, role: Role): boolean {
        const keep = productRole(profile.roles, false) === role;
        if (keep && profile.active && profile.persistedProps()?.authSub === profile.authSub) {
            return false;
        }
        const roles = keep ? [...profile.roles] : [role];
        profile.updateAccess(
            { roles, active: true, hiddenScreens: [...profile.hiddenScreens] },
            this.clock.now(),
        );
        return true;
    }

    /** Desativa; devolve se mudou algo. */
    private revoke(profile: Profile): boolean {
        if (!profile.active) return profile.persistedProps()?.authSub !== profile.authSub;
        profile.updateAccess(
            { roles: [...profile.roles], active: false, hiddenScreens: [...profile.hiddenScreens] },
            this.clock.now(),
        );
        return true;
    }

    private async write({ profiles, audit }: TransactionalRepositories, profile: Profile) {
        const entry = profileAudit(profile, null, 'integration');
        if (profile.persistedProps() === null) await profiles.insert(profile);
        else await profiles.save(profile);
        await audit.append(entry);
    }
}
