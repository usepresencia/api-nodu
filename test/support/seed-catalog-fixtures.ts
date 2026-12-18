/**
 * Insere fixtures explícitas pelos contratos dos repositórios.
 *
 * @module seed-catalog-fixtures
 * @author presencia.com.br
 */
import type { IDeadlineRuleRepository } from '@/domain/repositories/deadline-rule.repository.interface.js';
import type { IProductMethodRepository } from '@/domain/repositories/product-method.repository.interface.js';
import type { IProductRepository } from '@/domain/repositories/product.repository.interface.js';
import { randomUUID } from 'node:crypto';
import { PRODUCT_CATALOG } from './catalog-fixtures.js';
import { initialDeadlineRules } from './deadline-rule-fixtures.js';
/** Produtos legados usados pelos cenários de preço, versão e isolamento. */
export async function seedProductFixtures(
    products: IProductRepository,
    workspaceId: string,
    methods?: IProductMethodRepository,
) {
    if (methods)
        for (const code of new Set(PRODUCT_CATALOG.map(product => product.method))) {
            if (!(await methods.findByCode(workspaceId, code)))
                await methods.insert(workspaceId, {
                    id: randomUUID(),
                    code,
                    name: code,
                    active: true,
                });
        }
    for (const entry of PRODUCT_CATALOG)
        if (!(await products.findByCode(workspaceId, entry.code)))
            await products.insert(workspaceId, {
                ...entry,
                id: randomUUID(),
                priceCents: null,
                active: true,
                version: 0,
            });
}
/** Regras usadas pelos cenários de prazo, arquivo e restore. */
export async function seedRuleFixtures(rules: IDeadlineRuleRepository, workspaceId: string) {
    if (
        (await rules.list(workspaceId, { archived: true })).length ||
        (await rules.list(workspaceId, { archived: false })).length
    )
        return;
    for (const value of initialDeadlineRules())
        await rules.insert(workspaceId, {
            ...value,
            id: randomUUID(),
            version: 0,
            archivedAt: null,
            createdAt: new Date(0),
        });
}
