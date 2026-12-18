/**
 * Recurso versionado das regras de prazo da empresa: nome, deslocamento, unidade, papel e uso.
 *
 * @module deadline-rule-resource
 * @author presencia.com.br
 */
import { deadlineRuleAudit } from '@/application/deadline-rules/commit-deadline-rule-change.js';
import { OWNER_ONLY } from '@/application/versions/assert-can-write.js';
import type { VersionedResource } from '@/application/versions/versioned-subject.js';
import {
    deadlineRuleValue,
    validateDeadlineRuleValue,
} from '@/domain/deadline-rules/deadline-rule-value.js';

/**
 * Recurso das regras de prazo: a regra existe só na empresa que a tem, arquivada ou não; valor nulo
 * grava o padrão guardado na regra. Toda gravação (inclusive a restauração) valida o valor contra o
 * evento da regra, que nunca muda.
 */
export const DEADLINE_RULE_RESOURCE: VersionedResource<{ kind: 'deadline_rule'; id: string }> = {
    writers: () => OWNER_ONLY,

    async current(repos, workspaceId, subject) {
        const rule = await repos.deadlineRules.findById(workspaceId, subject.id);
        return rule && { version: rule.version, value: deadlineRuleValue(rule) };
    },

    async defaultValue(repos, workspaceId, subject) {
        const rule = await repos.deadlineRules.findById(workspaceId, subject.id);
        if (!rule) throw new Error('A regra de prazo não existe na empresa.');
        return rule.defaultValue;
    },

    async write(repos, workspaceId, subject, value, actorId, version) {
        const rule = await repos.deadlineRules.findById(workspaceId, subject.id);
        if (!rule) throw new Error('A regra de prazo não existe na empresa.');
        const next = validateDeadlineRuleValue(rule.event, value ?? rule.defaultValue);
        const after = { ...rule, ...next, version };
        await repos.deadlineRules.save(workspaceId, after);
        const audit = deadlineRuleAudit(actorId, rule, after);
        return { audit, value: value === null ? null : next };
    },
};
