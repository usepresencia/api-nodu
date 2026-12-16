/**
 * Perfil de uma pessoa da equipe: identidade, papéis e restrições de acesso.
 *
 * @module profile.entity
 * @author presencia.com.br
 */
import type { Role } from '@/domain/access/role.js';
import type { Screen } from '@/domain/access/screen.js';
import { parseProfileName } from '@/domain/profiles/profile-name.js';

/** Propriedades persistidas de um perfil. */
export type ProfileProps = {
    id: string;
    /** Empresa (workspace) dona do perfil. */
    workspaceId: string;
    authSub: string | null;
    firebaseUid: string | null;
    email: string;
    name: string;
    roles: Role[];
    active: boolean;
    archivedAt: Date | null;
    hiddenScreens: Screen[];
    allowedClientIds: string[] | null;
    createdAt: Date;
    updatedAt: Date;
};

const cloneProps = (props: ProfileProps): ProfileProps => ({
    ...props,
    roles: [...props.roles],
    hiddenScreens: [...props.hiddenScreens],
    allowedClientIds: props.allowedClientIds ? [...props.allowedClientIds] : null,
});

/** Perfil da equipe; nunca é apagado, só desativado ou arquivado. */
export class Profile {
    private persisted: ProfileProps | null;

    private lastPersistedUpdatedAt: Date;

    private constructor(
        private props: ProfileProps,
        loaded: boolean,
    ) {
        this.lastPersistedUpdatedAt = props.updatedAt;
        this.persisted = loaded ? cloneProps(props) : null;
    }

    /** `updatedAt` gravado no banco quando o perfil foi lido, para detectar edição concorrente. */
    get persistedUpdatedAt(): Date {
        return this.lastPersistedUpdatedAt;
    }

    /** Passa a tratar o estado atual como o gravado; o repositório chama depois de gravar com êxito. */
    markPersisted(): void {
        this.lastPersistedUpdatedAt = this.props.updatedAt;
        this.persisted = cloneProps(this.props);
    }

    /** Cria o perfil de quem entra pela primeira vez: ativo, sem telas ocultas e sem restrição de clientes. */
    static create(input: {
        id: string;
        workspaceId: string;
        authSub: string;
        firebaseUid: string | null;
        email: string;
        name: string;
        roles: Role[];
        now: Date;
    }): Profile {
        const { now, ...identity } = input;
        return new Profile(
            {
                ...identity,
                active: true,
                archivedAt: null,
                hiddenScreens: [],
                allowedClientIds: null,
                createdAt: now,
                updatedAt: now,
            },
            false,
        );
    }

    /** Cria o pré-cadastro de quem ainda não entrou: ativo, sem `authSub` (ligado no primeiro login). */
    static preRegister(input: {
        id: string;
        workspaceId: string;
        email: string;
        name: string;
        roles: Role[];
        firebaseUid: string;
        now: Date;
    }): Profile {
        const { now, ...identity } = input;
        return new Profile(
            {
                ...identity,
                authSub: null,
                active: true,
                archivedAt: null,
                hiddenScreens: [],
                allowedClientIds: null,
                createdAt: now,
                updatedAt: now,
            },
            false,
        );
    }

    /** Reconstrói um perfil vindo do banco. */
    static rehydrate(props: ProfileProps): Profile {
        return new Profile(cloneProps(props), true);
    }

    get id() {
        return this.props.id;
    }
    get workspaceId() {
        return this.props.workspaceId;
    }
    get authSub() {
        return this.props.authSub;
    }
    get firebaseUid() {
        return this.props.firebaseUid;
    }
    get email() {
        return this.props.email;
    }
    get name() {
        return this.props.name;
    }
    get roles(): readonly Role[] {
        return this.props.roles;
    }
    get active() {
        return this.props.active;
    }
    get archivedAt() {
        return this.props.archivedAt;
    }
    get hiddenScreens(): readonly Screen[] {
        return this.props.hiddenScreens;
    }
    get allowedClientIds(): readonly string[] | null {
        return this.props.allowedClientIds;
    }
    get createdAt() {
        return this.props.createdAt;
    }
    get updatedAt() {
        return this.props.updatedAt;
    }

    /**
     * Troca o nome exibido.
     *
     * @throws DomainError `PROFILE_NAME_INVALID` com nome fora de 2 a 80 caracteres
     */
    rename(name: string, now: Date): void {
        this.props.name = parseProfileName(name);
        this.props.updatedAt = now;
    }

    /** Liga o perfil a outra conta do login central (mesmo e-mail verificado). */
    relink(authSub: string, firebaseUid: string | null, now: Date): void {
        this.props.authSub = authSub;
        this.props.firebaseUid = firebaseUid;
        this.props.updatedAt = now;
    }

    /** Guarda o uid do Firebase da conta, quando o perfil ainda não o tem. */
    attachFirebaseUid(firebaseUid: string, now: Date): void {
        this.props.firebaseUid = firebaseUid;
        this.props.updatedAt = now;
    }

    /** Troca o e-mail pelo e-mail verificado que veio do login central. */
    changeEmail(email: string, now: Date): void {
        this.props.email = email;
        this.props.updatedAt = now;
    }

    /** Troca papéis, situação ativa e telas ocultas. */
    updateAccess(
        input: { roles: Role[]; active: boolean; hiddenScreens: Screen[] },
        now: Date,
    ): void {
        this.props.roles = input.roles;
        this.props.active = input.active;
        this.props.hiddenScreens = input.hiddenScreens;
        this.props.updatedAt = now;
    }

    /** Arquiva o perfil (exclusão lógica); já arquivado, nada muda. Devolve se mudou algo. */
    archive(now: Date): boolean {
        if (this.props.archivedAt !== null) return false;
        this.props.archivedAt = now;
        this.props.updatedAt = now;
        return true;
    }

    /** Tira o perfil do arquivo; fora do arquivo, nada muda. Devolve se mudou algo. */
    restore(now: Date): boolean {
        if (this.props.archivedAt === null) return false;
        this.props.archivedAt = null;
        this.props.updatedAt = now;
        return true;
    }

    /** Indica se o perfil está inativo ou arquivado e não pode entrar. */
    isBlocked(): boolean {
        return !this.props.active || this.props.archivedAt !== null;
    }

    /** Estado lido do banco (nulo para o perfil criado em memória), base do `before` da auditoria. */
    persistedProps(): ProfileProps | null {
        return this.persisted ? cloneProps(this.persisted) : null;
    }

    /** Cópia das propriedades, para persistência. */
    toProps(): ProfileProps {
        return cloneProps(this.props);
    }
}
