/**
 * Catálogo fixo dos produtos semeados em toda empresa (legado 0012).
 *
 * @module product-catalog
 * @author presencia.com.br
 */
import type { Product } from '@/domain/products/product.js';

/** Item do catálogo: o que a empresa não edita em um produto. */
export type ProductCatalogEntry = Pick<Product, 'code' | 'name' | 'method' | 'kind' | 'sortOrder'>;

/** Os 9 produtos do legado, na ordem de exibição. */
export const PRODUCT_CATALOG: readonly ProductCatalogEntry[] = [
    { code: 'visao', name: 'Visão', method: 'pulso', kind: 'monthly', sortOrder: 10 },
    { code: 'tracao', name: 'Tração', method: 'pulso', kind: 'monthly', sortOrder: 20 },
    { code: 'escala', name: 'Escala', method: 'pulso', kind: 'monthly', sortOrder: 30 },
    { code: 'landing', name: 'Landing Page', method: 'avulso', kind: 'one_time', sortOrder: 40 },
    { code: 'site', name: 'Site', method: 'avulso', kind: 'one_time', sortOrder: 50 },
    {
        code: 'prova_diagnostico',
        name: 'Diagnóstico',
        method: 'prova',
        kind: 'one_time',
        sortOrder: 60,
    },
    {
        code: 'prova_sprint',
        name: 'Sprint de Oferta e VSL',
        method: 'prova',
        kind: 'one_time',
        sortOrder: 70,
    },
    {
        code: 'prova_gestao',
        name: 'Gestão e Escala',
        method: 'prova',
        kind: 'monthly',
        sortOrder: 80,
    },
    {
        code: 'prova_criacao',
        name: 'Criação do produto',
        method: 'prova',
        kind: 'one_time',
        sortOrder: 90,
    },
];
