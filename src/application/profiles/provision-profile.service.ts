/**
 * Caso de uso: localizar ou criar o perfil de quem chega com um token válido.
 *
 * @module provision-profile.service
 * @author presencia.com.br
 */
import { profileAudit } from '@/application/profiles/profile-audit.js';
import { ROLES, type Role } from '@/domain/access/role.js';
import { CLOCK, type IClock } from '@/domain/clock.js';
import { DomainError } from '@/domain/errors/domain-error.js';
import { ErrorCode } from '@/domain/errors/error-codes.js';
import { displayNameFrom } from '@/domain/profiles/profile-name.js';
import { Profile } from '@/domain/profiles/profile.entity.js';
import { emailInUse } from '@/domain/profiles/profile.errors.js';
import type { IAccessEventRepository } from '@/domain/repositories/access-event.repository.interface.js';
import {
    type IProfileRepository,
    PROFILE_REPOSITORY,
} from '@/domain/repositories/profile.repository.interface.js';
import { type IUnitOfWork, UNIT_OF_WORK } from '@/domain/repositories/unit-of-work.interface.js';
import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

const isConflict = (error: unknown) =>
    error instanceof DomainError && error.code === ErrorCode.CONFLICT;

const isRole = (value: string): value is Role => (ROLES as readonly string[]).includes(value);

/** Vínculo de um produto no token: a empresa (`companyId`), o papel e o nome da empresa. */
export type ProductMembership = { companyId: string; role: string; name: string };

/** Dados da pessoa autenticada pelo login central. */
export type AuthenticatedIdentity = {
    sub: string;
    firebaseUid: string;
    email?: string;
    emailVerified: boolean;
    name?: string;
    /** Vínculos com a NODU que o login central pôs no token (`noduMemberships`). */
    memberships: readonly ProductMembership[];
    /** Emissão do token (`iat`); nulo quando ele não informa. */
    issuedAt: Date | null;
};

const noAccess = () =>
    new DomainError(
        ErrorCode.ACCESS_NOT_GRANTED,
        'Você não tem acesso à NODU. Fale com o responsável pelo acesso.',
    );

/**
 * Devolve o perfil de quem entra. O acesso vem do login central: sem vínculo com a empresa no
 * token, ninguém entra. Quem tem o vínculo e ainda não tem perfil (o login chegou antes do
 * webhook) ganha um com o papel do token.
 */
@Injectable()
export class ProvisionProfileService {
    constructor(
        @Inject(PROFILE_REPOSITORY) private readonly profiles: IProfileRepository,
        @Inject(UNIT_OF_WORK) private readonly unitOfWork: IUnitOfWork,
        @Inject(CLOCK) private readonly clock: IClock,
    ) {}

    /**
     * Localiza ou cria o perfil. Perfis, e-mails e contas são separados por empresa: a empresa do token decide o papel e onde o perfil mora.
     *
     * @throws DomainError `ACCESS_NOT_GRANTED` sem e-mail, sem vínculo com a empresa no token ou
     *   com o e-mail de outro acesso
     */
    async execute(identity: AuthenticatedIdentity, workspaceId: string): Promise<Profile> {
        if (!identity.email) {
            throw new DomainError(
                ErrorCode.ACCESS_NOT_GRANTED,
                'Sua conta não informou um e-mail. Fale com o responsável pelo acesso.',
            );
        }
        const role = this.roleOf(identity.memberships, workspaceId);
        if (!role) throw noAccess();
        const email = identity.email.toLowerCase();
        const existing = await this.profiles.findByAuthSub(workspaceId, identity.sub);
        if (existing) return this.updateExisting(workspaceId, existing, email, identity);

        const sameEmail = await this.profiles.findByEmail(workspaceId, email);
        // Da mesma conta: um acesso paralelo criou o perfil entre as duas buscas.
        if (sameEmail?.authSub === identity.sub)
            return this.updateExisting(workspaceId, sameEmail, email, identity);
        if (sameEmail) return this.link(workspaceId, sameEmail, identity);

        const draft = Profile.create({
            id: randomUUID(),
            workspaceId,
            authSub: identity.sub,
            firebaseUid: identity.firebaseUid,
            email,
            name: displayNameFrom(identity.name, email),
            roles: [role],
            now: this.clock.now(),
        });
        return this.unitOfWork.run(
            async ({ profiles, audit, accessEvents, products, deadlineRules }) => {
                await this.assertTokenIsCurrent(workspaceId, identity, accessEvents);
                const stored = await profiles.createIfAbsent(workspaceId, draft);
                // Só audita quando esta chamada criou; se outro acesso (ou o webhook) criou antes, não há mudança nossa.
                if (stored.id === draft.id)
                    await audit.append(workspaceId, profileAudit(draft, draft.id));
                await products.seedDefaults(workspaceId);
                await deadlineRules.seedDefaults(workspaceId);
                return stored;
            },
        );
    }

