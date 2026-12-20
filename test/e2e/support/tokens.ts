/**
 * Claims e tokens do login central emitidos nos testes e2e.
 *
 * @module tokens
 * @author presencia.com.br
 */
import type { Role } from '@/domain/access/role.js';
import {
    noduMemberships,
    noduTenant,
    TEST_WORKSPACE_ID,
    TEST_WORKSPACE_NAME,
} from './memberships.js';
import { testIssuer } from './test-issuer.js';

/** Empresa (id e nome) em que o token é emitido. */
export interface TestWorkspace {
    id: string;
    name: string;
}

/**
 * Claims de uma pessoa da empresa de teste (proprietária para `owner@...`, comercial nas demais).
 * `overrides` troca ou acrescenta claims; `undefined` remove a claim.
 */
export function claimsFor(
    sub: string,
    email: string,
    overrides: Record<string, unknown> = {},
): Record<string, unknown> {
    return {
        sub,
        firebase_uid: `fb-${sub}`,
        firebase_project: 'demo-nodu',
        email,
        ...noduTenant(),
        noduMemberships: noduMemberships(email),
        email_verified: true,
        name: 'Pessoa',
        ...overrides,
    };
}

/** Cabeçalho `Authorization` com o token assinado das claims. */
export function bearerOf(claims: Record<string, unknown>): string {
    return `Bearer ${testIssuer.sign(claims)}`;
}

/**
 * Token de quem tem o papel na empresa informada (a de teste, se omitida). A identidade
 * (`sub` e e-mail) é derivada do papel e da empresa, ou vem de `identity`.
 */
export function tokenFor(
    role: Role,
    workspace: TestWorkspace = { id: TEST_WORKSPACE_ID, name: TEST_WORKSPACE_NAME },
    identity: { sub: string; email: string } = {
        sub: `sub-${role}-${workspace.id}`,
        email: `${role}@${workspace.id}.com`,
    },
): string {
    return bearerOf({
        sub: identity.sub,
        firebase_uid: `fb-${identity.sub}`,
        firebase_project: 'demo-nodu',
        email: identity.email,
        tenant: workspace.id,
        tenantName: workspace.name,
        noduMemberships: [{ companyId: workspace.id, role, name: workspace.name }],
        email_verified: true,
        name: `Pessoa ${role}`,
    });
}
