/**
 * Assuntos versionados (chave de configuração, produto, regra de prazo) e o contrato do recurso
 * que grava cada tipo de assunto.
 *
 * @module versioned-subject
 * @author presencia.com.br
 */
import type { Role } from '@/domain/access/role.js';
import type { AuditEntry } from '@/domain/audit/audit-entry.js';
import type { TransactionalRepositories } from '@/domain/repositories/unit-of-work.interface.js';
import {
    parseSettingKey,
    type SettingContext,
    type SettingKey,
} from '@/domain/settings/setting-key.js';

/** Um assunto versionado. */
export type Subject =
    | { kind: 'config'; key: SettingKey }
    | { kind: 'product'; code: string }
    | { kind: 'deadline_rule'; id: string };

const PRODUCT_CODE = /^[a-z][a-z0-9_]*$/;
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Lê `config:<chave>`, `product:<código>` ou `deadline_rule:<uuid v4>`; qualquer outro texto é `null`. */
export function parseSubject(raw: string): Subject | null {
    const separator = raw.indexOf(':');
    if (separator < 0) return null;
    const kind = raw.slice(0, separator);
    const rest = raw.slice(separator + 1);
    if (kind === 'config') {
        const key = parseSettingKey(rest);
        return key && { kind: 'config', key };
    }
    if (kind === 'product') return PRODUCT_CODE.test(rest) ? { kind: 'product', code: rest } : null;
    if (kind === 'deadline_rule' && UUID_V4.test(rest)) {
        return { kind: 'deadline_rule', id: rest.toLowerCase() };
    }
    return null;
}

/** Texto do assunto no histórico de versões (`config:brand`, `product:visao`...). */
export function subjectKey(subject: Subject): string {
    switch (subject.kind) {
        case 'config':
            return `config:${subject.key}`;
        case 'product':
            return `product:${subject.code}`;
        case 'deadline_rule':
            return `deadline_rule:${subject.id}`;
    }
}

/** Resultado da gravação: a auditoria e o valor como foi gravado (nulo continua nulo). */
export type WrittenValue = { audit: AuditEntry; value: unknown };

/** Valor atual de um assunto e a versão em que está. */
export type CurrentValue = { version: number; value: unknown };

/**
 * Leitura e gravação de um tipo de assunto. Lê sempre com a empresa informada: assunto de outra
 * empresa não existe (`current` nulo). `value` nulo na gravação quer dizer "volta ao padrão", e cada
 * recurso decide o que isso grava.
 */
export interface VersionedResource<S extends Subject = Subject> {
    /** Papéis que podem gravar o assunto. */
    writers(subject: S): readonly Role[];
    /** Valor atual, ou nulo se o assunto não existe na empresa. */
    current(
        repos: TransactionalRepositories,
        workspaceId: string,
        subject: S,
    ): Promise<CurrentValue | null>;
    /** Valor padrão do assunto, mostrado como versão 0. */
    defaultValue(
        repos: TransactionalRepositories,
        workspaceId: string,
        subject: S,
        ctx: SettingContext,
    ): Promise<unknown>;
    /** Grava o valor (ou nulo) como a versão informada, no instante `now`; devolve a auditoria e o valor gravado. */
    write(
        repos: TransactionalRepositories,
        workspaceId: string,
        subject: S,
        value: unknown,
        actorId: string,
        version: number,
        now: Date,
    ): Promise<WrittenValue>;
}

/** Recursos registrados por tipo de assunto; tipo sem recurso não é versionado. */
export type VersionedResources = {
    readonly [K in Subject['kind']]?: VersionedResource<Extract<Subject, { kind: K }>>;
};

/** Token de injeção do mapa `VersionedResources`. */
export const VERSIONED_RESOURCES = Symbol('VersionedResources');

/** Recurso do tipo do assunto, ou nulo se o tipo não tem recurso registrado. */
export function resourceFor(
    resources: VersionedResources,
    subject: Subject,
): VersionedResource | null {
    return resources[subject.kind] ?? null;
}

/** Papéis que gravam o assunto do texto; texto que não é assunto com recurso só aceita o proprietário. */
export function writersOf(resources: VersionedResources, raw: string): readonly Role[] {
    const subject = parseSubject(raw);
    const resource = subject && resourceFor(resources, subject);
    return subject && resource ? resource.writers(subject) : ['owner'];
}