    /**
     * Um token emitido antes de uma mudança no vínculo (uma revogação, por exemplo) não cria o
     * perfil: as claims dele estão velhas. O `iat` é truncado no segundo, por isso só conta o evento
     * a partir do segundo seguinte; assim o aceite logo antes do login não barra ninguém.
     */
    private async assertTokenIsCurrent(
        workspaceId: string,
        identity: AuthenticatedIdentity,
        accessEvents: IAccessEventRepository,
    ): Promise<void> {
        if (!identity.issuedAt) return;
        const latest = await accessEvents.latestOccurredAt(workspaceId, identity.sub);
        if (latest && latest.getTime() >= identity.issuedAt.getTime() + 1000) {
            throw new DomainError(
                ErrorCode.ACCESS_NOT_GRANTED,
                'Seu acesso mudou depois deste login. Saia e entre de novo.',
            );
        }
    }

    /** Papel da pessoa na empresa, entre os vínculos do token. */
    private roleOf(memberships: readonly ProductMembership[], workspaceId: string): Role | null {
        const found = memberships.find(
            membership => membership.companyId === workspaceId && isRole(membership.role),
        );
        return found ? (found.role as Role) : null;
    }

    /**
     * Perfil sem login com o mesmo e-mail passa a ser desta conta, se o e-mail for verificado (ADR
     * 0007); de outra conta, não.
     */
    private async link(
        workspaceId: string,
        profile: Profile,
        identity: AuthenticatedIdentity,
    ): Promise<Profile> {
        if (!identity.emailVerified) throw emailInUse();
        if (profile.authSub !== null) {
            throw new DomainError(
                ErrorCode.ACCESS_NOT_GRANTED,
                'Este e-mail já pertence a outro acesso na NODU. Fale com o responsável pelo acesso.',
            );
        }
        profile.relink(identity.sub, identity.firebaseUid, this.clock.now());
        await this.saveWithAudit(workspaceId, profile);
        return profile;
    }

    private async updateExisting(
        workspaceId: string,
        profile: Profile,
        email: string,
        identity: AuthenticatedIdentity,
    ): Promise<Profile> {
        try {
            const refreshed = await this.refreshEmail(
                workspaceId,
                profile,
                email,
                identity.emailVerified,
            );
            return refreshed.firebaseUid
                ? refreshed
                : await this.attachFirebaseUid(workspaceId, refreshed, identity);
        } catch (error) {
            const current = isConflict(error)
                ? await this.profiles.findByAuthSub(workspaceId, identity.sub)
                : null;
            if (!current) throw error;
            return current;
        }
    }

    private async attachFirebaseUid(
        workspaceId: string,
        profile: Profile,
        identity: AuthenticatedIdentity,
    ): Promise<Profile> {
        profile.attachFirebaseUid(identity.firebaseUid, this.clock.now());
        await this.saveWithAudit(workspaceId, profile);
        return profile;
    }

    private async refreshEmail(
        workspaceId: string,
        profile: Profile,
        email: string,
        emailVerified: boolean,
    ): Promise<Profile> {
        if (!emailVerified || profile.email === email) return profile;
        if (await this.profiles.findByEmail(workspaceId, email)) return profile;
        profile.changeEmail(email, this.clock.now());
        await this.saveWithAudit(workspaceId, profile);
        return profile;
    }

    /** Grava a mudança e a auditoria na mesma transação; o autor é a própria pessoa do acesso. */
    private async saveWithAudit(workspaceId: string, profile: Profile): Promise<void> {
        const entry = profileAudit(profile, profile.id);
        await this.unitOfWork.run(async ({ profiles, audit }) => {
            await profiles.save(workspaceId, profile);
            await audit.append(workspaceId, entry);
        });
    }
}
